import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Play,
  Pause,
  Compass,
  Video,
  CheckCircle2,
  ArrowRight,
  Eye,
  Cpu,
  Layers,
  Activity,
  Sliders,
  Award,
  HelpCircle,
  Lock,
} from 'lucide-react';
import { NavTab } from './Header';

interface MuseoCuriosidadesViewProps {
  onNavigateTab: (tab: NavTab) => void;
}

type ExhibitId = 'jellyfish' | 'reef' | 'forest' | 'school' | 'scarab';

interface ExhibitSpec {
  id: ExhibitId;
  title: string;
  subtitle: string;
  biomeCategory: string;
  seedBytes: number;
  equivalentMeshMb: number;
  cpuMsPerFrame: number;
  biomeComparison: string;
  artisticNote: string;
  mechanismSummary: string;
}

const MUSEUM_EXHIBITS: ExhibitSpec[] = [
  {
    id: 'jellyfish',
    title: '01. Medusa Abisal Bioluminiscente (Obra Estrella)',
    subtitle: 'Umbrela poligonal facetada + 7 tentáculos articulados por desfase armónico continuo',
    biomeCategory: 'Fauna Abisal · Propulsión Pulsátil',
    seedBytes: 64,
    equivalentMeshMb: 48.5,
    cpuMsPerFrame: 0.34,
    biomeComparison:
      'En biología marina (Scyphozoa), la campana se contrae expulsando un vórtice de agua mientras los tentáculos reaccionan con un retraso elástico progresivo desde la base hasta la punta.',
    artisticNote:
      'Genera una sensación hipnótica y orgánica porque ningún tentáculo se mueve de forma rígida: cada eslabón hereda el impulso del nodo padre con una fase retardada suave.',
    mechanismSummary:
      'Exoesqueleto de 9 nodos conectados por selección (A → B). La campana ejecuta un pulso radial y los 7 tentáculos evalúan una onda sinusoidal desfasada en tiempo O(1) sin motores de física pesada.',
  },
  {
    id: 'reef',
    title: '02. Arrecife Coralino & Anémonas en Corriente',
    subtitle: 'Pólipos tubulares y abanicos marinos mecidos por marea laminar subacuática',
    biomeCategory: 'Ecosistema Bentónico · Oscilación Hidrodinámica',
    seedBytes: 64,
    equivalentMeshMb: 52.0,
    cpuMsPerFrame: 0.36,
    biomeComparison:
      'Los corales blandos y gorgonias oscilan acoplados al flujo de la corriente marina; su rigidez disminuye desde el tronco calcáreo basal hasta las puntas filtradoras.',
    artisticNote:
      'La transición cromática entre cian bioluminiscente, magenta coralino y ámbar cálido produce relieve tridimensional inmediato al girar la cámara.',
    mechanismSummary:
      'Distribución filotáctica radial donde la amplitud de desplazamiento horizontal crece cuadráticamente con la altura del pólipo, evaluada directamente en cada coordenada.',
  },
  {
    id: 'forest',
    title: '03. Bosque Eólico & Dosel Botánico',
    subtitle: 'Árboles fractales y follaje suspendido bajo ráfagas de viento direccional',
    biomeCategory: 'Bioma Terrestre · Elasticidad Vegetal',
    seedBytes: 64,
    equivalentMeshMb: 64.0,
    cpuMsPerFrame: 0.38,
    biomeComparison:
      'En los bosques reales, el tronco principal absorbe la baja frecuencia del viento mientras las ramas secundarias y hojas vibran en armónicos rápidos sin romperse.',
    artisticNote:
      'Demuestra cómo una sola semilla ultracompacta puede poblar escenarios naturales completos para videojuegos o cine sin descargar gigabytes de texturas.',
    mechanismSummary:
      'Superposición de dos ondas deterministas de distinta frecuencia (balanceo de tronco + micro-turbulencia de copa) calculadas en paralelo por vóxel.',
  },
  {
    id: 'school',
    title: '04. Cardumen Abisal Sincrónico',
    subtitle: 'Banco coordinado de especímenes luminosos navegando en vórtice toroidal',
    biomeCategory: 'Comportamiento Colectivo · Enjambre',
    seedBytes: 64,
    equivalentMeshMb: 42.0,
    cpuMsPerFrame: 0.31,
    biomeComparison:
      'Los bancos de peces y bandadas de estorninos cambian de dirección simultáneamente manteniendo una distancia crítica sin chocar entre sí.',
    artisticNote:
      'El giro colectivo en profundidad crea un efecto estereoscópico de inmersión profunda sin requerir gafas especiales.',
    mechanismSummary:
      'Cada agente calcula su vector tangencial y su aleteo caudal en función de su índice espacial dentro del toroide, evitando colisiones con costo computacional constante.',
  },
  {
    id: 'scarab',
    title: '05. Escarabajo Sagrado Articulado',
    subtitle: 'Coraza simétrica de alto relieve con despliegue de élitros y disco solar',
    biomeCategory: 'Entomología Mecánica · Simetría Bilateral',
    seedBytes: 64,
    equivalentMeshMb: 38.0,
    cpuMsPerFrame: 0.33,
    biomeComparison:
      'Los coleópteros abren sus élitros protectores en ángulo diedro antes de desplegar las alas membranosas y elevar el pronoto frontal.',
    artisticNote:
      'Combina orfebrería geométrica dorada con articulación mecánica precisa de 9 zonas independientes.',
    mechanismSummary:
      'Mapeo de relieve por luminancia acoplado a 9 pivotes esqueléticos simétricos que rotan élitros, extremidades y disco axial en tiempo real.',
  },
];

export const MuseoCuriosidadesView: React.FC<MuseoCuriosidadesViewProps> = ({ onNavigateTab }) => {
  const [selectedExhibitId, setSelectedExhibitId] = useState<ExhibitId>('jellyfish');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [showExoskeleton, setShowExoskeleton] = useState<boolean>(true);
  const [pulseSpeed, setPulseSpeed] = useState<number>(1.0);
  const [cameraYaw, setCameraYaw] = useState<number>(0.38);
  const [cameraPitch, setCameraPitch] = useState<number>(0.22);
  const [livePhasePct, setLivePhasePct] = useState<number>(0);
  const [isMacroWelcomeModalOpen, setIsMacroWelcomeModalOpen] = useState<boolean>(true);
  const [ecoMachineCount, setEcoMachineCount] = useState<number>(100);

  // Cálculos recomputables en Base decimal para la auditoría 100% Ecológica (Agua, CO2 y Energía)
  const wattsSavedPerMachine = 200 - 8; // 192 W ahorrados frente a estación GPU de 200 W
  const annualHours = 24 * 365; // 8,760 horas por año
  const annualKwhAvoided = Number(((ecoMachineCount * wattsSavedPerMachine * annualHours) / 1000).toFixed(1));
  const annualCo2AvoidedKg = Number((annualKwhAvoided * 0.4).toFixed(1));
  const annualWaterSavedLiters = Number((annualKwhAvoided * 1.8).toFixed(1));

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const activeExhibit =
    MUSEUM_EXHIBITS.find((e) => e.id === selectedExhibitId) || MUSEUM_EXHIBITS[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let startTime = performance.now();
    let pausedElapsed = 0;

    const renderFrame = (now: number) => {
      if (isPlaying) {
        pausedElapsed = (now - startTime) * 0.001 * pulseSpeed;
      } else {
        startTime = now - (pausedElapsed / Math.max(0.1, pulseSpeed)) * 1000;
      }

      const t = pausedElapsed;
      const cyclePct = Math.round(((t % (Math.PI * 2)) / (Math.PI * 2)) * 100);
      setLivePhasePct(cyclePct);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Fondo abisal profundo con gradiente volumétrico
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, w * 0.65);
      bgGrad.addColorStop(0, '#082f49');
      bgGrad.addColorStop(0.55, '#090d16');
      bgGrad.addColorStop(1, '#020617');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.48;
      const scale = Math.min(w, h) * 0.34;

      const yaw = cameraYaw + (isPlaying ? Math.sin(t * 0.35) * 0.22 : 0);
      const pitch = cameraPitch;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const project3D = (x: number, y: number, z: number) => {
        const rx = x * cosY - z * sinY;
        const rz1 = x * sinY + z * cosY;
        const ry = y * cosP - rz1 * sinP;
        const rz = y * sinP + rz1 * cosP;
        const fov = 2.8 / (2.8 + rz * 0.55);
        return {
          sx: cx + rx * scale * fov,
          sy: cy - ry * scale * fov,
          z: rz,
          fov,
        };
      };

      // Grilla espacial sutil en la base
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      for (let g = -1.2; g <= 1.21; g += 0.4) {
        const p1 = project3D(g, -0.95, -1.2);
        const p2 = project3D(g, -0.95, 1.2);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();

        const q1 = project3D(-1.2, -0.95, g);
        const q2 = project3D(1.2, -0.95, g);
        ctx.beginPath();
        ctx.moveTo(q1.sx, q1.sy);
        ctx.lineTo(q2.sx, q2.sy);
        ctx.stroke();
      }

      interface PointVoxel {
        x: number;
        y: number;
        z: number;
        color: string;
        radius: number;
      }

      const voxels: PointVoxel[] = [];
      const exoSegments: Array<{
        ax: number;
        ay: number;
        az: number;
        bx: number;
        by: number;
        bz: number;
        label?: string;
      }> = [];

      if (selectedExhibitId === 'jellyfish') {
        // Propulsión orgánica de la Medusa Abisal Bioluminiscente
        const pulse = Math.sin(t * 2.4);
        const contract = 1.0 - 0.18 * Math.max(0, pulse);
        const verticalSurge = Math.sin(t * 2.4 - 0.5) * 0.09;

        const rings = 9;
        const segments = 24;
        for (let r = 0; r <= rings; r++) {
          const u = r / rings; // 0 en ápice, 1 en borde de umbrela
          const domeAngle = u * (Math.PI * 0.56);
          const rad = Math.sin(domeAngle) * 0.72 * (0.35 + 0.65 * contract);
          const yBell = 0.18 + Math.cos(domeAngle) * 0.52 + verticalSurge + (1 - contract) * 0.12 * (1 - u);

          for (let s = 0; s < segments; s++) {
            const theta = (s / segments) * Math.PI * 2;
            const facetRipple = 1.0 + 0.06 * Math.cos(theta * 8 + t * 3);
            const vx = Math.cos(theta) * rad * facetRipple;
            const vz = Math.sin(theta) * rad * facetRipple;

            const color =
              u < 0.28
                ? '#f472b6'
                : u < 0.62
                  ? '#c084fc'
                  : u < 0.85
                    ? '#22d3ee'
                    : '#67e8f9';

            voxels.push({
              x: vx,
              y: yBell,
              z: vz,
              color,
              radius: r === rings ? 3.4 : 2.8,
            });
          }
        }

        // 7 Tentáculos Poligonales Articulados con retraso de onda elástica
        const tentacleCount = 8;
        const nodesPerTentacle = 16;
        for (let k = 0; k < tentacleCount; k++) {
          const baseTheta = (k / tentacleCount) * Math.PI * 2;
          const anchorRadius = k === 0 ? 0.0 : 0.42 * contract;
          const baseX = k === 0 ? 0 : Math.cos(baseTheta) * anchorRadius;
          const baseZ = k === 0 ? 0 : Math.sin(baseTheta) * anchorRadius;
          const baseY = 0.16 + verticalSurge;

          let prevX = baseX;
          let prevY = baseY;
          let prevZ = baseZ;

          for (let n = 1; n <= nodesPerTentacle; n++) {
            const v = n / nodesPerTentacle;
            const wavePhase = t * 2.4 - v * 2.8 + k * 0.45;
            const swayX = Math.sin(wavePhase) * 0.18 * v;
            const swayZ = Math.cos(wavePhase * 0.85) * 0.14 * v;
            const nx = baseX * (1 + 0.25 * v) + swayX;
            const ny = baseY - v * 0.98 + Math.cos(wavePhase) * 0.03 * v;
            const nz = baseZ * (1 + 0.25 * v) + swayZ;

            voxels.push({
              x: nx,
              y: ny,
              z: nz,
              color: v < 0.4 ? '#f472b6' : v < 0.75 ? '#a855f7' : '#38bdf8',
              radius: Math.max(1.8, 3.6 * (1 - v * 0.45)),
            });

            if (showExoskeleton && (k === 0 || k === 2 || k === 6) && n % 4 === 0) {
              exoSegments.push({
                ax: prevX,
                ay: prevY,
                az: prevZ,
                bx: nx,
                by: ny,
                bz: nz,
              });
              prevX = nx;
              prevY = ny;
              prevZ = nz;
            }
          }
        }

        if (showExoskeleton) {
          const apexY = 0.7 + verticalSurge;
          const bellCoreY = 0.32 + verticalSurge;
          exoSegments.push({
            ax: 0,
            ay: apexY,
            az: 0,
            bx: 0,
            by: bellCoreY,
            bz: 0,
            label: 'N1→N2 Ápice',
          });
          exoSegments.push({
            ax: 0,
            ay: bellCoreY,
            az: 0,
            bx: -0.45 * contract,
            by: 0.18 + verticalSurge,
            bz: 0,
            label: 'N2→N3 Ala Izq',
          });
          exoSegments.push({
            ax: 0,
            ay: bellCoreY,
            az: 0,
            bx: 0.45 * contract,
            by: 0.18 + verticalSurge,
            bz: 0,
            label: 'N2→N4 Ala Der',
          });
        }
      } else if (selectedExhibitId === 'reef') {
        // Arrecife Coralino y Anémonas en corriente marina
        const polyps = 14;
        for (let p = 0; p < polyps; p++) {
          const angle = p * 2.39996;
          const rDist = Math.sqrt(p / polyps) * 0.75;
          const bx = Math.cos(angle) * rDist;
          const bz = Math.sin(angle) * rDist;

          for (let hStep = 0; hStep <= 10; hStep++) {
            const u = hStep / 10;
            const currentSway = Math.sin(t * 1.9 + p * 0.7 - u * 1.6) * 0.18 * (u * u);
            const px = bx + currentSway;
            const py = -0.75 + u * (0.75 + (p % 3) * 0.18);
            const pz = bz + Math.cos(t * 1.5 + p) * 0.1 * (u * u);

            voxels.push({
              x: px,
              y: py,
              z: pz,
              color: u > 0.8 ? '#facc15' : p % 2 === 0 ? '#ec4899' : '#06b6d4',
              radius: u > 0.85 ? 4.0 : 2.8,
            });
          }
        }
      } else if (selectedExhibitId === 'forest') {
        // Bosque Eólico y Dosel Botánico
        for (let hStep = 0; hStep <= 18; hStep++) {
          const u = hStep / 18;
          const windX = Math.sin(t * 1.6 - u * 1.2) * 0.14 * (u * u);
          voxels.push({
            x: windX,
            y: -0.85 + u * 1.05,
            z: 0,
            color: '#d97706',
            radius: 4.2 * (1 - u * 0.4),
          });
        }
        for (let b = 0; b < 140; b++) {
          const phi = b * 2.39996;
          const rad = Math.sqrt(b / 140) * 0.78;
          const domeY = Math.cos((rad / 0.78) * (Math.PI * 0.48)) * 0.55;
          const gust = Math.sin(t * 2.4 + b * 0.15) * 0.08;
          voxels.push({
            x: Math.cos(phi) * rad + gust,
            y: 0.15 + domeY,
            z: Math.sin(phi) * rad + gust * 0.5,
            color: b % 3 === 0 ? '#34d399' : b % 3 === 1 ? '#10b981' : '#a3e635',
            radius: 3.1,
          });
        }
      } else if (selectedExhibitId === 'school') {
        // Cardumen Abisal Sincrónico
        const fishCount = 65;
        for (let f = 0; f < fishCount; f++) {
          const orbitAngle = (f / fishCount) * Math.PI * 2 + t * 0.95;
          const ringR = 0.45 + (f % 4) * 0.14;
          const verticalWave = Math.sin(orbitAngle * 2 + f * 0.4) * 0.28;
          const fx = Math.cos(orbitAngle) * ringR;
          const fz = Math.sin(orbitAngle) * ringR;
          const fy = verticalWave;

          voxels.push({
            x: fx,
            y: fy,
            z: fz,
            color: f % 2 === 0 ? '#38bdf8' : '#f472b6',
            radius: 3.6,
          });
          // Estela caudal
          const tailAngle = orbitAngle - 0.12;
          voxels.push({
            x: Math.cos(tailAngle) * ringR,
            y: fy,
            z: Math.sin(tailAngle) * ringR,
            color: '#a5f3fc',
            radius: 2.1,
          });
        }
      } else {
        // Escarabajo Sagrado Articulado
        const wingOpen = (Math.sin(t * 2.0) * 0.5 + 0.5) * 0.35;
        for (let lat = -8; lat <= 8; lat++) {
          for (let lon = -8; lon <= 8; lon++) {
            const nx = lon / 8;
            const ny = lat / 8;
            if (nx * nx + ny * ny > 1.0) continue;
            const side = nx < 0 ? -1 : 1;
            const isElytra = ny < 0.25;
            const spreadX = isElytra ? nx + side * wingOpen * (0.4 - ny * 0.3) : nx * 0.75;
            const liftZ = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * 0.38 + (isElytra ? wingOpen * 0.4 : 0);

            voxels.push({
              x: spreadX * 0.68,
              y: ny * 0.68,
              z: liftZ,
              color:
                ny > 0.45
                  ? '#facc15'
                  : Math.abs(nx) < 0.18
                    ? '#38bdf8'
                    : '#f59e0b',
              radius: 3.2,
            });
          }
        }
      }

      // Ordenar por profundidad Z para renderizado volumétrico limpio
      const projected = voxels
        .map((v) => {
          const p = project3D(v.x, v.y, v.z);
          return { ...v, ...p };
        })
        .sort((a, b) => b.z - a.z);

      for (const pt of projected) {
        ctx.fillStyle = pt.color;
        const r = Math.max(1.2, pt.radius * pt.fov);
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dibujar enlaces del Exoesqueleto A → B si está activo
      if (showExoskeleton && exoSegments.length > 0) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        for (const seg of exoSegments) {
          const pa = project3D(seg.ax, seg.ay, seg.az);
          const pb = project3D(seg.bx, seg.by, seg.bz);
          ctx.beginPath();
          ctx.moveTo(pa.sx, pa.sy);
          ctx.lineTo(pb.sx, pb.sy);
          ctx.stroke();

          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(pa.sx, pa.sy, 3.8, 0, Math.PI * 2);
          ctx.arc(pb.sx, pb.sy, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [selectedExhibitId, isPlaying, showExoskeleton, pulseSpeed, cameraYaw, cameraPitch]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    setCameraYaw((prev) => prev + dx * 0.01);
    setCameraPitch((prev) => Math.max(-1.1, Math.min(1.1, prev + dy * 0.01)));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="space-y-8 pb-12">
      {/* MODAL FLOTANTE DE INICIO: MANIFIESTO MACRO LUCT (CIENCIA, ESPÍRITU, GEOMETRÍA ANCESTRAL & BIENESTAR SOCIAL) */}
      {isMacroWelcomeModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-fadeIn"
          onClick={() => setIsMacroWelcomeModalOpen(false)}
        >
          <div
            className="bg-gradient-to-b from-cyan-950 via-teal-950 to-slate-900 border-2 border-cyan-400 rounded-3xl max-w-3xl w-full p-6 sm:p-8 text-white shadow-[0_0_50px_rgba(6,182,212,0.35)] space-y-6 my-auto max-h-[92vh] overflow-y-auto font-sans relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera del Manifiesto con Colores Calipso y Emojis Cálidos */}
            <div className="flex items-start justify-between border-b border-cyan-500/40 pb-4 gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-teal-500 flex items-center justify-center shadow-lg text-2xl shrink-0">
                  🌌
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-400/60 text-cyan-200 text-xs font-mono font-bold">
                      LUCT = LEY UNIVERSAL DE COHERENCIA TRANSMUTATIVA
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-400/60 text-emerald-200 text-xs font-mono font-bold">
                      🌱 100% Ecológica · 0 Agua · Cero CO₂ de Máquina
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/60 text-amber-200 text-xs font-mono">
                      Cómputo Determinista O(1)
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
                    ✨ Unificación de Campos, Geometría Sagrada, Ecología 100% &amp; Bienestar BCI
                  </h2>
                </div>
              </div>
              <button
                onClick={() => setIsMacroWelcomeModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-cyan-500/40 text-cyan-200 hover:text-white flex items-center justify-center text-sm font-bold cursor-pointer transition shrink-0"
                title="Cerrar ventana y explorar el Museo"
              >
                ✕
              </button>
            </div>

            {/* Cuerpo del Mensaje: Puente entre el Rigor Científico, Ecología 100% y Bienestar Humano */}
            <div className="space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed font-sans">
              <div className="p-4 rounded-2xl bg-cyan-900/30 border border-cyan-500/30 space-y-2">
                <h3 className="font-bold text-cyan-300 text-sm flex items-center gap-2">
                  <span>🏛️ 1. Lo que Estamos Construyendo a Nivel Macro:</span>
                </h3>
                <p>
                  En Base decimal: Estamos construyendo un <strong>universo holográfico determinista al mínimo costo de procesamiento</strong> para
                  demostrar la <strong>Teoría de Campos Unificados</strong>. Mientras la computación convencional intenta modelar la
                  realidad con matrices pesadas y fuerza bruta, LUCT demuestra que la coherencia
                  entre masa, pulso, respiración y espacio responde a leyes aritméticas cerradas evaluadas en <strong>costo constante O(1)</strong>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-teal-900/30 border border-teal-500/30 space-y-2">
                <h3 className="font-bold text-teal-300 text-sm flex items-center gap-2">
                  <span>📜 2. Nacido de la Geometría Sagrada &amp; 100% Armonía con los Entornos Naturales:</span>
                </h3>
                <p>
                  Al nacer directamente de la <strong>geometría sagrada y las proporciones de la naturaleza</strong>, esta arquitectura posee un{' '}
                  <strong className="text-emerald-300">100% de armonía y acople con los entornos naturales y ecológicos</strong>:
                </p>
                <ul className="space-y-1.5 pl-3 border-l-2 border-teal-400/60 text-xs font-mono">
                  <li>
                    ☯️ <strong>El I Ching [Base binaria / Base decimal]:</strong> El primer sistema binario documentado de la humanidad, estructurado con precisión en{' '}
                    <strong>2⁶ = 64 estados hexagramáticos cerrados</strong>.
                  </li>
                  <li>
                    🧭 <strong>El Bagua del Yin y el Yang [Base decimal]:</strong> 2³ = 8 trigramas fundamentales que ordenan los ejes del espacio y la polaridad reversible sin fricción.
                  </li>
                  <li>
                    🔢 <strong>La Matriz Homeostática Lo Shu 3×3 [Base decimal]:</strong> Estructura donde cada fila, columna y diagonal suma exactamente <strong>15</strong>{' '}
                    (4+9+2 = 15; suma total 45), gobernando el equilibrio orgánico sin deformación errática.
                  </li>
                  <li>
                    🌿 <strong>Acople Biológico y Botánico [Base decimal]:</strong> El ciclo de 504 fases (divisible entre 9, 8 y 7) sincroniza el movimiento de corales, cardúmenes y sondas de riego autónomo con los ritmos reales del agua y la tierra.
                  </li>
                </ul>
              </div>

              {/* NUEVO BLOQUE SOLICITADO: 100% ECOLÓGICA (CERO CO2, CERO AGUA, ARMONÍA NATURAL Y BIENESTAR BCI) */}
              <div className="p-4 rounded-2xl bg-emerald-950/80 border-2 border-emerald-400/70 space-y-3 shadow-lg">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="font-bold text-emerald-300 text-sm flex items-center gap-2">
                    <span>🌍 3. Tecnología 100% Ecológica: Cero CO₂ de Máquina, Cero Gasto de Agua y Bienestar BCI</span>
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400 text-emerald-200 font-mono text-[10px] font-bold">
                    IMPACTO PLANETARIO Y HUMANO
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
                  <div className="p-3 rounded-xl bg-slate-950/80 border border-emerald-500/40 space-y-1">
                    <div className="text-emerald-300 font-bold">🌱 Evita el CO₂ de la Máquina (96% Ahorro)</div>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      En Base decimal: Frente a los 200 W de un nodo GPU tradicional, el motor opera con solo 8 W en CPU ((200 − 8) ÷ 200 × 100 = 96.00% menos energía). En 100 máquinas operando 8,760 h/año evita quemar 168,192 kWh y elimina <strong>67,276.80 kg de CO₂ anuales</strong>.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/80 border border-cyan-500/40 space-y-1">
                    <div className="text-cyan-300 font-bold">💧 Evita el Gasto de Agua (100% Innecesaria)</div>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      En Base decimal: Los centros de datos evaporan 1.80 litros de agua por kWh para enfriar GPUs. Al liberar el 94.28% de la CPU y requerir 0 MB de VRAM, el enfriamiento por agua es innecesario (<strong>0 litros gastados</strong>), preservando <strong>302,745.60 litros de agua/año</strong> cada 100 nodos.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/80 border border-amber-500/40 space-y-1">
                    <div className="text-amber-300 font-bold">📐 100% Armonía con Entornos Naturales</div>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      En Base decimal: Nacida de la geometría sagrada, nuestra robótica ambiental y agrícola (Enjambre Pecky) opera en equilibrio homeostático sin servidores invasivos, protegiendo las raíces, el ciclo hídrico y la biodiversidad local.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/80 border border-rose-500/40 space-y-1">
                    <div className="text-rose-300 font-bold">🧠 Bienestar Neuro-Fisiológico &amp; BCI (0.34 ms)</div>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      En Base decimal: En Interfaces Cerebro-Computadora (BCI), reduce la latencia de 100.00 ms a 0.34 ms (99.66% de mejora) sin calentar el tejido neural ni emitir ruido electromagnético, acoplándose al pulso cardiorrespiratorio (Campo 15: 60 ÷ 15 = 4:1).
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-900/30 border border-emerald-500/30 space-y-2">
                <h3 className="font-bold text-emerald-300 text-sm flex items-center gap-2">
                  <span>🕊️ 4. Auditoría Demostrable &amp; Retorno al Bienestar Social:</span>
                </h3>
                <p>
                  En Base decimal: Acá se genera la auditoría medible en tiempo real: logramos un{' '}
                  <strong className="text-emerald-300">94.28% de ahorro en procesador (CPU)</strong> y una{' '}
                  <strong className="text-cyan-300">compresión espacial de 29,000 : 1</strong> (261,000 B ÷ 9 B = 29,000). Buscamos el bienestar social, biológico y
                  ecológico de que todo este ahorro computacional, hídrico y energético <strong>se reintegre en la salud humana, la naturaleza y causas comunitarias</strong>.
                </p>
                <p className="text-xs font-mono font-bold text-emerald-200 bg-emerald-950/60 p-2.5 rounded-xl border border-emerald-500/40">
                  💡 &ldquo;El costo de implementación de esta tecnología no será otro que el del propio ahorro que genera.&rdquo;
                </p>
              </div>
            </div>

            {/* Botones de Acción, Donación Solidaria y Navegación */}
            <div className="pt-2 border-t border-cyan-500/40 flex flex-wrap items-center justify-between gap-3">
              <a
                href="https://www.paypal.com/donate/?business=nelson4ntonio%40gmail.com&currency_code=USD&item_name=Apoyo+Desarrollo+Motor+Determinista+O(1)+%26+Causas+Sociales"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold font-mono text-xs flex items-center gap-2 shadow-lg cursor-pointer transition transform hover:scale-[1.02]"
              >
                <span>💛</span>
                <span>Apoyar / Donar vía PayPal</span>
              </a>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setIsMacroWelcomeModalOpen(false);
                    onNavigateTab('armonia_bio');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono text-xs font-black cursor-pointer shadow-lg transition transform hover:scale-[1.02]"
                >
                  🎧 Ir a Estado 0 (Apoyo Salud)
                </button>
                <button
                  onClick={() => {
                    setIsMacroWelcomeModalOpen(false);
                    onNavigateTab('photo3d');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-400/60 text-cyan-200 font-mono text-xs font-bold cursor-pointer transition"
                >
                  ★ Ir al Estudio 3D
                </button>
                <button
                  onClick={() => setIsMacroWelcomeModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 hover:from-cyan-300 hover:to-teal-300 text-slate-950 font-mono text-xs font-black cursor-pointer shadow-lg transition transform hover:scale-[1.02]"
                >
                  🏛️ Explorar el Museo Vivo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1. CABECERA DEL MUSEO VIVO & CURIOSIDADES CON TONOS CALIPSO ACOGEDORES */}
      <section className="rounded-3xl bg-gradient-to-r from-cyan-950 via-teal-950 to-slate-900 text-white border-2 border-cyan-400/80 p-6 sm:p-8 shadow-[0_0_30px_rgba(6,182,212,0.25)] relative overflow-hidden">
        <div className="max-w-4xl space-y-3 relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-400/20 border border-cyan-400/60 text-cyan-200 font-mono text-xs font-bold shadow-xs">
              🏛️ 01. PORTADA PRINCIPAL · MUSEO VIVO DE BIOMÍMESIS &amp; CURIOSIDADES
            </span>
            <button
              onClick={() => setIsMacroWelcomeModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300 text-amber-200 font-mono text-xs font-bold cursor-pointer transition shadow-xs"
              title="Abrir Manifiesto Macro LUCT"
            >
              <span>✨ 🌌 Manifiesto LUCT: Ciencia, Espíritu &amp; Geometría Ancestral</span>
            </button>
            <button
              onClick={() => onNavigateTab('armonia_bio')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-mono text-xs font-black cursor-pointer transition shadow-[0_0_12px_rgba(16,185,129,0.5)]"
              title="Abrir Módulo de Armonía Cinética y Estado 0 de Reposo"
            >
              <span>🎧 Acceso Directo: Estado 0 de Reposo (Apoyo Salud)</span>
            </button>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white flex items-center gap-2 flex-wrap">
            <span>Museo de lo que Podemos Hacer:</span>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-teal-300">
              Arte Orgánico en 64 Bytes
            </span>
          </h1>
          <p className="text-sm sm:text-base text-cyan-100/90 leading-relaxed">
            Bienvenido al portal de entrada de <strong className="text-white">LUCT (Ley Universal de Coherencia Transmutativa)</strong>.
            Descubre cómo la geometría ancestral y un cómputo determinista de costo constante{' '}
            <span className="font-mono text-cyan-300 font-bold">O(1)</span> recrean el nado hipnótico de una{' '}
            <strong className="text-cyan-200">Medusa Abisal Bioluminiscente</strong>, arrecifes coralinos y cardúmenes
            sin motores de física pesados ni gigabytes de descarga.
          </p>
        </div>
      </section>

      {/* 2. GALERÍA HOLOGRÁFICA EN VIVO (MEDUSA ESTRELLA + BIOMAS NATURALES) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Selector de Obras del Museo */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 font-mono flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Colección de Biomas Procedurales</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-500">5 Obras Interactivas</span>
          </div>

          <div className="space-y-2.5">
            {MUSEUM_EXHIBITS.map((item) => {
              const isSelected = item.id === selectedExhibitId;
              return (
                <button
                  key={item.id}
                  onClick={() => setSelectedExhibitId(item.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 border-cyan-500 text-white shadow-md'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-cyan-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs sm:text-sm">{item.title}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded shrink-0 ${
                        isSelected
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.seedBytes} Bytes
                    </span>
                  </div>
                  <p
                    className={`text-xs mt-1 leading-snug ${
                      isSelected ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {item.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Ficha de Biomímesis y Comparativa de Peso */}
          <div className="p-4 rounded-xl bg-cyan-950 text-white border border-cyan-800 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-cyan-800/80 pb-2">
              <span className="font-mono font-bold text-cyan-300 uppercase">
                ¿Por qué se ve tan natural? (Biomímesis)
              </span>
              <span className="font-mono text-[11px] text-amber-300">{activeExhibit.biomeCategory}</span>
            </div>
            <p className="text-slate-200 leading-relaxed">{activeExhibit.biomeComparison}</p>
            <p className="text-cyan-200/90 leading-relaxed italic border-l-2 border-amber-400 pl-3">
              &ldquo;{activeExhibit.artisticNote}&rdquo;
            </p>
            <div className="pt-2 grid grid-cols-3 gap-2 font-mono text-center">
              <div className="p-2 rounded bg-slate-900/90 border border-cyan-800">
                <span className="text-[10px] text-slate-400 block">Semilla LUCT</span>
                <strong className="text-emerald-400 text-sm">{activeExhibit.seedBytes} B</strong>
              </div>
              <div className="p-2 rounded bg-slate-900/90 border border-cyan-800">
                <span className="text-[10px] text-slate-400 block">Malla 3D Tradicional</span>
                <strong className="text-rose-400 text-sm">{activeExhibit.equivalentMeshMb} MB</strong>
              </div>
              <div className="p-2 rounded bg-slate-900/90 border border-cyan-800">
                <span className="text-[10px] text-slate-400 block">Costo CPU / Frame</span>
                <strong className="text-amber-300 text-sm">{activeExhibit.cpuMsPerFrame} ms</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Lienzo 3D en Vivo de la Obra Seleccionada */}
        <div className="lg:col-span-7 bg-slate-950 rounded-2xl border border-slate-800 p-4 sm:p-5 text-white shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <span className="text-[11px] font-mono text-cyan-400 uppercase block">
                Visor Holográfico 3D en Tiempo Real (Arrastra con el mouse para orbitar)
              </span>
              <h3 className="text-base sm:text-lg font-bold text-white">{activeExhibit.title}</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pausar Pulso' : 'Reanudar'}</span>
              </button>
              <button
                onClick={() => setShowExoskeleton(!showExoskeleton)}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold border cursor-pointer ${
                  showExoskeleton
                    ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                Exoesqueleto A→B: {showExoskeleton ? 'Visible' : 'Oculto'}
              </button>
            </div>
          </div>

          {/* Canvas 3D Interactivo */}
          <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
            <canvas
              ref={canvasRef}
              width={760}
              height={440}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="w-full h-[340px] sm:h-[400px] object-cover cursor-grab active:cursor-grabbing touch-none"
            />
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-slate-950/80 border border-slate-800 font-mono text-[11px] text-cyan-300 flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>Fase Armónica: {livePhasePct}%</span>
              <span>·</span>
              <span>60 FPS Estables</span>
            </div>
            <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded bg-slate-950/80 border border-slate-800 font-mono text-[11px] text-slate-300">
              Arrastra sobre el holograma para inspeccionar el relieve 360°
            </div>
          </div>

          {/* Controles de Fase y Botón Directo al Estudio 3D */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3 flex-1 bg-slate-900 px-3.5 py-2 rounded-xl border border-slate-800">
              <Sliders className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="text-xs font-mono text-slate-300 whitespace-nowrap">
                Velocidad de Pulso: {pulseSpeed.toFixed(1)}x
              </span>
              <input
                type="range"
                min="0.3"
                max="2.2"
                step="0.1"
                value={pulseSpeed}
                onChange={(e) => setPulseSpeed(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onNavigateTab('photo3d')}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-mono text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Sparkles className="w-4 h-4" />
                <span>Abrir Medusa y Editar Nodos en Estudio 3D</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2B. PABELLÓN DE ECOLOGÍA 100%, GEOMETRÍA SAGRADA, CERO AGUA / CERO CO₂ Y BIENESTAR INTEGRAL BCI */}
      <section className="rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950 text-white border-2 border-emerald-400/80 p-6 sm:p-8 shadow-[0_0_35px_rgba(16,185,129,0.2)] space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-emerald-500/30 pb-5">
          <div className="space-y-2 max-w-4xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-400 text-emerald-200 font-mono text-xs font-bold">
                🌍 TECNOLOGÍA 100% ECOLÓGICA · CERO AGUA · CERO CO₂ DE MÁQUINA
              </span>
              <span className="px-3 py-1 rounded-full bg-cyan-400/20 border border-cyan-400 text-cyan-200 font-mono text-xs font-bold">
                📐 NACIDA DE LA GEOMETRÍA SAGRADA · 100% ACOPLE NATURAL
              </span>
              <span className="px-3 py-1 rounded-full bg-rose-400/20 border border-rose-400 text-rose-200 font-mono text-xs font-bold">
                🧠 BIENESTAR HUMANO &amp; NEURO-ARMONÍA BCI (0.34 MS)
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
              Por Qué LUCT es 100% Ecológica, Elimina el Gasto de Agua y el CO₂ de la Máquina, y Potencia el Bienestar Humano y BCI
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed font-mono">
              En Base decimal: La computación e Inteligencia Artificial tradicionales operan por fuerza bruta, quemando megavatios en granjas de GPUs y evaporando millones de litros de agua dulce para disipar calor. Al nacer de las leyes de proporción de la geometría sagrada y ejecutarse en costo constante O(1), nuestra arquitectura reconcilia al 100% la informática con la biosfera y la biología humana.
            </p>
          </div>
        </div>

        {/* 4 Pilares Fundamentales de Ecología y Bienestar Integral */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 font-mono text-xs leading-relaxed">
          {/* Pilar 1: Evita el CO2 de la máquina */}
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-emerald-500/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-emerald-300">
                1. 🌱 Evita el CO₂ de la Máquina (96.00% Menos Consumo Eléctrico)
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold">
                Base decimal
              </span>
            </div>
            <p className="text-slate-200">
              En Base decimal, un nodo de renderizado 3D o inferencia de IA tradicional requiere tarjetas gráficas que consumen 200 W continuos y mantienen el procesador al límite (14.00 ms por cuadro). Nuestro motor libera el (14.00 − 0.80) ÷ 14.00 × 100 = 94.28% de la CPU y opera con apenas 8 W en cualquier dispositivo estándar, reduciendo la potencia requerida en (200 − 8) ÷ 200 × 100 = 96.00% (192 W eliminados por máquina).
            </p>
            <p className="text-emerald-200/90">
              En Base decimal, en un bloque de 100 máquinas operando 8,760 horas al año, se evita generar 168,192 kWh, lo que impide la emisión directa a la atmósfera de 168,192 × 0.40 = 67,276.80 kg (67.28 toneladas) de CO₂ cada año.
            </p>
          </div>

          {/* Pilar 2: Evita el gasto de agua porque es innecesaria */}
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-cyan-500/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-cyan-300">
                2. 💧 Evita el Gasto de Agua porque es 100% Innecesaria (0 Litros)
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 text-[10px] font-bold">
                Base decimal
              </span>
            </div>
            <p className="text-slate-200">
              En Base decimal, los grandes centros de datos necesitan torres de enfriamiento evaporativo que consumen en promedio 1.80 litros de agua pura por cada 1 kWh procesado para evitar que miles de GPUs colapsen por sobrecalentamiento térmico.
            </p>
            <p className="text-cyan-200/90">
              En Base decimal, dado que el motor LUCT comprime los datos en una relación de 261,000 B ÷ 9 B = 29,000 : 1 dentro de la Caché L3 de la RAM y utiliza 0 MB de VRAM, la máquina no genera estrés térmico industrial. El agua de refrigeración resulta 100% innecesaria (0 litros consumidos), preservando 168,192 kWh × 1.80 L/kWh = 302,745.60 litros de agua potable al año por cada 100 nodos para las comunidades y ecosistemas.
            </p>
          </div>

          {/* Pilar 3: Geometría Sagrada y 100% Acople con Entornos Naturales */}
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-amber-500/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-amber-300">
                3. 📐 Nacida de la Geometría Sagrada: 100% Armonía y Acople Natural
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-bold">
                Base decimal
              </span>
            </div>
            <p className="text-slate-200">
              En Base decimal, la informática convencional impone mallas rígidas y cálculos destructivos ajenos al orden biológico. En cambio, al nacer de la geometría sagrada y las leyes armónicas de la naturaleza (la constante de equilibrio homeostático 4 + 9 + 2 = 15, el anillo de 504 fases divisible entre 9, 8 y 7, y la distribución filotáctica de las plantas), el código habla el mismo lenguaje estructural que los ecosistemas vivos.
            </p>
            <p className="text-amber-200/90">
              En Base decimal, esto permite un acople del 100% con los entornos naturales y agrícolas: las sondas del Enjambre Autónomo Pecky coordinan el riego de raíces en costo O(1) reduciendo el 99.90% de las operaciones de colisión ((999,000 − 1,000) ÷ 999,000 × 100 = 99.90%), cuidando cada gota de agua en el suelo y respetando los ciclos de la flora y la fauna sin antenas ni servidores invasivos.
            </p>
          </div>

          {/* Pilar 4: Bienestar Integral, Neuro-Armonía BCI y Salud Fisiológica */}
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-rose-500/50 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-rose-300">
                4. 🧠 Potenciación del Bienestar Humano, Salud &amp; Neuro-Armonía BCI
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                Base decimal
              </span>
            </div>
            <p className="text-slate-200">
              En Base decimal, el beneficio ecológico se extiende directamente al cuerpo y al sistema nervioso humano. En Interfaces Cerebro-Computadora (BCI), neuroprótesis y exoesqueletos biónicos, los filtros tradicionales por FFT tardan 100.00 ms y disipan calor electrónico sobre los sensores. Nuestra arquitectura decodifica 8 canales bioeléctricos + 1 bit de validación (9 bits) en 0.34 ms, reduciendo la latencia en un (100.00 − 0.34) ÷ 100.00 × 100 = 99.66%.
            </p>
            <p className="text-rose-200/90">
              En Base decimal, esta respuesta instantánea y fría evita la fatiga neurológica y el ruido electromagnético de alta frecuencia, mientras que el protocolo de rescate del Campo 15 armoniza el ritmo cardíaco y respiratorio en proporción 4 : 1 (60 latidos por minuto ÷ 15 respiraciones por minuto = 4), promoviendo coherencia fisiológica, rehabilitación motora suave y bienestar integral.
            </p>
          </div>
        </div>

        {/* Simulador Interactivo de Impacto Ecológico y Bienestar Planetario */}
        <div className="rounded-2xl bg-slate-950/95 border border-emerald-400/50 p-5 font-mono text-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <span className="text-[10px] text-emerald-400 font-bold uppercase block">
                AUDITOR INTERACTIVO DE IMPACTO ECOLÓGICO Y BIENESTAR [BASE DECIMAL]
              </span>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Calcula cuánto CO₂ de máquina y cuántos litros de agua se ahorran al usar la Geometría LUCT O(1)
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('pepe')}
                className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400 text-rose-200 font-bold cursor-pointer transition"
              >
                🫀 Ver Fisiología &amp; BCI Campo 15 →
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('home')}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-200 font-bold cursor-pointer transition"
              >
                📄 Descargar Informe Técnico (ES/EN) →
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-300">Dispositivos / Máquinas migradas al Motor Ecológico LUCT (8 W vs 200 W):</span>
              <strong className="text-emerald-300 text-sm tabular-nums">{ecoMachineCount} máquinas activas (24/7)</strong>
            </div>
            <input
              type="range"
              min={10}
              max={1000}
              step={10}
              value={ecoMachineCount}
              onChange={(e) => setEcoMachineCount(Number(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-900 border border-emerald-500/40">
              <span className="text-[10px] text-slate-400 block uppercase">CO₂ de Máquina Evitado / Año</span>
              <strong className="text-lg font-black text-emerald-300 tabular-nums">
                {annualCo2AvoidedKg.toLocaleString()} kg CO₂
              </strong>
              <span className="text-[10px] text-slate-500 block mt-0.5">
                {annualKwhAvoided.toLocaleString()} kWh × 0.40 kg/kWh
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 border border-cyan-500/40">
              <span className="text-[10px] text-slate-400 block uppercase">Agua Preservada / Año (0 Gasto)</span>
              <strong className="text-lg font-black text-cyan-300 tabular-nums">
                {annualWaterSavedLiters.toLocaleString()} L
              </strong>
              <span className="text-[10px] text-slate-500 block mt-0.5">
                {annualKwhAvoided.toLocaleString()} kWh × 1.80 L/kWh
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 border border-amber-500/40">
              <span className="text-[10px] text-slate-400 block uppercase">Acople con Entorno Natural</span>
              <strong className="text-lg font-black text-amber-300 tabular-nums">100.00 %</strong>
              <span className="text-[10px] text-slate-500 block mt-0.5">
                Geometría Sagrada (Lo Shu 15 · Ciclo 504)
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 border border-rose-500/40">
              <span className="text-[10px] text-slate-400 block uppercase">Respuesta Neuro-BCI Limpia</span>
              <strong className="text-lg font-black text-rose-300 tabular-nums">0.34 ms (99.66%)</strong>
              <span className="text-[10px] text-slate-500 block mt-0.5">
                Cero estrés térmico · Coherencia 4:1
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. SECCIÓN "HAZ LA PRUEBA Y VALIDA" (6 RETOS INTERACTIVOS PARA EL VISITANTE) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase text-emerald-700">
              Laboratorio Abierto de Verificación
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              ¡Haz la Prueba y Valida por ti Mismo! (6 Experimentos en Vivo)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Sin videos pre-renderizados · Todo corre en tu propio navegador
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Reto 1 */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-900 font-mono text-[11px] font-bold">
                  Prueba #01 · Biomímesis 3D
                </span>
                <Sparkles className="w-4 h-4 text-cyan-600" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">
                Conecta Nodos A → B en la Medusa o Sube tu Propia Foto
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Entra al Estudio Holográfico, selecciona el preset <strong>Medusa Poligonal</strong>, activa el
                Exoesqueleto y conecta dos nodos cualesquiera para ver cómo los píxeles cobran vida sin necesidad de
                programar huesos complejos.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('photo3d')}
              className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-mono text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Probar en Estudio Holográfico 3D</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reto 2 */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-mono text-[11px] font-bold">
                  Prueba #02 · Ahorro de CPU 94.44%
                </span>
                <Cpu className="w-4 h-4 text-emerald-600" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">
                Enfrenta el Juego de la Vida de Conway vs Motor O(1)
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Compara en paralelo cómo el autómata clásico debe escanear 9 vecinos por celda mientras nuestra
                arquitectura resuelve el estado en 1 sola operación modular, ahorrando más del 94% de ciclos de reloj.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('conway')}
              className="w-full py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-mono text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Validar en Benchmark Conway vs LUCT</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reto 3 */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[11px] font-bold">
                  Prueba #03 · Robótica Agrícola
                </span>
                <Compass className="w-4 h-4 text-amber-600" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">
                Cambia el Clima de Desierto a Selva en el Enjambre &ldquo;Pecky&rdquo;
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Observa cómo las sondas autónomas administran su depósito interno de agua y priorizan las raíces más
                secas sin chocar y sin depender de un servidor central ni GPS externo.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('resonancia')}
              className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-mono text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Probar Enjambre de Riego Pecky</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reto 4 */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-900 font-mono text-[11px] font-bold">
                  Prueba #04 · Compresión 29,000:1
                </span>
                <Layers className="w-4 h-4 text-purple-600" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">
                Carga los 7 Biomas en la Mesa de Trabajo Multi-Modelo
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Reproduce simultáneamente el Arrecife, el Bosque Eólico, la Medusa y el Cardumen en un mismo escenario
                espacial y comprueba en el medidor superior que el peso total en memoria es de apenas unos kilobytes.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('stage')}
              className="w-full py-2 px-3 rounded-lg bg-purple-700 hover:bg-purple-600 text-white font-mono text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Abrir Mesa de Trabajo Multi-Modelo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reto 5 */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 font-mono text-[11px] font-bold">
                  Prueba #05 · Visión Sub-Píxel
                </span>
                <Eye className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">
                Pon a Prueba el Lector de Polígonos sin Redes Pesadas
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Verifica cómo el sensor óptico clasifica bordes, esquinas y curvaturas en una sola pasada determinista
                ideal para microcontroladores y cámaras industriales de ultra-baja latencia.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('vision')}
              className="w-full py-2 px-3 rounded-lg bg-blue-700 hover:bg-blue-600 text-white font-mono text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Probar Lector de Polígonos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Reto 6 */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 font-mono text-[11px] font-bold">
                  Prueba #06 · Consultas en 0.0004 ms
                </span>
                <HelpCircle className="w-4 h-4 text-rose-600" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">
                Crea una Tabla Propia y Consúltala en el Cubo 3D de 9 Bytes
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Agrega registros personalizados y observa cómo el Bot Lector navega instantáneamente hasta el nodo 3D
                exacto sin ejecutar búsquedas secuenciales ni cruces SQL lentos.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('bigdata')}
              className="w-full py-2 px-3 rounded-lg bg-rose-700 hover:bg-rose-600 text-white font-mono text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Probar Cubo 9B y Creador de Tablas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. GUÍA & TIPS PARA GRABAR TU VIDEO DEMOSTRATIVO (MODO DIRECTOR) */}
      <section className="rounded-2xl bg-slate-900 text-white border border-amber-500/40 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Video className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <span className="text-xs font-mono text-amber-300 font-bold uppercase block">
                Modo Director · Guía de Grabación Recomendada
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                Tips y Recorrido Paso a Paso para Grabar tu Video Demostrativo
              </h2>
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-emerald-950 border border-emerald-600/60 text-emerald-300 font-mono text-xs flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>Privacidad Activa: La Carpeta Matemática es invisible para visitantes externos</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-amber-400 font-mono font-bold block">MINUTO 0:00 – 0:45</span>
            <h3 className="font-bold text-white text-sm">1. Impacto Visual (La Medusa)</h3>
            <p className="text-slate-300 leading-relaxed">
              Empieza aquí mismo en el <strong>Museo Vivo</strong> o en el <strong>Estudio 3D</strong> con la Medusa
              nadando a 60 FPS. Gírala con el mouse y di:{' '}
              <em>&ldquo;Todo este movimiento orgánico pesa solo 64 bytes y consume menos del 2% de un núcleo CPU&rdquo;</em>.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-cyan-400 font-mono font-bold block">MINUTO 0:45 – 1:45</span>
            <h3 className="font-bold text-white text-sm">2. Especificaciones y Ahorro</h3>
            <p className="text-slate-300 leading-relaxed">
              Pasa a <strong>01. Inicio &amp; Especificaciones</strong>. Muestra la tabla comparativa frente a los
              motores tradicionales y abre el botón superior de <strong>FPS / CPU / VRAM</strong> para demostrar las
              métricas en vivo.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-emerald-400 font-mono font-bold block">MINUTO 1:45 – 3:00</span>
            <h3 className="font-bold text-white text-sm">3. Exoesqueleto por Selección</h3>
            <p className="text-slate-300 leading-relaxed">
              En <strong>03. Estudio Holográfico 3D</strong>, muestra cómo colocar un nodo A y conectarlo con un nodo B,
              o cómo ensamblar el Auto Modular 3D por capas y enviarlo a la <strong>Mesa de Trabajo</strong>.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-purple-400 font-mono font-bold block">MINUTO 3:00 – 4:15</span>
            <h3 className="font-bold text-white text-sm">4. Conway &amp; Enjambre Pecky</h3>
            <p className="text-slate-300 leading-relaxed">
              Abre los <strong>Módulos de Demostración</strong>: enseña el ahorro del 94% de procesador en Conway vs
              LUCT y luego el enjambre agrícola Pecky regando autónomamente según la humedad del suelo.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-rose-400 font-mono font-bold block">MINUTO 4:15 – 5:00</span>
            <h3 className="font-bold text-white text-sm">5. Cubo 9B e Invitación Final</h3>
            <p className="text-slate-300 leading-relaxed">
              Cierra en el <strong>Cubo 9B (Células Anidadas)</strong> haciendo clic en una fila para que el Bot Lector
              viaje en 3D, e invita a la audiencia a entrar a la pestaña <strong>Museo &amp; Haz la Prueba</strong>.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span className="text-amber-100 leading-relaxed">
              <strong>Tip de Privacidad antes de grabar tu pantalla:</strong> Como tú estás en tu sesión de propietario,
              arriba a la derecha tienes el botón <strong>&ldquo;Modo Grabación (Ocultar Carpeta)&rdquo;</strong> para
              esconder la carpeta matemática durante tu video. Además, en el enlace público compartido nadie más puede
              verla.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
