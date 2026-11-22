/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { getStoredStageActors, saveStageActors, StageActor } from '../kernel/stage_store';

export interface OrigamiTextura56ViewProps {
  onNavigateToStage?: () => void;
  onNavigateToSandbox?: () => void;
}

interface OrigamiFoldCell {
  gx: number; // 0..55 (eje 56)
  gy: number; // 0..55 (eje 56)
  quadrant: 1 | 2 | 3 | 4;
  normX: number; // -1..+1
  normY: number; // -1..+1
  luma: number;  // 0..1
  r: number;
  g: number;
  b: number;
  colorHex: string;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toH = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

/**
 * Genera una imagen predeterminada de 560x560 con simetría de cruz y textura rica
 * para demostrar el plegado en Origami de 4 partes hacia el centro.
 */
function createDefault560Canvas(preset: 'escarabajo_joya' | 'flor_loto_cymatics' | 'mascara_fractal'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 560;
  c.height = 560;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.fillStyle = '#040814';
  ctx.fillRect(0, 0, 560, 560);

  const cx = 280;
  const cy = 280;

  if (preset === 'escarabajo_joya') {
    for (let r = 240; r >= 20; r -= 12) {
      const u = r / 240;
      const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      grad.addColorStop(0, '#facc15');
      grad.addColorStop(0.5, u > 0.5 ? '#22d3ee' : '#10b981');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.88, r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Alas simétricas en los 4 cuadrantes
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    for (let q = 0; q < 4; q++) {
      const sx = q % 2 === 0 ? -1 : 1;
      const sy = q < 2 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + sx * 190, cy + sy * 60, cx + sx * 150, cy + sy * 210);
      ctx.stroke();
    }
  } else if (preset === 'flor_loto_cymatics') {
    for (let p = 0; p < 16; p++) {
      const ang = (p / 16) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = p % 2 === 0 ? '#e879f9' : '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(110, 0, 95, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Máscara geométrica de 4 pliegues
    const cols = ['#22d3ee', '#f43f5e', '#facc15', '#34d399'];
    for (let ring = 7; ring >= 1; ring--) {
      const sz = ring * 32;
      ctx.fillStyle = cols[ring % cols.length];
      ctx.fillRect(cx - sz, cy - sz, sz * 2, sz * 2);
    }
  }

  return c;
}

/**
 * Extrae la matriz exacta de 56×56 celdas (3,136 píxeles reales) a partir del lienzo de 560×560 (10×10 píxeles por celda),
 * asignando cada celda a uno de los 4 cuadrantes de la Cruz (Q1..Q4).
 */
function sample56x56OrigamiCells(sourceCanvas560: HTMLCanvasElement): OrigamiFoldCell[] {
  const off = document.createElement('canvas');
  off.width = 56;
  off.height = 56;
  const ctx = off.getContext('2d');
  if (!ctx) return [];

  ctx.drawImage(sourceCanvas560, 0, 0, 56, 56);
  const imgData = ctx.getImageData(0, 0, 56, 56).data;
  const cells: OrigamiFoldCell[] = [];

  for (let gy = 0; gy < 56; gy++) {
    for (let gx = 0; gx < 56; gx++) {
      const idx = (gy * 56 + gx) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      const a = imgData[idx + 3];
      const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      if (a < 30 || luma < 0.05) continue;

      const normX = (gx - 27.5) / 27.5; // -1 .. +1
      const normY = (27.5 - gy) / 27.5; // +1 .. -1

      const quadrant: 1 | 2 | 3 | 4 =
        gx < 28 && gy < 28
          ? 1
          : gx >= 28 && gy < 28
          ? 2
          : gx < 28 && gy >= 28
          ? 3
          : 4;

      cells.push({
        gx,
        gy,
        quadrant,
        normX,
        normY,
        luma,
        r: r / 255,
        g: g / 255,
        b: b / 255,
        colorHex: rgbToHex(r, g, b),
      });
    }
  }

  return cells;
}

/**
 * Calcula la posición 3D de una celda (gx, gy) al doblar el cuadrado 56×56 por su Cruz Central
 * como un Origami de 4 partes que repliega sus centros.
 */
function computeOrigamiFoldedPosition3D(
  cell: OrigamiFoldCell,
  foldAngleDeg: number,
  centerConvergence: number,
  reliefDepth: number
): { x: number; y: number; z: number } {
  const foldRad = (foldAngleDeg * Math.PI) / 180;

  // Distancia al centro de la cruz (x=0, y=0)
  const signX = cell.normX >= 0 ? 1 : -1;
  const signY = cell.normY >= 0 ? 1 : -1;
  const absX = Math.abs(cell.normX);
  const absY = Math.abs(cell.normY);

  // Al doblar en origami por la cruz central, cada uno de los 4 cuadrantes gira hacia el eje Z central
  // y los centros de los 4 cuadrantes se repliegan hacia el núcleo (0, 0, Z)
  const diagDist = Math.hypot(absX, absY);
  const foldLiftZ = Math.sin(foldRad) * diagDist * 0.65;
  const foldInward = 1.0 - Math.sin(foldRad * 0.5) * centerConvergence * 0.55;

  // Relieve propio del píxel real de la foto
  const pixelReliefZ = (cell.luma - 0.3) * reliefDepth;

  const x = signX * absX * foldInward * Math.cos(foldRad * 0.45);
  const y = signY * absY * foldInward * Math.cos(foldRad * 0.45);
  const z = foldLiftZ + pixelReliefZ;

  return { x, y, z };
}

export const OrigamiTextura56View: React.FC<OrigamiTextura56ViewProps> = ({
  onNavigateToStage,
  onNavigateToSandbox,
}) => {
  const canvas2DCrossRef = useRef<HTMLCanvasElement | null>(null);
  const mount3DRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement>(() =>
    createDefault560Canvas('escarabajo_joya')
  );
  const [cells56, setCells56] = useState<OrigamiFoldCell[]>(() =>
    sample56x56OrigamiCells(createDefault560Canvas('escarabajo_joya'))
  );

  const [foldAngleDeg, setFoldAngleDeg] = useState<number>(68);
  const [centerConvergence, setCenterConvergence] = useState<number>(0.75); // 3/4 por defecto
  const [reliefDepth, setReliefDepth] = useState<number>(0.42);
  const [hologramName, setHologramName] = useState<string>('Origami 56x56 Escarabajo');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Dibujar el lienzo 2D de 560x560 con la Cruz Central y las 4 diagonales de pliegue Origami
  useEffect(() => {
    const c = canvas2DCrossRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 280, 280);
    ctx.drawImage(sourceCanvas, 0, 0, 280, 280);

    // Cuadrícula sutil de 56x56 (cada 5 px en el visor de 280x280)
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 56; i += 4) {
      const pos = (i / 56) * 280;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, 280);
      ctx.moveTo(0, pos);
      ctx.lineTo(280, pos);
      ctx.stroke();
    }

    // CRUZ CENTRAL DENTRO DEL CUADRADO (Divide la imagen en las 4 partes del Origami)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(140, 0);
    ctx.lineTo(140, 280);
    ctx.moveTo(0, 140);
    ctx.lineTo(280, 140);
    ctx.stroke();

    // Líneas de pliegue de los 4 centros hacia el núcleo
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(280, 280);
    ctx.moveTo(280, 0);
    ctx.lineTo(0, 280);
    ctx.stroke();
    ctx.setLineDash([]);

    // Etiquetas de los 4 Cuadrantes
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#fde047';
    ctx.fillText('Q1 (28×28)', 10, 18);
    ctx.fillText('Q2 (28×28)', 202, 18);
    ctx.fillText('Q3 (28×28)', 10, 270);
    ctx.fillText('Q4 (28×28)', 202, 270);
  }, [sourceCanvas]);

  // Motor 3D Three.js para ver el plegado Origami de las 56×56 celdas reales en tiempo real
  useEffect(() => {
    const container = mount3DRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 400;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040914);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    let camYaw = 0.45;
    let camPitch = 0.25;
    let camDist = 2.6;

    const updateCam = () => {
      camera.position.set(
        camDist * Math.sin(camYaw) * Math.cos(camPitch),
        camDist * Math.sin(camPitch),
        camDist * Math.cos(camYaw) * Math.cos(camPitch)
      );
      camera.lookAt(0, 0, 0.15);
    };
    updateCam();

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Ejes de la Cruz Central en 3D
    const crossGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1.1, 0, 0),
      new THREE.Vector3(1.1, 0, 0),
      new THREE.Vector3(0, -1.1, 0),
      new THREE.Vector3(0, 1.1, 0),
    ]);
    const crossLines = new THREE.LineSegments(
      crossGeo,
      new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55 })
    );
    scene.add(crossLines);

    // Nube de Píxeles Reales 56x56 (más su espejo dorsal para cerrar el origami 3D)
    const count = cells56.length * 2;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    cells56.forEach((cell, idx) => {
      const pos = computeOrigamiFoldedPosition3D(
        cell,
        foldAngleDeg,
        centerConvergence,
        reliefDepth
      );
      // Cara frontal replegada
      positions[idx * 3] = pos.x;
      positions[idx * 3 + 1] = pos.y;
      positions[idx * 3 + 2] = pos.z;
      colors[idx * 3] = cell.r;
      colors[idx * 3 + 1] = cell.g;
      colors[idx * 3 + 2] = cell.b;

      // Cara simétrica dorsal replegada (cierra el volumen del origami)
      const backIdx = cells56.length + idx;
      positions[backIdx * 3] = pos.x * 0.92;
      positions[backIdx * 3 + 1] = pos.y * 0.92;
      positions[backIdx * 3 + 2] = -pos.z * 0.75;
      colors[backIdx * 3] = cell.r * 0.78;
      colors[backIdx * 3 + 1] = cell.g * 0.78;
      colors[backIdx * 3 + 2] = cell.b * 0.78;
    });

    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ptGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const ptMat = new THREE.PointsMaterial({
      size: 0.038,
      vertexColors: true,
    });
    const ptCloud = new THREE.Points(ptGeo, ptMat);
    scene.add(ptCloud);

    let isDown = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: MouseEvent) => {
      isDown = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      isDown = false;
    };
    const onMove = (e: MouseEvent) => {
      if (!isDown) return;
      camYaw -= (e.clientX - lastX) * 0.008;
      camPitch = Math.max(-0.8, Math.min(0.8, camPitch + (e.clientY - lastY) * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
      updateCam();
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);

    let raf = 0;
    const animate = () => {
      if (!isDown) {
        ptCloud.rotation.y += 0.0045;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      dom.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('mousemove', onMove);
      ptGeo.dispose();
      ptMat.dispose();
      crossGeo.dispose();
      renderer.dispose();
    };
  }, [cells56, foldAngleDeg, centerConvergence, reliefDepth]);

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 560;
        c.height = 560;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, 560, 560);
          ctx.drawImage(img, 0, 0, 560, 560);
          setSourceCanvas(c);
          setCells56(sample56x56OrigamiCells(c));
          setHologramName(`Origami 56x56: ${file.name.replace(/\.[^.]+$/, '')}`);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleLoadPreset = (preset: 'escarabajo_joya' | 'flor_loto_cymatics' | 'mascara_fractal') => {
    const c = createDefault560Canvas(preset);
    setSourceCanvas(c);
    setCells56(sample56x56OrigamiCells(c));
    setHologramName(
      preset === 'escarabajo_joya'
        ? 'Origami 56x56 Escarabajo'
        : preset === 'flor_loto_cymatics'
        ? 'Origami 56x56 Flor Loto'
        : 'Origami 56x56 Máscara'
    );
  };

  /**
   * Guarda el Holograma Origami 56×56 con su imagen real en el almacén compartido
   * para que aparezca replegado tal cual en 03b. Mesa de Trabajo y en 03c. Juego Holográfico.
   */
  const handleSendOrigamiToWorkbenchAndGame = useCallback(() => {
    const dataUrl = sourceCanvas.toDataURL('image/png');
    const existing = getStoredStageActors();
    const newActor: StageActor = {
      id: `origami56_${Date.now()}`,
      name: hologramName || 'Holograma Origami 56x56',
      presetType: 'origami_56x56',
      imageSrc: dataUrl,
      renderStyle: 'voxels_v4',
      wireColor: '#22d3ee',
      resolution: 64,
      extrusionFactor: reliefDepth,
      shadowThreshold: 12,
      isDualShell: true,
      dualShellMode: 'harmonic_shadow_3_4',
      dualShellOffset: centerConvergence,
      transparentBg: true,
      pivots: [],
      keyframes: [],
      posX: 0,
      posY: 0.2,
      posZ: 0,
      rotY: 0,
      scale: 1.0,
      visible: true,
      isAnimPlaying: true,
      animSpeed: 1.0,
    };

    saveStageActors([...existing, newActor]);
    setSavedNotice(
      `✅ "${newActor.name}" enviado con sus píxeles reales a 03b. Mesa de Trabajo y a 03c. Juego Holográfico.`
    );
  }, [sourceCanvas, hologramName, reliefDepth, centerConvergence]);

  return (
    <div className="space-y-5 text-slate-900">
      {/* CABECERA */}
      <div className="bg-slate-900 text-white border-2 border-cyan-500/60 rounded-2xl p-4 sm:p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400 text-cyan-200 text-xs font-mono font-bold">
                NUEVO ESTUDIO · ORIGAMI DE TEXTURA 56×56 (560×560 PX)
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400 text-amber-200 text-xs font-mono font-bold">
                Cruz Central en Cuadrado · 4 Pliegues hacia el Centro
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight mt-1.5 text-white">
              📐 Creación de Hologramas por Pliegue Origami 56×56 (Sin Texturas 4K Pesadas)
            </h1>
            <p className="text-xs text-slate-300 font-mono mt-1">
              Sube cualquier foto: trazamos una <strong className="text-amber-300">Cruz dentro de un Cuadrado de 560×560 (56×56 celdas)</strong> y doblamos las 4 partes como un origami replegando sus centros. Como el holograma conserva los píxeles reales de la foto, pasa directo a la Mesa de Trabajo y al Juego con calidad total y mínimo consumo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onNavigateToStage && (
              <button
                onClick={onNavigateToStage}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono font-bold text-emerald-300 cursor-pointer"
              >
                Ir a 03b. Mesa de Trabajo
              </button>
            )}
            {onNavigateToSandbox && (
              <button
                onClick={onNavigateToSandbox}
                className="px-3 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-xs font-mono font-bold text-white cursor-pointer"
              >
                Ir a 03c. Juego Holográfico
              </button>
            )}
          </div>
        </div>

        {savedNotice && (
          <div className="mt-3 p-3 rounded-xl bg-emerald-950/90 border border-emerald-400 text-emerald-200 text-xs font-mono flex flex-wrap items-center justify-between gap-2">
            <span>{savedNotice}</span>
            <div className="flex gap-2">
              {onNavigateToStage && (
                <button
                  onClick={onNavigateToStage}
                  className="px-2.5 py-1 rounded bg-emerald-400 text-slate-950 font-black cursor-pointer"
                >
                  Ver en 03b. Mesa de Trabajo ➔
                </button>
              )}
              {onNavigateToSandbox && (
                <button
                  onClick={onNavigateToSandbox}
                  className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-black cursor-pointer"
                >
                  Habitar en 03c. Juego ➔
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* PANEL PRINCIPAL: LIENZO DE LA CRUZ 56×56 + VISOR 3D DEL ORIGAMI REPLEGADO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* IZQUIERDA (5 COLUMNAS): CUADRADO 560x560 CON LA CRUZ DE 4 PLIEGUES */}
        <div className="lg:col-span-5 bg-slate-900 border-2 border-slate-700 rounded-2xl p-4 text-white space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-amber-300 font-bold">
              ✚ Paso 1: Cruz en Cuadrado 560×560 (56×56 Celdas)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadImage}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer"
            >
              📷 Subir Imagen Propia
            </button>
          </div>

          <div className="flex justify-center bg-slate-950 p-3 rounded-xl border border-slate-800">
            <canvas
              ref={canvas2DCrossRef}
              width={280}
              height={280}
              className="w-[280px] h-[280px] rounded-lg border border-amber-500/40"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs font-mono">
            <button
              onClick={() => handleLoadPreset('escarabajo_joya')}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
            >
              Preset 1: Escarabajo Joya
            </button>
            <button
              onClick={() => handleLoadPreset('flor_loto_cymatics')}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-purple-300 cursor-pointer"
            >
              Preset 2: Loto Cimático
            </button>
            <button
              onClick={() => handleLoadPreset('mascara_fractal')}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 cursor-pointer"
            >
              Preset 3: Anillos Cuadrados
            </button>
          </div>

          {/* CONTROLES DE PLEGADO ORIGAMI */}
          <div className="space-y-2.5 pt-2 border-t border-slate-800 text-xs font-mono">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">Ángulo de Pliegue Origami (4 Cuadrantes):</span>
                <span className="text-amber-300 font-bold">{foldAngleDeg}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={1}
                value={foldAngleDeg}
                onChange={(e) => setFoldAngleDeg(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">Replegado de Centros hacia el Núcleo:</span>
                <span className="text-cyan-300 font-bold">{(centerConvergence * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.2}
                step={0.05}
                value={centerConvergence}
                onChange={(e) => setCenterConvergence(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">Profundidad de Píxel Real (Luminancia):</span>
                <span className="text-emerald-300 font-bold">{reliefDepth.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.02}
                value={reliefDepth}
                onChange={(e) => setReliefDepth(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </div>
          </div>
        </div>

        {/* DERECHA (7 COLUMNAS): VISOR 3D DEL ORIGAMI REPLEGADO Y ENVÍO AL JUEGO */}
        <div className="lg:col-span-7 bg-slate-900 border-2 border-slate-700 rounded-2xl p-4 text-white flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-cyan-300 font-bold">
              🧊 Paso 2: Holograma 3D Replegado con los Píxeles Reales ({cells56.length * 2} nodos activos)
            </span>
            <span className="text-slate-400">Arrastra para rotar el Origami 3D</span>
          </div>

          <div
            ref={mount3DRef}
            className="w-full h-[380px] rounded-xl overflow-hidden border border-slate-800 bg-slate-950 cursor-grab active:cursor-grabbing"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <input
              type="text"
              value={hologramName}
              onChange={(e) => setHologramName(e.target.value)}
              placeholder="Nombre del Holograma Origami..."
              className="flex-1 min-w-[200px] bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-white"
            />
            <button
              onClick={handleSendOrigamiToWorkbenchAndGame}
              className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-mono text-xs font-black transition cursor-pointer shadow-lg"
            >
              🚀 Enviar Holograma Replegado a Mesa (03b) y Juego (03c)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
