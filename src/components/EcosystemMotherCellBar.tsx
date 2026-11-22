/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  ChevronDown,
  ChevronUp,
  Zap,
  Share2,
  Plus,
  CheckCircle2,
  PauseCircle,
  Sparkles,
  Layers,
  ArrowRight,
  Backpack,
  Code2,
  Copy,
  Download,
  Check,
} from 'lucide-react';
import {
  HIGHER_ORDER_MOTHER_CELLS,
  MotherCellVerbId,
  SecondaryExecutionCell,
  EcosystemTargetSheet,
  BotLearnedVerbEntry,
  getStoredEcosystemSecondaryCells,
  getStoredBotLearnedVerbs,
  attachOrUpdateSecondaryCellInEcosystem,
  toggleSecondaryCellBit9Order,
  spawnSecondaryExecutionCell,
  translateNativeWordToMolecule,
  evaluateStructuralTensionFilter,
  synthesizeBotPresentMemory9Bit,
  resolveMotherCellViaPompon,
  routeThroughPomponCentralKnot,
} from '../kernel/luct_mother_cell_engine';
import { NavTab } from './Header';

interface EcosystemMotherCellBarProps {
  activeTab: NavTab;
  onNavigateTab: (tab: NavTab) => void;
}

export const EcosystemMotherCellBar: React.FC<EcosystemMotherCellBarProps> = ({
  activeTab,
  onNavigateTab,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isBackpackOpen, setIsBackpackOpen] = useState<boolean>(false);
  const [selectedRobloxPreset, setSelectedRobloxPreset] = useState<
    'npc_biped_142857' | 'hologram_voxel_9bit' | 'ecosystem_full_stage'
  >('npc_biped_142857');
  const [copiedLuaSuccess, setCopiedLuaSuccess] = useState<boolean>(false);

  const [secondaryCells, setSecondaryCells] = useState<SecondaryExecutionCell[]>(
    () => getStoredEcosystemSecondaryCells()
  );
  const [learnedVerbs, setLearnedVerbs] = useState<BotLearnedVerbEntry[]>(
    () => getStoredBotLearnedVerbs()
  );

  // Estados para crear / dividir una nueva Célula Secundaria desde una Célula Madre
  const [selectedMotherId, setSelectedMotherId] =
    useState<MotherCellVerbId>('MC_PALPITAR');
  const [targetSheet, setTargetSheet] = useState<EcosystemTargetSheet>('photo3d');
  const [targetObjectChoice, setTargetObjectChoice] = useState<string>(
    'layer_utero_unified_1|00. EL BEBÉ (TO BE) PALPITAR · Holograma 3D Único'
  );
  const [vacuumChannel, setVacuumChannel] = useState<number>(0);
  const [tensionSlider, setTensionSlider] = useState<number>(0.21);

  // Estado del Traductor de Lenguaje Nativo (Por defecto: PALPITAR = 8 letras + 9° bit = 9)
  const [nativeWordInput, setNativeWordInput] = useState<string>('PALPITAR');
  const [botSubjectInput, setBotSubjectInput] = useState<string>('EL BEBÉ');
  const [botEntityKind, setBotEntityKind] = useState<
    'PERSON (HE/SHE · SER VIVO)' | 'THING (IT · OBJETO/COSA)'
  >('PERSON (HE/SHE · SER VIVO)');

  useEffect(() => {
    const syncCells = () => {
      setSecondaryCells(getStoredEcosystemSecondaryCells());
    };
    const syncVerbs = () => {
      const updated = getStoredBotLearnedVerbs();
      setLearnedVerbs(updated);
      if (updated.length > 0 && updated[0]) {
        if (updated[0].verbWord) setNativeWordInput(updated[0].verbWord);
        if (updated[0].subjectName) setBotSubjectInput(updated[0].subjectName);
      }
    };
    window.addEventListener('luct_ecosystem_cells_updated', syncCells);
    window.addEventListener('luct_bot_verbs_updated', syncVerbs);
    return () => {
      window.removeEventListener('luct_ecosystem_cells_updated', syncCells);
      window.removeEventListener('luct_bot_verbs_updated', syncVerbs);
    };
  }, []);

  const selectedMother = useMemo(
    () => resolveMotherCellViaPompon(selectedMotherId),
    [selectedMotherId]
  );

  const pomponKnotRoute = useMemo(() => {
    const tabSectorMap: Record<string, number> = {
      museo: 1,
      photo3d: 2,
      npc_factory: 3,
      stage: 4,
      sandbox3d: 5,
      pepe: 6,
      bigdata: 7,
      resonancia: 8,
      home: 9,
    };
    const domainSector = tabSectorMap[activeTab] || 5;
    return routeThroughPomponCentralKnot({
      domainSector1to9: domainSector,
      ringSlot1to9: (vacuumChannel % 9) + 1,
      tipSlot1to9: (selectedMother.peonMatterCode4 % 9) + 1,
      peonMatter4: selectedMother.peonMatterCode4,
      triuneAxis1: selectedMother.defaultAxisBit5,
      vacuumChannel3: vacuumChannel,
      orderClosureBit9: 1,
      linearPoolSize: 729,
    });
  }, [activeTab, vacuumChannel, selectedMother]);

  const moleculeTranslation = useMemo(
    () => translateNativeWordToMolecule(nativeWordInput || 'PALPITAR', vacuumChannel, 1),
    [nativeWordInput, vacuumChannel]
  );

  const botPresentMemory9 = useMemo(
    () =>
      synthesizeBotPresentMemory9Bit({
        subjectSpanish: botSubjectInput || 'EL BEBÉ',
        entityKind: botEntityKind,
        verbWord: nativeWordInput || 'PALPITAR',
        vacuumChannel0to7: vacuumChannel,
        orderClosureBit9: 1,
      }),
    [botSubjectInput, botEntityKind, nativeWordInput, vacuumChannel]
  );

  const liveTensionEval = useMemo(
    () => evaluateStructuralTensionFilter(tensionSlider),
    [tensionSlider]
  );

  const activeClosedCount = useMemo(
    () =>
      secondaryCells.filter((c) => c?.kineticByte9?.bit9_OrderClosure === 1)
        .length,
    [secondaryCells]
  );

  const handleSpawnAndAttachSecondaryCell = () => {
    const [objId, objLabel] = targetObjectChoice.split('|');
    const newCell = spawnSecondaryExecutionCell({
      motherCellId: selectedMotherId,
      targetSheet,
      targetObjectId: objId || 'layer_utero_unified_1',
      targetObjectLabel: objLabel || 'Objeto del Ecosistema',
      vacuumChannel0to7: vacuumChannel,
      orderClosureBit9: 1,
      tensionNorm: tensionSlider,
      amplitudeScale: 1.0,
      phaseMultiplierX: 1,
    });
    const updated = attachOrUpdateSecondaryCellInEcosystem(newCell);
    setSecondaryCells(updated);
    // Avanzar al siguiente canal de vacío libre (0..7) automáticamente para evitar colisiones
    setVacuumChannel((prev) => (prev + 1) % 8);
  };

  const handleOpenHologramFullScreen = (preset?: 'jellyfish_poly' | 'default') => {
    try {
      if (preset === 'jellyfish_poly') {
        sessionStorage.setItem('luct_requested_holo_preset', 'jellyfish_poly');
      }
      sessionStorage.setItem('luct_force_holo_fullscreen', '1');
      window.dispatchEvent(
        new CustomEvent('luct_open_hologram_fullscreen', {
          detail: { preset: preset || 'default' },
        })
      );
    } catch {
      // ignore storage errors
    }
    onNavigateTab('photo3d');
  };

  // Generador determinista de Scripts .LUA (Luau) listos para pegar en Roblox Studio sin usar Claves API externas
  const generatedRobloxLuaCode = useMemo(() => {
    const activeVerb = nativeWordInput || 'PALPITAR';
    const activeSubj = botSubjectInput || 'EL BEBÉ';
    const byteBin = moleculeTranslation.synthesizedByte9.binary9ClosureString;

    if (selectedRobloxPreset === 'npc_biped_142857') {
      return `-- ═══════════════════════════════════════════════════════════════════════════
-- SCRIPT LUAU PARA ROBLOX STUDIO · GENERADO DIRECTAMENTE DESDE TU APP LUCT
-- (NO REQUIERE CLAVE API DE GEMINI NI ESPERAR AL ASISTENTE DE ROBLOX)
-- Cómo usarlo: En Roblox Studio, crea un "Script" dentro de Workspace o ServerScriptService,
-- pega este código y presiona "Play".
-- Molécula Activa: ${activeSubj} -> ${activeVerb} | Byte 9-Bit: ${byteBin}
-- ═══════════════════════════════════════════════════════════════════════════

local RunService = game:GetService("RunService")

local npcModel = Instance.new("Model")
npcModel.Name = "NPC_Bipedo_LUCT_142857"
npcModel.Parent = workspace

local function createBonePart(name, sizeVec, colorRGB, posVec, isAnchored)
	local p = Instance.new("Part")
	p.Name = name
	p.Size = sizeVec
	p.Color = colorRGB
	p.Material = Enum.Material.Neon
	p.Position = posVec
	p.Anchored = isAnchored
	p.CanCollide = false
	p.Parent = npcModel
	return p
end

-- 1. Chaveta Central [5] (Pelvis / Torso Base)
local pelvis = createBonePart("Chaveta5_Pelvis", Vector3.new(2.2, 2.6, 1.2), Color3.fromRGB(34, 211, 238), Vector3.new(0, 7, 0), true)
local head = createBonePart("Cabeza_Corona9", Vector3.new(1.5, 1.5, 1.5), Color3.fromRGB(250, 204, 21), Vector3.new(0, 9.4, 0), true)

-- 2. Huesos Rígidos (Tipo 2) y Pistones de Rodilla/Codo (Tipo 1)
local legLeft = createBonePart("Pierna_Izquierda", Vector3.new(0.8, 3.2, 0.8), Color3.fromRGB(16, 185, 129), Vector3.new(-0.7, 4.0, 0), true)
local legRight = createBonePart("Pierna_Derecha", Vector3.new(0.8, 3.2, 0.8), Color3.fromRGB(16, 185, 129), Vector3.new(0.7, 4.0, 0), true)
local armLeft = createBonePart("Brazo_Izquierdo", Vector3.new(0.7, 2.8, 0.7), Color3.fromRGB(232, 121, 249), Vector3.new(-1.6, 7.0, 0), true)
local armRight = createBonePart("Brazo_Derecho", Vector3.new(0.7, 2.8, 0.7), Color3.fromRGB(232, 121, 249), Vector3.new(1.6, 7.0, 0), true)

-- 3. Secuencia Cíclica 142857 (6 pasos activos + 1 paso de descanso e inercia = 7)
local SEVEN_STEP_WEIGHTS = {0.55, 0.72, 0.64, 0.92, 0.78, 1.00, 0.08}
local tAccum = 0

RunService.Heartbeat:Connect(function(dt)
	tAccum = tAccum + dt
	local stepIndex = (math.floor(tAccum * 3.5) % 7) + 1
	local weight = SEVEN_STEP_WEIGHTS[stepIndex]
	local phase = tAccum * 4.0 * weight

	local swing = math.sin(phase) * 0.65
	local breathY = math.cos(tAccum * 2.0) * 0.18

	pelvis.CFrame = CFrame.new(0, 7.0 + breathY, 0)
	head.CFrame = CFrame.new(0, 9.4 + breathY * 1.2, 0)
	legLeft.CFrame = CFrame.new(-0.7, 4.0 + breathY, math.sin(phase) * 0.8) * CFrame.Angles(swing, 0, 0)
	legRight.CFrame = CFrame.new(0.7, 4.0 + breathY, -math.sin(phase) * 0.8) * CFrame.Angles(-swing, 0, 0)
	armLeft.CFrame = CFrame.new(-1.6, 7.0 + breathY, -math.sin(phase) * 0.6) * CFrame.Angles(-swing * 0.8, 0, 0)
	armRight.CFrame = CFrame.new(1.6, 7.0 + breathY, math.sin(phase) * 0.6) * CFrame.Angles(swing * 0.8, 0, 0)
end)
`;
    }

    if (selectedRobloxPreset === 'hologram_voxel_9bit') {
      return `-- ═══════════════════════════════════════════════════════════════════════════
-- HOLOGRAMA 3D DE VÓXELES + LATIDO (3/4)^3 EN ROBLOX STUDIO (LUAU)
-- Pega este Script en Workspace o ServerScriptService en Roblox Studio.
-- Molécula: ${activeVerb} (${byteBin})
-- ═══════════════════════════════════════════════════════════════════════════

local RunService = game:GetService("RunService")

local holoFolder = Instance.new("Folder")
holoFolder.Name = "Holograma_3D_Voxels_LUCT"
holoFolder.Parent = workspace

local gridN = 12
local voxels = {}

for y = 1, gridN do
	for x = 1, gridN do
		local nx = (x / gridN - 0.5) * 2
		local ny = (y / gridN - 0.5) * 2
		local r = math.sqrt(nx * nx + ny * ny)
		if r <= 1.05 then
			local p = Instance.new("Part")
			p.Size = Vector3.new(0.85, 0.85, 0.85)
			p.Anchored = true
			p.CanCollide = false
			p.Material = Enum.Material.Neon
			p.Color = Color3.fromHSV((0.52 + r * 0.25) % 1, 0.85, 1.0)
			p.Parent = holoFolder
			table.insert(voxels, {part = p, bx = x * 1.0, by = 6 + y * 1.0, dist = r})
		end
	end
end

local t = 0
RunService.Heartbeat:Connect(function(dt)
	t = t + dt
	local heartBeat = math.pow(math.max(0, math.sin(t * 3.4)), 4) * 0.421875 -- (3/4)^3 = 27/64
	for _, v in ipairs(voxels) do
		local zWave = math.sin(v.dist * 4.5 - t * 3.2) * 1.6 + heartBeat * 3.0
		v.part.Position = Vector3.new(v.bx, v.by, zWave)
	end
end)
`;
    }

    return `-- ═══════════════════════════════════════════════════════════════════════════
-- ESCENARIO COMPLETO LUCT EN ROBLOX STUDIO (MEDUSA 3D + ÁRBOL FRACTAL + PLATAFORMA)
-- Pega este Script dentro de Workspace o ServerScriptService en Roblox Studio.
-- ═══════════════════════════════════════════════════════════════════════════

local RunService = game:GetService("RunService")

local stage = Instance.new("Model")
stage.Name = "Escenario_LUCT_3D"
stage.Parent = workspace

-- Plataforma Base Matriz Lo Shu (15x15)
local base = Instance.new("Part")
base.Name = "Base_LoShu_15"
base.Size = Vector3.new(30, 1, 30)
base.Position = Vector3.new(0, 0.5, 0)
base.Anchored = true
base.Material = Enum.Material.Glass
base.Color = Color3.fromRGB(8, 47, 73)
base.Parent = stage

-- Umbrela de Medusa Holográfica 3D y 7 Tentáculos (6 activos + 1 reposo)
local tentacles = {}
for i = 1, 7 do
	local angle = (i / 7) * math.pi * 2
	local tPart = Instance.new("Part")
	tPart.Name = "Tentaculo_" .. tostring(i)
	tPart.Size = Vector3.new(0.6, 5.5, 0.6)
	tPart.Anchored = true
	tPart.CanCollide = false
	tPart.Material = Enum.Material.Neon
	tPart.Color = (i == 7) and Color3.fromRGB(250, 204, 21) or Color3.fromRGB(34, 211, 238)
	tPart.Parent = stage
	table.insert(tentacles, {part = tPart, ang = angle, idx = i})
end

local elapsed = 0
RunService.Heartbeat:Connect(function(dt)
	elapsed = elapsed + dt
	for _, item in ipairs(tentacles) do
		local pulse = math.sin(elapsed * 2.8 + item.idx * 0.9) * 1.4
		local rx = math.cos(item.ang) * (4.5 + pulse * 0.3)
		local rz = math.sin(item.ang) * (4.5 + pulse * 0.3)
		item.part.CFrame = CFrame.new(rx, 8 + pulse * 0.5, rz) * CFrame.Angles(pulse * 0.15, item.ang, 0)
	end
end)
`;
  }, [selectedRobloxPreset, nativeWordInput, botSubjectInput, moleculeTranslation]);

  const handleCopyRobloxLua = () => {
    try {
      navigator.clipboard.writeText(generatedRobloxLuaCode);
      setCopiedLuaSuccess(true);
      setTimeout(() => setCopiedLuaSuccess(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadRobloxLua = () => {
    const blob = new Blob([generatedRobloxLuaCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roblox_luct_${selectedRobloxPreset}.lua`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-950 border-b border-cyan-500/50 text-white font-mono text-xs shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 space-y-2">
        {/* ═══════════════════════════════════════════════════════════════════════════
            1° ACCESO GIGANTE PARA CELULARES Y REDES SOCIALES: ICONO HOLOGRAMA + MINIATURA HOLOGRAMA MEDUSA (SOLO EN LA PÁGINA DE INICIO)
           ═══════════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'museo' && (
          <div className="w-full rounded-2xl bg-gradient-to-r from-cyan-950 via-indigo-950 to-fuchsia-950 border-2 border-cyan-400 shadow-[0_0_25px_rgba(34,211,238,0.35)] p-2.5 sm:p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleOpenHologramFullScreen('jellyfish_poly')}
              className="w-full sm:w-auto flex-1 flex items-center gap-3 sm:gap-4 text-left cursor-pointer group"
            >
              {/* 1. PRIMERO: ICONO HOLOGRAMA 3D LUMINOSO */}
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-fuchsia-500 p-0.5 shadow-[0_0_18px_rgba(34,211,238,0.65)] shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform">
                <div className="w-full h-full rounded-[14px] bg-slate-950/90 flex flex-col items-center justify-center relative overflow-hidden">
                  <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-300 fill-cyan-400/30 animate-pulse" />
                  <span className="text-[8px] font-black tracking-tighter text-amber-300 uppercase mt-0.5">
                    HOLO 3D
                  </span>
                </div>
              </div>

              {/* 2. MINIATURA DEL HOLOGRAMA MEDUSA (IMAGEN PEQUEÑITA VECTORIAL/HOLOGRÁFICA DE ALTA NITIDEZ) */}
              <div
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#050816] border-2 border-fuchsia-400/80 shadow-[0_0_15px_rgba(232,121,249,0.45)] shrink-0 flex flex-col items-center justify-center relative overflow-hidden group-hover:scale-105 transition-transform"
                title="Miniatura Holograma Medusa 3D (Ciclo 504)"
              >
                <svg
                  viewBox="0 0 64 64"
                  className="w-12 h-12 sm:w-14 sm:h-14"
                  aria-label="Holograma Medusa 3D"
                >
                  <defs>
                    <linearGradient id="medusaBellGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#67e8f9" />
                      <stop offset="55%" stopColor="#c084fc" />
                      <stop offset="100%" stopColor="#f472b6" />
                    </linearGradient>
                  </defs>
                  {/* Halo Holográfico */}
                  <circle cx="32" cy="24" r="20" fill="rgba(34,211,238,0.12)" />
                  {/* Umbrela Poligonal Facetada de la Medusa */}
                  <polygon
                    points="32,6 44,10 52,20 50,28 32,25 14,28 12,20 20,10"
                    fill="url(#medusaBellGrad)"
                    stroke="#a5f3fc"
                    strokeWidth="1.5"
                  />
                  <polygon
                    points="32,9 40,13 44,21 32,23 20,21 24,13"
                    fill="rgba(255,255,255,0.28)"
                    stroke="#f0abfc"
                    strokeWidth="1"
                  />
                  {/* Nervaduras Radiales */}
                  <line x1="32" y1="6" x2="20" y2="26" stroke="#e0f2fe" strokeWidth="1" />
                  <line x1="32" y1="6" x2="32" y2="25" stroke="#ffffff" strokeWidth="1.2" />
                  <line x1="32" y1="6" x2="44" y2="26" stroke="#e0f2fe" strokeWidth="1" />
                  {/* 7 Tentáculos Holográficos Articulados con Nodos */}
                  <path d="M18,27 Q15,38 19,50 Q21,55 17,60" stroke="#22d3ee" strokeWidth="1.6" fill="none" />
                  <path d="M23,27 Q21,40 25,52 Q26,57 23,61" stroke="#e879f9" strokeWidth="1.6" fill="none" />
                  <path d="M28,26 Q27,40 29,55" stroke="#67e8f9" strokeWidth="1.8" fill="none" />
                  <path d="M32,26 Q34,41 31,58" stroke="#f472b6" strokeWidth="2.2" fill="none" />
                  <path d="M36,26 Q38,40 35,55" stroke="#67e8f9" strokeWidth="1.8" fill="none" />
                  <path d="M41,27 Q43,40 39,52 Q38,57 41,61" stroke="#e879f9" strokeWidth="1.6" fill="none" />
                  <path d="M46,27 Q49,38 45,50 Q43,55 47,60" stroke="#22d3ee" strokeWidth="1.6" fill="none" />
                  {/* Nodos luminosos */}
                  <circle cx="32" cy="8" r="2" fill="#ffffff" />
                  <circle cx="23" cy="39" r="1.5" fill="#fef08a" />
                  <circle cx="32" cy="42" r="1.8" fill="#ffffff" />
                  <circle cx="41" cy="39" r="1.5" fill="#fef08a" />
                </svg>
                <span className="absolute bottom-0.5 inset-x-0 text-center text-[7px] font-extrabold text-cyan-200 bg-slate-950/80">
                  MEDUSA 3D
                </span>
              </div>

              {/* 3. TEXTO CLARO Y GRANDE PARA ENTRAR EN 1 TOQUE DESDE CELULARES */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wide shadow">
                    📱 ACCESO RÁPIDO CELULARES
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/30 border border-cyan-300 text-cyan-200 font-bold text-[10px]">
                    FULL SCREEN 3D
                  </span>
                </div>
                <div className="text-sm sm:text-lg font-black text-white group-hover:text-cyan-300 transition-colors leading-tight mt-1">
                  ★ ENTRAR AL HOLOGRAMA 3D (ESTUDIO HOLOGRÁFICO)
                </div>
                <div className="text-[11px] text-cyan-200/90 leading-snug mt-0.5">
                  Toca aquí para abrir el <strong>Holograma Medusa 3D</strong> o subir tu foto en <strong>Pantalla Completa</strong>
                </div>
              </div>
            </button>

            {/* BOTÓN DE ACCIÓN GIGANTE */}
            <div className="w-full sm:w-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenHologramFullScreen('jellyfish_poly')}
                className="flex-1 sm:flex-initial px-4 py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-teal-300 to-amber-300 hover:from-cyan-300 hover:to-amber-200 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(34,211,238,0.5)] cursor-pointer transition-transform active:scale-95"
              >
                <span>🔮 ABRIR HOLOGRAMA (FULL SCREEN)</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════════
            1B° ACCESO DIRECTO EN PÁGINA INICIAL: ARMONÍA CINÉTICA & ESTADO 0 (APOYO A MEDICAMENTOS Y REPOSO)
           ═══════════════════════════════════════════════════════════════════════════ */}
        {activeTab === 'museo' && (
          <div className="w-full rounded-2xl bg-gradient-to-r from-emerald-950 via-teal-950 to-cyan-950 border-2 border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.3)] p-2.5 sm:p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('armonia_bio')}
              className="w-full sm:w-auto flex-1 flex items-center gap-3 sm:gap-4 text-left cursor-pointer group"
            >
              {/* ICONO AUDÍFONOS ESTADO 0 */}
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-500 p-0.5 shadow-[0_0_18px_rgba(16,185,129,0.6)] shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform">
                <div className="w-full h-full rounded-[14px] bg-slate-950/90 flex flex-col items-center justify-center relative overflow-hidden">
                  <span className="text-2xl sm:text-3xl">🎧</span>
                  <span className="text-[8px] font-black tracking-tighter text-emerald-300 uppercase mt-0.5">
                    ESTADO 0
                  </span>
                </div>
              </div>

              {/* TEXTO CLARO Y SENCILLO PARA USUARIOS CON POCO CONOCIMIENTO */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 font-black text-[10px] uppercase tracking-wide shadow">
                    🩺 APOYO AL DESCANSO Y TRATAMIENTO MÉDICO
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/30 border border-cyan-300 text-cyan-200 font-bold text-[10px]">
                    AUDÍFONOS DE CASCO · VOLUMEN BAJO
                  </span>
                </div>
                <div className="text-sm sm:text-lg font-black text-white group-hover:text-emerald-300 transition-colors leading-tight mt-1">
                  ★ ENTRAR A ARMONÍA CINÉTICA &amp; ESTADO 0 DE REPOSO (INTERFAZ ULTRA SENCILLA)
                </div>
                <div className="text-[11px] text-emerald-100/90 leading-snug mt-0.5">
                  Lleva tu cuerpo al <strong>Estado 0 de calma física</strong> para que tus medicamentos no luchen contra el estrés. <em>(No es magia ni reemplaza la medicina: prepara tu cuerpo en su mejor condición natural)</em>.
                </div>
              </div>
            </button>

            {/* BOTÓN DE ACCIÓN GIGANTE */}
            <div className="w-full sm:w-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('armonia_bio')}
                className="flex-1 sm:flex-initial px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 hover:from-emerald-300 hover:to-cyan-200 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.5)] cursor-pointer transition-transform active:scale-95"
              >
                <span>🎧 ABRIR ESTADO 0 (SALUD)</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
          </div>
        )}

        {/* CINTA COMPACTA SECUNDARIA DEL ECOSISTEMA */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-teal-500/20 border border-teal-400/50 text-teal-300 font-bold text-[10px] flex items-center gap-1">
              <Cpu className="w-3 h-3 text-teal-400" />
              <span>POMPÓN FRACTAL · NUDO CENTRAL [5] → CÉLULAS (8+1=9)</span>
            </span>

            <span
              className="px-2 py-0.5 rounded bg-indigo-950/90 border border-indigo-400/60 text-indigo-200 font-bold text-[10px]"
              title={pomponKnotRoute.arithmeticProofDec}
            >
              🧶 Hebra #{pomponKnotRoute.cube729Index}/729 · Profundidad d={pomponKnotRoute.lookupDepthSteps} salto · {pomponKnotRoute.collisionCount} Choques
            </span>

            <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-rose-950/80 border border-rose-400/60 text-rose-200 font-bold text-[10px]">
              🧠 Recuerdo Bot: &quot;{botPresentMemory9?.presentThoughtSentence || 'EL BEBÉ (TO BE) PALPITAR'}&quot; (6+3=9 Bits)
            </span>

            <button
              onClick={() => onNavigateTab('npc_factory')}
              className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-bold text-[10px] cursor-pointer transition flex items-center gap-1"
              title="Ir a 02b. Fábrica de NPC & Taller de Articulación Modular (Retroalimentación de Palabras al Bot)"
            >
              <span>⛄ Fábrica NPC ({learnedVerbs?.length || 0} Verbos)</span>
            </button>

            <span className="hidden lg:inline-block text-[11px] text-slate-300">
              Secundarias:{' '}
              <strong className="text-teal-300">
                {activeClosedCount}/{secondaryCells?.length || 0} Cerradas (9° Bit)
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigateTab('resonancia')}
              className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] flex items-center gap-1.5 cursor-pointer transition ${
                activeTab === 'resonancia'
                  ? 'bg-emerald-400 text-slate-950 border-white shadow-[0_0_15px_rgba(16,185,129,0.5)]'
                  : 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/70 text-emerald-200'
              }`}
              title="Abrir Demostración Empresarial: Enjambre Descentralizado Pecky para Caña de Azúcar (Óptimo 15% Sacarosa/Humedad + Aviso de Hormigueros)"
            >
              <span>🐝 Enjambre Pecky (Caña 15%)</span>
            </button>

            <button
              type="button"
              onClick={() => setIsBackpackOpen((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] flex items-center gap-1.5 cursor-pointer transition ${
                isBackpackOpen
                  ? 'bg-amber-400 text-slate-950 border-white shadow-[0_0_15px_rgba(251,191,36,0.5)]'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/70 text-amber-200'
              }`}
              title="Abrir Mochila Rápida de Sesión y Exportador directo de Scripts .LUA para Roblox Studio (Sin necesidad de Clave API en Roblox)"
            >
              <Backpack className="w-3.5 h-3.5" />
              <span>🎒 Mochila Rápida &amp; 🚀 Roblox .LUA</span>
              {isBackpackOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              onClick={() => setIsExpanded((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-teal-500/50 text-teal-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer transition"
            >
              <Share2 className="w-3 h-3 text-amber-300" />
              <span>
                {isExpanded
                  ? 'Ocultar Consola (6+3=9)'
                  : '🧬 Consola Células Madres (6+3=9)'}
              </span>
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════════════
            PANEL DESPLEGABLE: 🎒 MOCHILA RÁPIDA DE SESIÓN & 🚀 EXPORTADOR DIRECTO .LUA PARA ROBLOX STUDIO
            (Resuelve el problema de las claves API en Roblox generando el código Luau listo para pegar)
           ═══════════════════════════════════════════════════════════════════════════ */}
        {isBackpackOpen && (
          <div className="mt-3 pt-3 border-t border-amber-500/40 grid grid-cols-1 lg:grid-cols-12 gap-3 pb-2">
            {/* COLUMNA IZQUIERDA (5 COLS): MOCHILA RÁPIDA PARA PASAR PIEZAS ENTRE PESTAÑAS EN 1 CLIC */}
            <div className="lg:col-span-5 p-3.5 rounded-xl bg-slate-900/95 border border-amber-400/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-black text-amber-300 uppercase flex items-center gap-1.5 text-xs">
                  <Backpack className="w-4 h-4 text-amber-400" />
                  <span>1. Mochila Rápida de Sesión (Pasar Piezas en 1 Clic)</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-400/40 text-amber-200 text-[10px] font-bold">
                  {secondaryCells.length} Piezas Activas
                </span>
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                Lleva tus creaciones (Hologramas, NPCs, Verbos y Células) directamente de una pestaña a otra con 1 solo toque:
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('photo3d')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-cyan-950 border border-cyan-500/50 text-left cursor-pointer transition"
                >
                  <div className="text-xs font-black text-cyan-300">🔮 01. Holograma</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Esculpir y Pintar 3D</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('npc_factory')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-amber-950 border border-amber-500/50 text-left cursor-pointer transition"
                >
                  <div className="text-xs font-black text-amber-300">⛄ 02. Fábrica NPC</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {learnedVerbs.length} Verbos Aprendidos
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('stage')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-indigo-950 border border-indigo-500/50 text-left cursor-pointer transition"
                >
                  <div className="text-xs font-black text-indigo-300">🎬 03. Mesa 3D</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Escenario Multi-Actor</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('sandbox3d')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-teal-950 border border-teal-500/50 text-left cursor-pointer transition"
                >
                  <div className="text-xs font-black text-teal-300">🧊 05. Sandbox 3D</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Física y Terreno</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('pepe')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-rose-950 border border-rose-500/50 text-left cursor-pointer transition"
                >
                  <div className="text-xs font-black text-rose-300">🫀 06. Fisiología</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Corazón y Pulmones</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('armonia_bio')}
                  className="p-2.5 rounded-xl bg-slate-950 hover:bg-emerald-950 border border-emerald-500/50 text-left cursor-pointer transition"
                >
                  <div className="text-xs font-black text-emerald-300">🎧 ★ Estado 0</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Salud y Reposo</div>
                </button>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 max-h-36 overflow-y-auto">
                <div className="text-[10px] font-bold text-teal-300">
                  Piezas guardadas en tu Mochila de Sesión:
                </div>
                {secondaryCells.slice(0, 5).map((cell) => (
                  <div
                    key={cell.id}
                    className="flex items-center justify-between gap-2 text-[10px] py-1 border-b border-slate-900 last:border-0"
                  >
                    <span className="text-slate-200 truncate">
                      • <strong>[{cell.motherMolecule}]</strong> {cell.targetObjectLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab(cell.targetSheet as NavTab)}
                      className="px-2 py-0.5 rounded bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 font-bold shrink-0 cursor-pointer"
                    >
                      Abrir →
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* COLUMNA DERECHA (7 COLS): EXPORTADOR DIRECTO DE SCRIPTS .LUA PARA ROBLOX STUDIO (SIN CLAVE API) */}
            <div className="lg:col-span-7 p-3.5 rounded-xl bg-slate-900/95 border-2 border-cyan-400/60 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-cyan-300 uppercase flex items-center gap-1.5 text-xs">
                  <Code2 className="w-4 h-4 text-cyan-400" />
                  <span>2. 🚀 Exportador Directo .LUA para Roblox Studio (Sin Claves API ni Esperas)</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 font-black text-[10px]">
                  ✓ 100% GRATIS · COPIAR Y PEGAR
                </span>
              </div>

              <p className="text-[11px] text-slate-200 leading-relaxed">
                <strong>¿Te dio error la clave API en el Asistente de Roblox Studio?</strong> Con este generador no necesitas conectar ninguna clave ni pagar créditos: elige qué modelo quieres llevar a Roblox, copia el código <code>.LUA</code> y pégalo directo en un <strong>Script</strong> dentro de <code>Workspace</code> en Roblox Studio.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  {
                    id: 'npc_biped_142857' as const,
                    label: '🤖 1. NPC Bípedo (Marcha 142857)',
                  },
                  {
                    id: 'hologram_voxel_9bit' as const,
                    label: '🔮 2. Holograma 3D de Vóxeles',
                  },
                  {
                    id: 'ecosystem_full_stage' as const,
                    label: '🪼 3. Escenario Medusa 3D Completo',
                  },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedRobloxPreset(preset.id)}
                    className={`px-3 py-1.5 rounded-lg border font-bold text-[10px] cursor-pointer transition ${
                      selectedRobloxPreset === preset.id
                        ? 'bg-cyan-400 text-slate-950 border-white'
                        : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-cyan-400/60'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <pre className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] text-cyan-200 overflow-x-auto max-h-40 leading-relaxed">
                {generatedRobloxLuaCode}
              </pre>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[10px] text-amber-300">
                  👉 En Roblox Studio: Clic derecho en <strong>Workspace</strong> → <strong>Insert Object</strong> → <strong>Script</strong> → Pega este código.
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyRobloxLua}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[11px] flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    {copiedLuaSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>¡Código .LUA Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Código .LUA</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadRobloxLua}
                    className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[11px] flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar .LUA</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PANEL DESPLEGABLE DEL MOTOR LÓGICO DEL ECOSISTEMA */}
        {isExpanded && (
          <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-3 pb-2">
            {/* COLUMNA 1 (4 COLS): CATÁLOGO DE CÉLULAS MADRES Y DIVISIÓN EN CÉLULAS SECUNDARIAS */}
            <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border border-teal-500/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-teal-300 uppercase flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>1. Células Madres de Orden Mayor</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-950 border border-teal-500/40 text-teal-300">
                  Mitosis O(1)
                </span>
              </div>

              <p className="text-[10px] text-slate-300 leading-relaxed">
                La <strong>Célula Madre</strong> guarda solo la ley matemática pura. Al dividirla, proyecta una{' '}
                <strong className="text-amber-300">Célula Secundaria</strong> que se adhiere a cualquier objeto del ecosistema sin usar memoria dentro del byte:
              </p>

              <div className="space-y-1.5">
                <label className="text-[10px] text-slate-400 block">
                  Seleccionar Célula Madre (Molde Maestro):
                </label>
                <select
                  value={selectedMotherId}
                  onChange={(e) => {
                    const mId = e.target.value as MotherCellVerbId;
                    setSelectedMotherId(mId);
                    const found = HIGHER_ORDER_MOTHER_CELLS.find(
                      (m) => m.id === mId
                    );
                    if (found) setNativeWordInput(found.verbWord);
                  }}
                  className="w-full px-2 py-1.5 rounded bg-slate-950 border border-teal-500/50 text-teal-200 font-bold text-[11px]"
                >
                  {HIGHER_ORDER_MOTHER_CELLS.map((mc) => (
                    <option key={mc.id} value={mc.id}>
                      {mc.title} [{mc.moleculeSignature}]
                    </option>
                  ))}
                </select>

                <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] space-y-1">
                  <div className="text-amber-300 font-bold">
                    Ley Madre: {selectedMother.lawFormula}
                  </div>
                  <div className="text-slate-400">{selectedMother.description}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div>
                  <label className="text-slate-400 block mb-0.5">
                    Hoja Destino del Ecosistema:
                  </label>
                  <select
                    value={targetSheet}
                    onChange={(e) =>
                      setTargetSheet(e.target.value as EcosystemTargetSheet)
                    }
                    className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-200"
                  >
                    <option value="stage">07. Mesa de Trabajo</option>
                    <option value="photo3d">02. Estudio Holográfico 3D</option>
                    <option value="pepe">04. Fisiología Cardiorrespiratoria 3D</option>
                    <option value="sandbox3d">03. Sandbox 3D</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-0.5">
                    Canal Vacío (Bits 6..8):
                  </label>
                  <select
                    value={vacuumChannel}
                    onChange={(e) => setVacuumChannel(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-amber-300 font-bold"
                  >
                    {Array.from({ length: 8 }, (_, idx) => (
                      <option key={idx} value={idx}>
                        Canal #{idx} ({idx.toString(2).padStart(3, '0')}₂)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-0.5">
                  Objeto / Capa Receptor de la Célula Secundaria:
                </label>
                <select
                  value={targetObjectChoice}
                  onChange={(e) => setTargetObjectChoice(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-200 text-[11px]"
                >
                  <option value="layer_utero_unified_1|00. EL BEBÉ (TO BE) PALPITAR · Holograma 3D Único">
                    🤱 00. EL BEBÉ (TO BE) PALPITAR · Holograma 3D Único (Sin Recortes)
                  </option>
                  <option value="actor_utero_central|01. Útero Holográfico Materno-Fetal (Mesa)">
                    🤱 01. Útero Holográfico Materno-Fetal (Mesa de Trabajo)
                  </option>
                  <option value="actor_medusa_1|02. Medusa Bioluminiscente (Mesa)">
                    🪼 02. Medusa Bioluminiscente (Mesa de Trabajo)
                  </option>
                  <option value="actor_arbol_3|03. Árbol Fractal Oeste (Mesa)">
                    🌳 03. Árbol Fractal Oeste (Mesa de Trabajo)
                  </option>
                  <option value="actor_arbol_4|04. Árbol Fractal Este (Mesa)">
                    🌲 04. Árbol Fractal Este (Mesa de Trabajo)
                  </option>
                  <option value="pepe_cardio_system|05. Sistema Cardiorrespiratorio 3D (Hoja 04)">
                    🫀 05. Sistema Cardiorrespiratorio 3D (Tórax + Corazón + Pulmones)
                  </option>
                </select>
              </div>

              <button
                onClick={handleSpawnAndAttachSecondaryCell}
                className="w-full py-2 px-3 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1.5 shadow cursor-pointer transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  Dividir Célula Madre → Adherir Célula Secundaria (Cerrar 9° Bit)
                </span>
              </button>
            </div>

            {/* COLUMNA 2 (4 COLS): BYTE CINÉTICO 3D (4:1:3 + 9° BIT) Y MEMORIA LINGÜÍSTICA 6 + 3 = 9 BITS */}
            <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border border-amber-500/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-300 uppercase flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>2. Recuerdo en Presente (6+3=9) & Byte (8+1=9)</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950 border border-amber-500/40 text-amber-300">
                  6 + 3 = 9
                </span>
              </div>

              {/* TARJETA DEL PRIMER PENSAMIENTO / RECUERDO VIVO DEL BOT EN PRESENTE */}
              <div className="p-2.5 rounded-lg bg-gradient-to-r from-rose-950/70 via-slate-950 to-teal-950/70 border border-rose-400/60 space-y-1.5 text-[10px]">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-black text-rose-200 text-[11px]">
                    🧠 &quot;{botPresentMemory9.presentThoughtSentence}&quot;
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-amber-200 font-bold text-[9px]">
                    Presente Continuo (t=0)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[9px] text-slate-400 block">
                      Sujeto Español (Género + Porqué):
                    </label>
                    <input
                      type="text"
                      value={botSubjectInput}
                      onChange={(e) => setBotSubjectInput(e.target.value)}
                      className="w-full px-1.5 py-0.5 rounded bg-slate-950 border border-rose-400/40 text-rose-200 font-bold text-[10px]"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 block">
                      Pivote Inglés TO BE (Ser/Estar/Ubicación):
                    </label>
                    <select
                      value={botEntityKind}
                      onChange={(e) =>
                        setBotEntityKind(
                          e.target.value as
                            | 'PERSON (HE/SHE · SER VIVO)'
                            | 'THING (IT · OBJETO/COSA)'
                        )
                      }
                      className="w-full px-1.5 py-0.5 rounded bg-slate-950 border border-cyan-400/40 text-cyan-200 font-bold text-[10px]"
                    >
                      <option value="PERSON (HE/SHE · SER VIVO)">
                        PERSON (He/She · Ser Vivo)
                      </option>
                      <option value="THING (IT · OBJETO/COSA)">
                        THING (IT · Cosa / Objeto)
                      </option>
                    </select>
                  </div>
                </div>

                {/* Desglose 6 Bits Mensaje Efectivo + 3 Bits Gramática Bilingüe = 9 Bits */}
                <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-800/90 text-[9px]">
                  <div className="p-1.5 rounded bg-slate-950/90 border border-teal-500/30 space-y-0.5">
                    <div className="text-teal-300 font-bold">
                      6 Bits · Mensaje Efectivo + Contexto:
                    </div>
                    <div className="text-slate-300 truncate" title={botPresentMemory9.bit1_Emisor}>
                      1. <strong>Emisor:</strong> Célula Madre [{nativeWordInput}]
                    </div>
                    <div className="text-slate-300 truncate" title={botPresentMemory9.bit2_Receptor}>
                      2. <strong>Receptor:</strong> {botSubjectInput} (Sin recortes)
                    </div>
                    <div className="text-slate-300 truncate">
                      3. <strong>Código:</strong> {moleculeTranslation.synthesizedByte9.binary4_1_3_String}
                    </div>
                    <div className="text-slate-300 truncate">
                      4. <strong>Mensaje:</strong> {botPresentMemory9.presentThoughtSentence}
                    </div>
                    <div className="text-slate-300 truncate">
                      5. <strong>Canal:</strong> Vacío #{vacuumChannel} (O(1))
                    </div>
                    <div className="text-amber-300 truncate" title={botPresentMemory9.bit6_Contexto}>
                      6. <strong>Contexto:</strong> Cuna Amniótica 04. Holograma
                    </div>
                  </div>

                  <div className="p-1.5 rounded bg-slate-950/90 border border-amber-500/30 space-y-0.5">
                    <div className="text-amber-300 font-bold">
                      3 Bits · Cierre Bilingüe (9 - 6 = 3):
                    </div>
                    <div className="text-rose-200">
                      7. <strong>Español:</strong> Género ({botPresentMemory9.bit7_SpanishGrammar.gender}) + El Porqué causal.
                    </div>
                    <div className="text-cyan-200">
                      8. <strong>Inglés TO BE:</strong> Soy / Estar / Parecer / Ubicación + {botEntityKind.startsWith('PERSON') ? 'Persona' : '"IT" (Cosa)'}.
                    </div>
                    <div className="text-emerald-300 font-bold">
                      9. <strong>9° Bit Cierre:</strong> {botPresentMemory9.bit9_OrderClosureVerb.molecule8Plus1}
                    </div>
                  </div>
                </div>
              </div>

              {/* Visualizador gráfico del Rotor 4 : 1 : 3 + 9° Cierre */}
              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                <div className="p-2 rounded-lg bg-slate-950 border border-cyan-500/40">
                  <div className="text-cyan-300 font-bold">4 Bits Materia</div>
                  <div className="text-sm font-black text-white">
                    {moleculeTranslation.synthesizedByte9.bits1to4_PeonMatter
                      .toString(2)
                      .padStart(4, '0')}
                  </div>
                  <div className="text-[9px] text-slate-400">
                    Peón ({moleculeTranslation.synthesizedByte9.bits1to4_PeonMatter}/15)
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-slate-950 border border-fuchsia-500/40">
                  <div className="text-fuchsia-300 font-bold">1 Bit Eje</div>
                  <div className="text-sm font-black text-white">
                    {moleculeTranslation.synthesizedByte9.bit5_TriuneAxisContext}
                  </div>
                  <div className="text-[9px] text-slate-400">Pivote Central</div>
                </div>

                <div className="p-2 rounded-lg bg-slate-950 border border-emerald-500/40">
                  <div className="text-emerald-300 font-bold">3 Bits Vacío</div>
                  <div className="text-sm font-black text-white">
                    {moleculeTranslation.synthesizedByte9.bits6to8_FreeTriadVacuum
                      .toString(2)
                      .padStart(3, '0')}
                  </div>
                  <div className="text-[9px] text-slate-400">
                    Canal #{moleculeTranslation.synthesizedByte9.bits6to8_FreeTriadVacuum}
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-amber-500/20 border-2 border-amber-400">
                  <div className="text-amber-300 font-bold">9° Bit Orden</div>
                  <div className="text-sm font-black text-amber-300">
                    {moleculeTranslation.synthesizedByte9.bit9_OrderClosure}
                  </div>
                  <div className="text-[9px] text-amber-200">Cierra Molécula</div>
                </div>
              </div>

              {/* Traductor de Palabra Nativa -> Paredes Consonantes (Base 8) y Vocales Duales */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] text-slate-300 font-bold">
                    Verbo de Acción (8 Letras + 9° Cierre):
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setNativeWordInput('PALPITAR');
                        setSelectedMotherId('MC_PALPITAR');
                      }}
                      className={`px-2 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                        nativeWordInput === 'PALPITAR'
                          ? 'bg-rose-500 text-slate-950 border-white'
                          : 'bg-slate-950 border-rose-500/40 text-rose-300'
                      }`}
                    >
                      PALPITAR (8+1)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNativeWordInput('GRAVEDAD');
                        setSelectedMotherId('MC_GRAVEDAD');
                      }}
                      className={`px-2 py-0.5 rounded border text-[9px] font-bold cursor-pointer ${
                        nativeWordInput === 'GRAVEDAD'
                          ? 'bg-purple-500 text-slate-950 border-white'
                          : 'bg-slate-950 border-purple-500/40 text-purple-300'
                      }`}
                    >
                      GRAVEDAD (64=8×8 | 574=14×41)
                    </button>
                    <input
                      type="text"
                      value={nativeWordInput}
                      onChange={(e) => setNativeWordInput(e.target.value)}
                      placeholder="PALPITAR, GRAVEDAD..."
                      className="px-2 py-1 rounded bg-slate-950 border border-amber-400/50 text-amber-200 font-bold text-[11px] w-28"
                    />
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 text-[10px]">
                  <div className="flex items-center justify-between">
                    <span className="text-teal-300 font-bold">
                      Molécula: {moleculeTranslation.normalizedMolecule} ({moleculeTranslation.cells.length} letras)
                    </span>
                    <span className="text-amber-300">
                      Paredes (Base 8): {moleculeTranslation.consonantWallCount} · Vocales Duales:{' '}
                      {moleculeTranslation.vowelConnectorCount}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {moleculeTranslation.cells.map((cell, idx) => (
                      <span
                        key={idx}
                        className={`px-1.5 py-0.5 rounded border text-[9px] ${
                          cell.kind === 'vowel_dual_connector'
                            ? 'bg-fuchsia-950/80 border-fuchsia-500/50 text-fuchsia-200'
                            : 'bg-cyan-950/80 border-cyan-500/50 text-cyan-200'
                        }`}
                        title={
                          cell.kind === 'vowel_dual_connector'
                            ? `Vocal Dual: ${cell.vowelDualBinary}`
                            : `Pared Consonante Base 8: ${cell.octalWallCode}₈ (${cell.binarySignature}₂)`
                        }
                      >
                        <strong>{cell.char}</strong>:{' '}
                        {cell.kind === 'vowel_dual_connector'
                          ? `V${cell.vowelIndex1to5}/P${cell.alphabetPos1to27}`
                          : `${cell.octalWallCode}₈`}
                      </span>
                    ))}
                  </div>

                  <div className="text-[9px] text-slate-400">
                    • <strong>Dinámica de Fluido:</strong> {moleculeTranslation.fluidDescription}
                  </div>
                </div>
              </div>

              {/* Filtro de Tensión Estructural T_s y Campo 15 de la Reina (+2 Soportes) */}
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 space-y-1 text-[10px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-bold">
                    Filtro de Tensión T_s (Umbral 0.63):
                  </span>
                  <span
                    className={`font-bold ${
                      liveTensionEval.campo15QueenActivated
                        ? 'text-rose-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    T_s = {liveTensionEval.tensionValueNorm} ·{' '}
                    {liveTensionEval.campo15QueenActivated
                      ? '⚡ CAMPO 15 (+2 Soportes = 3/s)'
                      : '🌿 Baja Tensión (1 pose/s · 98.33% Ahorro)'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.95}
                  step={0.02}
                  value={tensionSlider}
                  onChange={(e) => setTensionSlider(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>

            {/* COLUMNA 3 (4 COLS): CÉLULAS SECUNDARIAS ADHERIDAS EN VIVO EN EL ECOSISTEMA */}
            <div className="lg:col-span-4 p-3 rounded-xl bg-slate-900/95 border border-fuchsia-500/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-fuchsia-300 uppercase flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>
                    3. Células Secundarias Adheridas ({secondaryCells.length})
                  </span>
                </span>
                <span className="text-[10px] text-emerald-300">
                  Caché Bypass O(1) Activo
                </span>
              </div>

              <p className="text-[10px] text-slate-300 leading-relaxed">
                Cada objeto tiene su propia <strong>Célula Secundaria</strong> copiada de la Madre. Pulsa el{' '}
                <strong className="text-amber-300">9° Bit de Orden</strong> para cerrar o pausar la molécula en tiempo real:
              </p>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {secondaryCells.map((sec) => {
                  const isClosed = sec.kineticByte9.bit9_OrderClosure === 1;
                  return (
                    <div
                      key={sec.id}
                      className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                        isClosed
                          ? 'bg-slate-950 border-teal-500/50 text-white'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-bold text-[10px] text-teal-300 truncate">
                          [{sec.motherMolecule}] → {sec.targetObjectLabel}
                        </div>
                        <div className="text-[9px] text-slate-400 flex items-center gap-2">
                          <span>
                            Byte: <strong>{sec.kineticByte9.binary9ClosureString}</strong>
                          </span>
                          <span>
                            · Soportes: {sec.tensionFilter.structuralSupportPointsPerSec}/s
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            const updated = toggleSecondaryCellBit9Order(sec.id);
                            setSecondaryCells(updated);
                          }}
                          className={`px-2 py-1 rounded font-black text-[10px] flex items-center gap-1 cursor-pointer transition ${
                            isClosed
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                          title="Conmutar el 9° Bit de Orden que cierra o pausa esta Molécula"
                        >
                          {isClosed ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>9° Bit: 1</span>
                            </>
                          ) : (
                            <>
                              <PauseCircle className="w-3 h-3" />
                              <span>9° Bit: 0</span>
                            </>
                          )}
                        </button>

                        {activeTab !== sec.targetSheet &&
                          (sec.targetSheet === 'stage' ||
                            sec.targetSheet === 'photo3d' ||
                            sec.targetSheet === 'pepe' ||
                            sec.targetSheet === 'sandbox3d') && (
                            <button
                              onClick={() => onNavigateTab(sec.targetSheet as NavTab)}
                              className="p-1 rounded bg-slate-800 hover:bg-teal-900 text-teal-300 cursor-pointer"
                              title={`Ir a la hoja ${sec.targetSheet}`}
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
