/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Layers,
  Lock,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { EscarabajoAnatomiaView } from './EscarabajoAnatomiaView';
import { GepMirrorGridView } from './GepMirrorGridView';
import {
  DUAL_COLS,
  DUAL_FILAS,
  EscalaMultiplo15,
  FichaPuenteCV3,
  ModoF7Puente,
  PesoPorBitCal,
  RegimenReposo,
  ReglaEmparejamiento,
  buildFichaPuenteFields,
  createDefaultFichaPuenteCV3,
  exportFichaPuenteC99Header,
  exportFichaPuenteJson,
  getEscalaMeta,
  loadFichaPuenteCV3,
  saveFichaPuenteCV3,
} from '../kernel/luct_dual_grid_bridge';

type ConfigSubMode = 'puente_dual' | 'anatomia' | 'gep';

interface EscarabajoConfigStudioViewProps {
  onNavigateToOperacion: () => void;
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const EscarabajoConfigStudioView: React.FC<EscarabajoConfigStudioViewProps> = ({
  onNavigateToOperacion,
}) => {
  const [subMode, setSubMode] = useState<ConfigSubMode>('puente_dual');
  const [ficha, setFicha] = useState<FichaPuenteCV3>(() => loadFichaPuenteCV3());
  const [freezeNotice, setFreezeNotice] = useState<string | null>(null);

  const updateFicha = (patch: Partial<FichaPuenteCV3>) => {
    setFicha((prev) => {
      const next: FichaPuenteCV3 = { ...prev, ...patch };
      saveFichaPuenteCV3(next);
      return next;
    });
  };

  const handleFreezeFicha = () => {
    const stamped: FichaPuenteCV3 = {
      ...ficha,
      congelada: true,
      fechaCongeladoIso: new Date().toISOString(),
    };
    setFicha(stamped);
    saveFichaPuenteCV3(stamped);
    setFreezeNotice('Ficha de Puente de 5 campos congelada y sincronizada con Operando y Decisiones.');
    window.setTimeout(() => setFreezeNotice(null), 4000);
  };

  const handleResetFicha = () => {
    const def = createDefaultFichaPuenteCV3();
    setFicha(def);
    saveFichaPuenteCV3(def);
    setFreezeNotice('Restaurada configuración CV3 canónica: 5×3, pesoPorBit = 6, Opción A.');
    window.setTimeout(() => setFreezeNotice(null), 3500);
  };

  const escalaMeta = useMemo(
    () => getEscalaMeta(ficha.escalaMultiplo15),
    [ficha.escalaMultiplo15]
  );
  const camposFicha = useMemo(() => buildFichaPuenteFields(ficha), [ficha]);

  const bitsUmbral54 = Math.ceil(54 / ficha.pesoPorBit);
  const maxPolo = escalaMeta.celdasPorPolo * ficha.pesoPorBit;
  const maxPar = escalaMeta.celdasPar * ficha.pesoPorBit;
  const maxSalidaF6 = Math.max(0, maxPolo - 27);

  return (
    <div className="space-y-4">
      {/* Cabecera unificada de Pestaña 1 · Configurar */}
      <div className="rounded-xl border border-slate-800 bg-[#0B0E17] px-4 sm:px-5 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-emerald-300 font-semibold">Pestaña 1 · Configuración del Escarabajo</span>
            <span aria-hidden="true">·</span>
            <span>Núcleo luct-c99 inmutable (Opción A)</span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-300 tabular-nums">
              {escalaMeta.celdasPorPolo} celdas/polo · peso ×{ficha.pesoPorBit} · (F6, C5) N6
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-white tracking-tight">
            Bloque A (Grilla Dual 5×3 y Ficha de Puente) · Bloque B (Anatomía Dorsal y GEP)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800 font-mono text-xs">
            <button
              type="button"
              onClick={() => setSubMode('puente_dual')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                subMode === 'puente_dual'
                  ? 'bg-amber-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Entrada Dual 5×3 y Puente</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode('anatomia')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                subMode === 'anatomia'
                  ? 'bg-emerald-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Anatomía Dorsal</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode('gep')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                subMode === 'gep'
                  ? 'bg-cyan-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Grilla Espejo (GEP)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onNavigateToOperacion}
            className="px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <span>Ver Operando</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {subMode === 'puente_dual' && (
        <div className="space-y-4 text-slate-100">
          {freezeNotice && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs font-mono text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{freezeNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* BLOQUE A: PARÁMETROS DE CAPA DE ENTRADA DUAL L/C */}
            <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-[#0B0E17] p-4 sm:p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Bloque A · Capa de Entrada Dual (Grilla Inductiva L + Grilla Capacitiva C)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Configura la geometría en múltiplos de 15, paridad (u + v) mod 2, filtro y escala pesoPorBit antes de congelar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetFicha}
                  className="px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>CV3 por defecto</span>
                </button>
              </div>

              {/* 1. Escala en múltiplos de 15 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-300 font-semibold">
                    1. Geometría externa en múltiplos de 15 (Campo 15 = 5 × 3)
                  </span>
                  <span className="text-cyan-300 tabular-nums">
                    Par L⊕C = {escalaMeta.celdasPar} celdas
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
                  {(
                    [
                      { m: 1, title: '5 × 3 (15)', sub: 'Par 30 · Unidad Base' },
                      { m: 2, title: '2 × 15 (30)', sub: 'Par 60 · Doble Base' },
                      { m: 3, title: '3 × 15 (45)', sub: 'Par 90 · 1 Hemisferio' },
                      { m: 6, title: '6 × 15 (90)', sub: 'Par 180 · Contenedor' },
                    ] as Array<{ m: EscalaMultiplo15; title: string; sub: string }>
                  ).map((opt) => (
                    <button
                      key={opt.m}
                      type="button"
                      onClick={() => updateFicha({ escalaMultiplo15: opt.m })}
                      className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                        ficha.escalaMultiplo15 === opt.m
                          ? 'bg-cyan-500/15 border-cyan-400 text-white'
                          : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-bold">{opt.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Calibración pesoPorBit = 6 vs 9 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-300 font-semibold">
                    2. Calibración adimensional pesoPorBit (Opción A en (F6, C5) con N6)
                  </span>
                  <span className="text-amber-300 tabular-nums">
                    Umbral 54 = {bitsUmbral54} bits · Salida máx = {maxSalidaF6}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                  {(
                    [
                      {
                        peso: 6 as PesoPorBitCal,
                        titulo: 'pesoPorBit = 6 (CV3 Canónico)',
                        detalle: '9 bits = 54 (umbral) · 15 bits = 90 → 63 (LUCT_MAX_CARGA_CELDA)',
                      },
                      {
                        peso: 9 as PesoPorBitCal,
                        titulo: 'pesoPorBit = 9 (Legado / Verificación)',
                        detalle: '6 bits = 54 (umbral) · 15 bits = 135 → 108 (> 63)',
                      },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.peso}
                      type="button"
                      onClick={() => updateFicha({ pesoPorBit: item.peso })}
                      className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                        ficha.pesoPorBit === item.peso
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-bold">{item.titulo}</div>
                      <div className="text-[11px] text-slate-400 mt-1">{item.detalle}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Regla de emparejamiento, paridad (u+v) mod 2 y reposo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-slate-300 font-semibold">
                    3. Filtro de entrada (L frente a C)
                  </div>
                  <div className="space-y-1.5 font-mono text-xs">
                    {(
                      [
                        {
                          id: 'XOR_POLARIDAD_INVERSA' as ReglaEmparejamiento,
                          label: 'XOR Diferencial (L ⊕ C / ΔV)',
                          desc: 'Fondo estático en 0; solo pasa cambio o asimetría',
                        },
                        {
                          id: 'LECTURA_SOMBRA_RGB_BN' as ReglaEmparejamiento,
                          label: 'Lectura Sombra (|RGB − B/N|)',
                          desc: 'Descarta croma puro; solo luminancia física',
                        },
                        {
                          id: 'BINARIO_DIRECTO' as ReglaEmparejamiento,
                          label: 'Binario Directo (Solo L)',
                          desc: 'Inyecta bits activos de L sin restar espejo C',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateFicha({ reglaEmparejamiento: opt.id })}
                        className={`w-full px-3 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          ficha.reglaEmparejamiento === opt.id
                            ? 'bg-cyan-500/15 border-cyan-400 text-white'
                            : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="font-semibold">{opt.label}</div>
                        <div className="text-[11px] text-slate-400">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-2">
                    <div className="text-xs font-mono text-slate-300 font-semibold">
                      4. Paridad (u + v) mod 2 y Reposo
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateFicha({ paridadAlternada: !ficha.paridadAlternada })
                      }
                      className={`w-full px-3 py-2 rounded-lg border text-left font-mono text-xs cursor-pointer transition-colors ${
                        ficha.paridadAlternada
                          ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                          : 'bg-[#111827] border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="font-bold">
                        Paridad alternada (u + v) mod 2:{' '}
                        {ficha.paridadAlternada ? 'ACTIVA (+/− inversa)' : 'DESACTIVADA'}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Signo opuesto entre Grilla Inductiva L y Grilla Capacitiva C
                      </div>
                    </button>

                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      {(
                        [
                          { id: 'PORTADORA_4_5' as RegimenReposo, label: 'Portadora 4 ↔ 5' },
                          { id: 'REPOSO_CERO' as RegimenReposo, label: 'Reposo en 0' },
                        ] as const
                      ).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => updateFicha({ regimenReposo: r.id })}
                          className={`px-2.5 py-2 rounded-lg border text-center cursor-pointer transition-colors ${
                            ficha.regimenReposo === r.id
                              ? 'bg-cyan-500/15 border-cyan-400 text-white font-bold'
                              : 'bg-[#111827] border-slate-800 text-slate-300'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Modo F7 y Tolerancia Hamming / Ventana */}
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-mono text-slate-300 font-semibold">
                      5. Guarda F7, Tolerancia ADN20 y Cadencia F6
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      {(
                        [
                          { id: 'PEDAL_ACTIVO' as ModoF7Puente, label: 'F7 Pedal Activo' },
                          { id: 'GUARDA_00' as ModoF7Puente, label: 'F7 Guarda 0x00' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updateFicha({ f7Mode: m.id })}
                          className={`px-2.5 py-2 rounded-lg border text-center cursor-pointer transition-colors ${
                            ficha.f7Mode === m.id
                              ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200 font-bold'
                              : 'bg-[#111827] border-slate-800 text-slate-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono pt-1">
                      <div className="flex items-center gap-1">
                        <span className="text-slate-400">Hamming ≤</span>
                        {([0, 1, 2] as const).map((tol) => (
                          <button
                            key={tol}
                            type="button"
                            onClick={() => updateFicha({ toleranciaHamming: tol })}
                            className={`px-2 py-1 rounded border cursor-pointer tabular-nums ${
                              ficha.toleranciaHamming === tol
                                ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                                : 'bg-[#111827] border-slate-700 text-slate-300'
                            }`}
                          >
                            {tol}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-slate-400">Ventana F6:</span>
                        {[4, 8, 12].map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => updateFicha({ ventanaCadencia: w })}
                            className={`px-2 py-1 rounded border cursor-pointer tabular-nums ${
                              ficha.ventanaCadencia === w
                                ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-bold'
                                : 'bg-[#111827] border-slate-700 text-slate-300'
                            }`}
                          >
                            {w}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Vista previa del módulo intercalado 5 × 3 */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-slate-300 font-semibold">
                    Esquema de Paridad Intercalada 5 × 3 (15 L + 15 C = 30 celdas)
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    Máx polo: {maxPolo} · Máx par: {maxPar}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { titulo: 'Grilla Inductiva L (5 × 3)', poloL: true },
                    { titulo: 'Grilla Capacitiva C (5 × 3 · Polaridad Inversa)', poloL: false },
                  ].map((panel) => (
                    <div
                      key={panel.titulo}
                      className="rounded-lg border border-slate-800 bg-[#070A12] p-2.5 space-y-1.5"
                    >
                      <div className="text-[11px] font-mono text-slate-300">{panel.titulo}</div>
                      <div className="grid grid-cols-5 gap-1 font-mono text-[10px] tabular-nums">
                        {Array.from({ length: DUAL_FILAS }).map((_, u) =>
                          Array.from({ length: DUAL_COLS }).map((__, v) => {
                            const par = ((u + v) & 1) === 0;
                            const signoPos = panel.poloL ? par : !par;
                            return (
                              <div
                                key={`${u}-${v}`}
                                className={`h-7 rounded border flex items-center justify-center ${
                                  !ficha.paridadAlternada
                                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                                    : signoPos
                                      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                                      : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                                }`}
                              >
                                {ficha.paridadAlternada ? (signoPos ? '+1' : '−1') : '1'}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* DERECHA: FICHA DE PUENTE DE 5 CAMPOS CONGELADA + EXPORTACIÓN */}
            <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#0B0E17] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Ficha de Puente de 5 Campos (Gobernanza CV3)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {ficha.fechaCongeladoIso
                      ? `Congelada: ${ficha.fechaCongeladoIso.slice(0, 19).replace('T', ' ')}`
                      : 'Sincronizada en tiempo real con la Pestaña 2'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleFreezeFicha}
                  className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Congelar Ficha</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {camposFicha.map((item) => (
                  <div
                    key={item.campo}
                    className="rounded-lg border border-slate-800 bg-[#111827] px-3 py-2.5 space-y-1"
                  >
                    <div className="text-[11px] font-mono font-semibold text-amber-300">
                      {item.campo}
                    </div>
                    <div className="text-xs font-mono text-slate-200 leading-relaxed tabular-nums">
                      {item.valor}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs">
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      'ficha_puente_cv3.json',
                      exportFichaPuenteJson(ficha),
                      'application/json'
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-cyan-300 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      'ficha_puente_cv3.h',
                      exportFichaPuenteC99Header(ficha),
                      'text/x-c'
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-emerald-300 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar C99 (.h)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {subMode === 'anatomia' && <EscarabajoAnatomiaView />}
      {subMode === 'gep' && <GepMirrorGridView />}
    </div>
  );
};
