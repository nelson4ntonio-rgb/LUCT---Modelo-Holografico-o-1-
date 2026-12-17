/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Header, NavTab, isOwnerEnvironment } from './components/Header';
import { InicioComercialView } from './components/InicioComercialView';
import { ManualComercialView } from './components/ManualComercialView';
import { MuseoCuriosidadesView } from './components/MuseoCuriosidadesView';
import { BigDataCelulasAnidadasView } from './components/BigDataCelulasAnidadasView';
import { VisionFrasesView } from './components/VisionFrasesView';
import { HologramPhotoGeneratorView } from './components/HologramPhotoGeneratorView';
import { FabricaNpcEsqueletoView } from './components/FabricaNpcEsqueletoView';
import { DanzaDeterministaNpcView } from './components/DanzaDeterministaNpcView';
import { MesaTrabajoView } from './components/MesaTrabajoView';
import { SandboxEscultor3DView } from './components/SandboxEscultor3DView';
import { PepeEscarabajoView } from './components/PepeEscarabajoView';
import { ResonanciaEnjambreView } from './components/ResonanciaEnjambreView';
import { ConwayLuctBenchmarkView } from './components/ConwayLuctBenchmarkView';
import { AuditoriaSistemasAncestralesView } from './components/AuditoriaSistemasAncestralesView';
import { ArmoniaCineticaBioView } from './components/ArmoniaCineticaBioView';
import { FhpFluidSimulatorView } from './components/FhpFluidSimulatorView';
import { EscarabajoConfigStudioView } from './components/EscarabajoConfigStudioView';
import { EscarabajoOperacionView } from './components/EscarabajoOperacionView';
import { VoxelCubeAuditSection } from './components/VoxelCubeAuditSection';
import { PrivateAuditCapacityChecklistView } from './components/PrivateAuditCapacityChecklistView';
import { LaboratoriosHipotesisView } from './components/LaboratoriosHipotesisView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IngestPacket } from './kernel/luct_types';
import { processKernelIngest } from './kernel/luct_engine';

// Carga desacoplada de la Carpeta Matemática Interna (src/carpeta_matematica_interna/).
// Visible únicamente para el propietario dentro de su entorno privado de trabajo.
const internalMathModules = import.meta.glob('./carpeta_matematica_interna/*.tsx', {
  eager: true,
}) as Record<string, Record<string, React.ComponentType<any>>>;

function getInternalComponent(fileName: string, exportName: string): React.ComponentType<any> | null {
  const mod = internalMathModules[`./carpeta_matematica_interna/${fileName}`];
  return mod && mod[exportName] ? mod[exportName] : null;
}

const BciEmbeddedEngineVaultView = getInternalComponent('BciEmbeddedEngineVaultView.tsx', 'BciEmbeddedEngineVaultView');
const TejidoPortadaView = getInternalComponent('TejidoPortadaView.tsx', 'TejidoPortadaView');
const CerebroVisualView = getInternalComponent('CerebroVisualView.tsx', 'CerebroVisualView');
const IngestionConsole = getInternalComponent('IngestionConsole.tsx', 'IngestionConsole');
const PomponView = getInternalComponent('PomponView.tsx', 'PomponView');
const LaMenteView = getInternalComponent('LaMenteView.tsx', 'LaMenteView');
const ShieldView = getInternalComponent('ShieldView.tsx', 'ShieldView');
const SpecViewer = getInternalComponent('SpecViewer.tsx', 'SpecViewer');

const HAS_INTERNAL_MATH_FOLDER = Object.keys(internalMathModules).length > 0;

export default function App() {
  const [isOwner] = useState<boolean>(() => isOwnerEnvironment());
  const [activeTab, setActiveTab] = useState<NavTab>('hipotesis_lab');
  const [editingActorId, setEditingActorId] = useState<string | null>(null);
  const [isMulticolorBg, setIsMulticolorBg] = useState<boolean>(true);

  const [activePacket, setActivePacket] = useState<IngestPacket>(() => processKernelIngest('505'));
  const [packetHistory, setPacketHistory] = useState<IngestPacket[]>(() => [
    processKernelIngest('505'),
    processKernelIngest('64'),
    processKernelIngest('49'),
    processKernelIngest('5'),
  ]);

  const handlePacketProcessed = (pkt: IngestPacket) => {
    setActivePacket(pkt);
    setPacketHistory((prev) => {
      const filtered = prev.filter((item) => item.rawInput !== pkt.rawInput);
      return [pkt, ...filtered].slice(0, 24);
    });
  };

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-hidden flex flex-col font-sans text-cyan-50 selection:bg-cyan-400 selection:text-slate-950 transition-colors duration-700 relative ${
        isMulticolorBg
          ? 'bg-[#020512] bg-[radial-gradient(ellipse_120%_90%_at_50%_-15%,rgba(16,185,129,0.22),rgba(6,182,212,0.18)_30%,rgba(168,85,247,0.16)_60%,rgba(2,5,18,0))]'
          : 'bg-[#020617] bg-[radial-gradient(ellipse_80%_80%_at_50%_-15%,rgba(6,182,212,0.18),rgba(2,6,23,0))]'
      }`}
    >
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenExportModal={() => {}}
        hasInternalMathFolder={HAS_INTERNAL_MATH_FOLDER}
        isMulticolorBg={isMulticolorBg}
        setIsMulticolorBg={setIsMulticolorBg}
      />

      <ErrorBoundary fallbackTab={() => setActiveTab('photo3d')}>
        {/* Main Viewport Content */}
        <main
          className={
            activeTab === 'escarabajo_operacion' || activeTab === 'hipotesis_lab'
              ? 'flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-4'
              : 'flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8'
          }
        >
        {/* HOJA 05: ESPECIFICACIONES, COMPARATIVAS Y DEMOSTRACIONES LUCT */}
        {activeTab === 'home' && <InicioComercialView onNavigateTab={setActiveTab} />}

        {/* VISTAS AUXILIARES ACCESIBLES DESDE ESPECIFICACIONES */}
        {activeTab === 'manual' && <ManualComercialView onNavigateTab={setActiveTab} />}
        {activeTab === 'museo' && <MuseoCuriosidadesView onNavigateTab={setActiveTab} />}

        {/* PILAR 04: APOYO BINAURAL & ESTADO 0 (SALUD) */}
        {activeTab === 'armonia_bio' && <ArmoniaCineticaBioView onNavigateTab={setActiveTab} />}

        {/* PILAR 01, 02, 03: HOLOGRAMA 3D, MESA DE TRABAJO (TEATRO) & HOMBRE BASAL / NPC */}
        {activeTab === 'photo3d' && (
          <HologramPhotoGeneratorView
            editingActorId={editingActorId}
            onClearEditingActor={() => setEditingActorId(null)}
            onNavigateToStage={() => setActiveTab('stage')}
            onNavigateToNpcFactory={() => setActiveTab('npc_factory')}
          />
        )}
        {activeTab === 'npc_factory' && (
          <FabricaNpcEsqueletoView
            onNavigateToPhoto3D={() => setActiveTab('photo3d')}
            onNavigateToStage={() => setActiveTab('stage')}
          />
        )}
        {activeTab === 'npc_dance_t0' && (
          <DanzaDeterministaNpcView
            onNavigateToPhoto3D={() => setActiveTab('photo3d')}
            onNavigateToNpcFactory={() => setActiveTab('npc_factory')}
          />
        )}
        {activeTab === 'stage' && (
          <MesaTrabajoView
            onEditActorInHoja06={(actorId) => {
              setEditingActorId(actorId);
              setActiveTab('photo3d');
            }}
            onCreateNewInHoja06={() => {
              setEditingActorId(null);
              setActiveTab('photo3d');
            }}
            onOpenSandbox3D={() => setActiveTab('sandbox3d')}
          />
        )}
        {activeTab === 'sandbox3d' && (
          <SandboxEscultor3DView
            onNavigateToPhoto3D={() => setActiveTab('photo3d')}
            onNavigateToStage={() => setActiveTab('stage')}
            onNavigateToOrigami56={() => setActiveTab('photo3d')}
          />
        )}
        {activeTab === 'pepe' && (
          <PepeEscarabajoView
            onNavigateToStage={() => setActiveTab('stage')}
            onNavigateToSandbox={() => setActiveTab('sandbox3d')}
            onNavigateToPhoto3D={() => setActiveTab('photo3d')}
          />
        )}
        {activeTab === 'conway' && <ConwayLuctBenchmarkView />}
        {activeTab === 'resonancia' && <ResonanciaEnjambreView />}
        {activeTab === 'vision' && <VisionFrasesView />}
        {activeTab === 'bigdata' && <BigDataCelulasAnidadasView />}
        {activeTab === 'ancestral' && (
          <AuditoriaSistemasAncestralesView onNavigateTab={setActiveTab} />
        )}
        {activeTab === 'fhp_fluid' && <FhpFluidSimulatorView />}
        {activeTab === 'escarabajo_config' && (
          <EscarabajoConfigStudioView
            onNavigateToOperacion={() => setActiveTab('escarabajo_operacion')}
          />
        )}
        {activeTab === 'escarabajo_operacion' && (
          <EscarabajoOperacionView
            onNavigateToConfig={() => setActiveTab('escarabajo_config')}
          />
        )}
        {activeTab === 'hipotesis_lab' && (
          <LaboratoriosHipotesisView onNavigateTab={setActiveTab} />
        )}

        {/* CARPETA MATEMÁTICA PRIVADA (SOLO ACCESIBLE PARA EL PROPIETARIO) */}
        {isOwner && activeTab === 'audit_checklist' && (
          <PrivateAuditCapacityChecklistView onNavigateTab={setActiveTab} />
        )}
        {isOwner && activeTab === 'voxel_cube_o1' && <VoxelCubeAuditSection />}
        {isOwner && activeTab === 'bci_c_vault' && BciEmbeddedEngineVaultView && (
          <BciEmbeddedEngineVaultView />
        )}
        {isOwner && activeTab === 'tejido' && TejidoPortadaView && (
          <TejidoPortadaView
            onNavigateTab={setActiveTab}
            onInjectAndOpenPompon={(val: string) => {
              const pkt = processKernelIngest(val);
              handlePacketProcessed(pkt);
              setActiveTab('pompon');
            }}
          />
        )}
        {isOwner && activeTab === 'cerebro' && CerebroVisualView && (
          <CerebroVisualView
            onNavigateToPepe={() => setActiveTab('pepe')}
            onNavigateToLaMente={() => setActiveTab('mente')}
          />
        )}
        {isOwner && activeTab === 'ingest' && IngestionConsole && (
          <IngestionConsole
            activePacket={activePacket}
            packetHistory={packetHistory}
            onPacketProcessed={handlePacketProcessed}
            onNavigateTab={setActiveTab}
          />
        )}
        {isOwner && activeTab === 'pompon' && PomponView && (
          <PomponView
            activePacket={activePacket}
            packetHistory={packetHistory}
            onInjectPacket={handlePacketProcessed}
            onNavigateTab={setActiveTab}
          />
        )}
        {isOwner && activeTab === 'mente' && LaMenteView && (
          <LaMenteView
            onNavigateToPepe={() => setActiveTab('pepe')}
            onNavigateToCommandCenter={() => setActiveTab('spec')}
          />
        )}
        {isOwner && activeTab === 'shield' && ShieldView && <ShieldView />}
        {isOwner && activeTab === 'spec' && SpecViewer && <SpecViewer />}
      </main>
      </ErrorBoundary>

      {/* Footer Holográfico Limpio con los 5 Pilares de Trabajo */}
      <footer className="border-t border-cyan-500/30 bg-[#030712]/95 backdrop-blur-md px-6 py-4 mt-auto text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono shadow-[0_-4px_25px_rgba(6,182,212,0.12)]">
        <div className="flex items-center gap-2">
          <span className="font-bold text-cyan-300">LUCT · ESTUDIO HOLOGRÁFICO &amp; APOYO BINAURAL</span>
          <span aria-hidden="true" className="text-cyan-500">·</span>
          <span className="text-slate-400">Cómputo O(1) · 0 MB VRAM · Compresión 29,000:1</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <button
            onClick={() => setActiveTab('photo3d')}
            className="hover:text-cyan-300 font-bold text-cyan-400 transition-colors cursor-pointer"
          >
            1. 🔮 Holograma 3D
          </button>
          <button
            onClick={() => setActiveTab('escarabajo_operacion')}
            className="hover:text-cyan-300 font-semibold text-cyan-400 transition-colors cursor-pointer"
          >
            2. 🪲 Escarabajo · Operando
          </button>
          <button
            onClick={() => setActiveTab('stage')}
            className="hover:text-teal-300 font-semibold text-teal-400 transition-colors cursor-pointer"
          >
            3. 🎭 Mesa de Trabajo (Teatro)
          </button>
          <button
            onClick={() => setActiveTab('npc_factory')}
            className="hover:text-amber-300 font-semibold text-amber-400 transition-colors cursor-pointer"
          >
            4. 🧍‍♂️ Hombre Basal &amp; NPC
          </button>
          <button
            onClick={() => setActiveTab('armonia_bio')}
            className="hover:text-emerald-300 font-bold text-emerald-400 transition-colors cursor-pointer"
          >
            5. 🎧 Apoyo Binaural
          </button>
          <button
            onClick={() => setActiveTab('home')}
            className="hover:text-indigo-300 font-semibold text-indigo-400 transition-colors cursor-pointer"
          >
            6. 📊 Especificaciones
          </button>
          <button
            onClick={() => setActiveTab('fhp_fluid')}
            className="hover:text-sky-300 font-semibold text-sky-400 transition-colors cursor-pointer"
          >
            7. 🧪 Fluidos &amp; Programadores
          </button>
          <button
            onClick={() => setActiveTab('escarabajo_config')}
            className="hover:text-emerald-300 font-semibold text-emerald-400 transition-colors cursor-pointer"
          >
            8. ⚙️ Escarabajo · Configurar
          </button>
          <button
            onClick={() => setActiveTab('hipotesis_lab')}
            className="hover:text-[#F5DCB0] font-semibold text-[#DFAA5B] transition-colors cursor-pointer"
          >
            9. 🪐 Laboratorios de Hipótesis
          </button>
          <a
            href="https://www.paypal.com/donate/?business=nelson4ntonio%40gmail.com&currency_code=USD&item_name=Apoyo+Desarrollo+Motor+Determinista+O(1)+%26+Presets"
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black transition-all shadow-[0_0_12px_rgba(34,211,238,0.4)]"
          >
            ♥ Donar vía PayPal
          </a>
        </div>
      </footer>
    </div>
  );
}
