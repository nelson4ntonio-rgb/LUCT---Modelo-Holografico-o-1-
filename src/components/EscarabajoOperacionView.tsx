/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Activity, ArrowLeft, Compass, FileText } from 'lucide-react';
import { EscarabajoPortsTelemetryView } from './EscarabajoPortsTelemetryView';
import { LcResonatorBenchView } from './LcResonatorBenchView';
import { CartaPresentacionTecnicaView } from './CartaPresentacionTecnicaView';

type OperacionMode = 'puertos' | 'carta_tecnica' | 'resonador_lc';

interface EscarabajoOperacionViewProps {
  onNavigateToConfig: () => void;
}

export const EscarabajoOperacionView: React.FC<EscarabajoOperacionViewProps> = ({
  onNavigateToConfig,
}) => {
  const [mode, setMode] = useState<OperacionMode>('puertos');

  return (
    <div className="space-y-3">
      {/* Barra superior limpia y compacta de 1 fila estilo publicación científica / dotFly */}
      <div className="rounded-xl border border-slate-800 bg-[#0A0E17] px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
          <h1 className="text-base font-bold text-white tracking-tight whitespace-nowrap">
            LUCT · Escarabajo Determinista
          </h1>
          <span className="text-xs font-mono text-slate-400 truncate">
            Núcleo C99 (1.188 celdas · 6,36 KB RAM · Δ = 0 · 0 GPU)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800 font-mono text-xs">
            <button
              type="button"
              onClick={() => setMode('puertos')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                mode === 'puertos'
                  ? 'bg-cyan-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Simulación 3D</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('carta_tecnica')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                mode === 'carta_tecnica'
                  ? 'bg-amber-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Ficha Técnica y CPU</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('resonador_lc')}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                mode === 'resonador_lc'
                  ? 'bg-emerald-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Banco LC</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onNavigateToConfig}
            className="px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white font-mono text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Configurar</span>
          </button>
        </div>
      </div>

      {mode === 'puertos' ? (
        <EscarabajoPortsTelemetryView />
      ) : mode === 'carta_tecnica' ? (
        <CartaPresentacionTecnicaView
          onOpenSimulation={() => setMode('puertos')}
          onOpenLcBench={() => setMode('resonador_lc')}
        />
      ) : (
        <LcResonatorBenchView />
      )}
    </div>
  );
};
