/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ERROR BOUNDARY DE CONTENCIÓN DETERMINISTA LUCT (INFORMÁTICA CINÉTICA)
 * Evita la pantalla blanca ante cualquier excepción de renderizado o WebGL,
 * proporcionando diagnóstico aritmético y recuperación de estado en 1 clic.
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2, Home, Cpu } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTab?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('🛡️ [LUCT ErrorBoundary] Excepción interceptada:', error, errorInfo);
    this.setState({
      error,
      errorInfo,
    });
  }

  private handleResetState = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  private handleClearCorruptedBotStorage = () => {
    try {
      localStorage.removeItem('luct_bot_learned_verbs_v1');
      localStorage.removeItem('luct_ecosystem_secondary_cells_v2');
      localStorage.removeItem('luct_pending_holo_to_npc_v1');
      localStorage.removeItem('luct_pending_npc_to_holo_v1');
      window.dispatchEvent(new CustomEvent('luct_bot_verbs_updated', { detail: [] }));
      window.dispatchEvent(new CustomEvent('luct_ecosystem_cells_updated', { detail: [] }));
    } catch {
      // ignore
    }
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message || 'Error no especificado en tiempo de ejecución';
      const stack = this.state.error?.stack || this.state.errorInfo?.componentStack || '';

      return (
        <div className="min-h-[500px] flex items-center justify-center p-6 font-mono text-xs">
          <div className="max-w-3xl w-full p-6 rounded-2xl bg-slate-950 border-2 border-rose-500/80 shadow-2xl text-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-rose-500/40 pb-3">
              <div className="flex items-center gap-2 text-rose-400 font-black text-sm uppercase">
                <AlertTriangle className="w-5 h-5 text-rose-500" />
                <span>ESCUDO DE ESTABILIDAD LUCT · CONTENCIÓN DE FALLA EN TIEMPO DE EJECUCIÓN</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-500/50 text-rose-200 text-[10px] font-bold">
                Campo 15 Activado
              </span>
            </div>

            <p className="text-slate-300 text-[11px] leading-relaxed">
              La aplicación interceptó una excepción sin bloquear el navegador. Esto ocurre generalmente si una memoria anterior del bot o un búfer de WebGL contenía un valor nulo o fuera de rango. Puedes recuperar el estado limpio con los botones inferiores sin perder tus datos de diseño.
            </p>

            <div className="p-3 rounded-xl bg-slate-900 border border-rose-950 space-y-1.5">
              <div className="text-rose-300 font-bold text-[11px]">
                Diagnóstico del Error:
              </div>
              <div className="text-amber-200 font-bold break-all bg-black/40 p-2 rounded">
                {errorMessage}
              </div>
              {stack && (
                <details className="text-[10px] text-slate-400 pt-1">
                  <summary className="cursor-pointer hover:text-slate-200">Ver traza de componentes (Stack Trace)</summary>
                  <pre className="mt-2 p-2 bg-black/60 rounded max-h-48 overflow-y-auto whitespace-pre-wrap text-[9px] text-slate-400">
                    {stack}
                  </pre>
                </details>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={this.handleResetState}
                  className="px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer shadow transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reanudar Ejecución</span>
                </button>

                <button
                  onClick={this.handleClearCorruptedBotStorage}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer shadow transition"
                  title="Limpia registros residuales de palabras o células secundarias corruptas en localStorage y reinicia limpio"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Restablecer Memoria del Bot &amp; Recargar Limpio</span>
                </button>
              </div>

              {this.props.fallbackTab && (
                <button
                  onClick={this.props.fallbackTab}
                  className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-200 font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Ir a 01. Museo Vivo (Inicio Seguro)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
