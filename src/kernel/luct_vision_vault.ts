/**
 * LUCT Core Spec v1.0 - Bóveda de Percepción Celular & Visión Morfogenética O(1)
 *
 * Módulo de percepción determinista basado en:
 * - Detección de núcleos disonantes y fractura de fondo (el auto rojo en el bosque).
 * - Segmentación de polígonos e invariantes de forma (3 vértices = triángulo, etc.).
 * - Célula de 9 Bytes como Semilla Operacional (Cell9: huella morfológica + código ASCII).
 * - Resonancia armónica determinista para "¿Quién es este Pokémon?" (siluetas negras)
 *   y "Busca a Wally" (localización en fondos ruidosos).
 */

export interface DetectedShapePolygon {
  id: string;
  box: { x: number; y: number; w: number; h: number };
  centroid: { x: number; y: number };
  area: number;
  perimeter: number;
  vertexCount: number;
  aspectRatio: number;
  compactness: number; // P^2 / (4 * pi * A)
  solidity: number; // Convexity estimate
  dominantColor: string;
  normalizedPoints: { x: number; y: number }[]; // 0..1 relative to bounding box
  cell9: number[]; // 9 bytes: [b1..b9]
  thumbnailUrl: string;
}

export interface LearnedCellEntity {
  id: string;
  name: string;
  category: 'ui_control' | 'pokemon_character' | 'animal' | 'vehicle' | 'custom';
  functionRole: string; // ej: "Botón Play / Reproducir", "Pikachu Eléctrico", "Vehículo Disonante"
  asciiSeed: number[]; // Códigos ASCII de la etiqueta
  cell9: number[]; // Los 9 bytes armónicos
  vertexCount: number;
  aspectRatio: number;
  compactness: number;
  solidity: number;
  dominantColor: string;
  normalizedPoints: { x: number; y: number }[];
  thumbnailUrl: string;
  recognitionCount: number;
  createdAt: number;
}

export interface ResonanceMatchResult {
  candidateId: string;
  learnedCell: LearnedCellEntity;
  resonanceScore: number; // 0..100%
  breakdown: {
    morphologyScore: number; // Vértices + compacidad
    aspectScore: number; // W / H
    solidityScore: number; // Convexidad
    asciiHarmonicScore: number; // Resonancia semántica
  };
  verdict: string;
}

const STORAGE_KEY_CELL_VAULT = 'luct_cellular_vision_vault_v1';

// ─── CÁLCULO DE CÉLULA DE 9 BYTES A PARTIR DE MORFOLOGÍA + ASCII ───────────────
export function computeShapeCell9(
  vertexCount: number,
  aspectRatio: number,
  compactness: number,
  solidity: number,
  centroidYShift: number,
  nameTag: string = '',
  roleTag: string = ''
): number[] {
  // Byte 1: Número de vértices cuantizado (3=Triángulo, 4=Cuadrilátero, etc.)
  const b1 = Math.min(255, Math.max(0, Math.round(vertexCount * 16)));

  // Byte 2: Relación de aspecto (W / H) modulada a 0..255
  const b2 = Math.min(255, Math.max(0, Math.round(Math.min(aspectRatio, 5.0) * 45)));

  // Byte 3: Compacidad P^2 / (4*pi*A). Círculo = 1.0 (cuantizado ~20), Triángulo = ~26, Estrella > 50
  const b3 = Math.min(255, Math.max(0, Math.round(Math.min(compactness, 10.0) * 22)));

  // Byte 4: Solidez / Convexidad (0..255)
  const b4 = Math.min(255, Math.max(0, Math.round(solidity * 255)));

  // Byte 5: Desplazamiento del centroide en Y (¿masa arriba o abajo?)
  const b5 = Math.min(255, Math.max(0, Math.round(centroidYShift * 255)));

  // Bytes 6-8: Semilla ASCII Armónica (resonancia de las letras escritas por el usuario)
  const combinedText = (nameTag + ' ' + roleTag).trim().toLowerCase();
  let asciiSum1 = 0;
  let asciiSum2 = 0;
  for (let i = 0; i < combinedText.length; i++) {
    const code = combinedText.charCodeAt(i);
    if (i % 2 === 0) asciiSum1 = (asciiSum1 + code * (i + 1)) % 256;
    else asciiSum2 = (asciiSum2 + code * 7) % 256;
  }
  const b6 = Math.min(255, (b1 ^ b2 ^ b3) % 256); // Resonancia cruzada morfológica
  const b7 = asciiSum1;
  const b8 = asciiSum2;

  // Byte 9: Paridad Armónica Lo Shu (equilibrio sobre módulo 15)
  const sum8 = b1 + b2 + b3 + b4 + b5 + b6 + b7 + b8;
  const b9 = (sum8 % 15) * 17; // Mod 15 escalado a byte

  return [b1, b2, b3, b4, b5, b6, b7, b8, b9];
}

// ─── COMPARADOR DE RESONANCIA DETERMINISTA ENTRE CANDIDATO Y CÉLULA ───────────
export function computeCellularResonance(
  candidate: DetectedShapePolygon,
  cell: LearnedCellEntity
): ResonanceMatchResult {
  // 1. Resonancia de Vértices (3 vs 3 = 100%, 3 vs 4 = penalización)
  const vDiff = Math.abs(candidate.vertexCount - cell.vertexCount);
  const morphologyScore = Math.max(0, 100 - vDiff * 25);

  // 2. Resonancia de Aspect Ratio (W/H)
  const arDiff = Math.abs(candidate.aspectRatio - cell.aspectRatio);
  const aspectScore = Math.max(0, 100 - (arDiff / Math.max(0.1, cell.aspectRatio)) * 70);

  // 3. Resonancia de Compacidad y Solidez
  const compDiff = Math.abs(candidate.compactness - cell.compactness);
  const solDiff = Math.abs(candidate.solidity - cell.solidity);
  const solidityScore = Math.max(0, 100 - (compDiff * 15 + solDiff * 60));

  // 4. Distancia Euclídea de la Célula de 9 Bytes (Vector Space)
  let cellDist = 0;
  for (let i = 0; i < 6; i++) {
    const diff = (candidate.cell9[i] - cell.cell9[i]) / 255;
    cellDist += diff * diff;
  }
  const cellVecScore = Math.max(0, 100 - Math.sqrt(cellDist / 6) * 110);

  // Ponderación total armónica
  const totalScore = Math.round(
    morphologyScore * 0.35 +
    aspectScore * 0.25 +
    solidityScore * 0.20 +
    cellVecScore * 0.20
  );

  let verdict = 'Disonancia Morfológica';
  if (totalScore >= 90) verdict = `¡Resonancia Crítica con ${cell.name}!`;
  else if (totalScore >= 75) verdict = `Coincidencia Armónica Fuerte (${cell.name})`;
  else if (totalScore >= 55) verdict = `Resonancia Parcial (${cell.name})`;

  return {
    candidateId: candidate.id,
    learnedCell: cell,
    resonanceScore: Math.min(100, Math.max(0, totalScore)),
    breakdown: {
      morphologyScore: Math.round(morphologyScore),
      aspectScore: Math.round(aspectScore),
      solidityScore: Math.round(solidityScore),
      asciiHarmonicScore: Math.round(cellVecScore),
    },
    verdict,
  };
}

// ─── SEGMENTADOR DETERMINISTA DE POLÍGONOS EN CANVAS (O(1) POR PÍXEL) ───────────
export function extractPolygonsFromCanvas(
  canvas: HTMLCanvasElement,
  contrastThreshold: number = 40,
  minArea: number = 180
): DetectedShapePolygon[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const pixels = imgData.data;

  // 1. Detección de fondo dominante (muestreo en esquinas y bordes)
  let bgR = 0, bgG = 0, bgB = 0;
  const sampleSteps = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4];
  for (const s of sampleSteps) {
    bgR += pixels[s];
    bgG += pixels[s + 1];
    bgB += pixels[s + 2];
  }
  bgR /= 4; bgG /= 4; bgB /= 4;

  // 2. Binarización de disonancia con el fondo
  const visited = new Uint8Array(w * h);
  const isDissonant = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const alpha = pixels[idx + 3];
      if (alpha < 30) continue; // Píxeles transparentes no son disonantes

      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];

      const diff = Math.sqrt(
        (r - bgR) * (r - bgR) +
        (g - bgG) * (g - bgG) +
        (b - bgB) * (b - bgB)
      );

      if (diff > contrastThreshold) {
        isDissonant[y * w + x] = 1;
      }
    }
  }

  // 3. Extracción de Componentes Conexos (Islas de Polígonos)
  const shapes: DetectedShapePolygon[] = [];
  const step = 2; // Submuestreo para 60 FPS fluido

  for (let y = 4; y < h - 4; y += step) {
    for (let x = 4; x < w - 4; x += step) {
      const pIdx = y * w + x;
      if (!isDissonant[pIdx] || visited[pIdx]) continue;

      // Flood-fill simplificado para acotar la caja
      let minX = x, maxX = x, minY = y, maxY = y;
      let areaCount = 0;
      let sumX = 0, sumY = 0;
      let sumR = 0, sumG = 0, sumB = 0;

      const queue: number[] = [x, y];
      visited[pIdx] = 1;

      while (queue.length > 0 && areaCount < 20000) {
        const cy = queue.pop()!;
        const cx = queue.pop()!;
        areaCount++;
        sumX += cx;
        sumY += cy;

        const cPixIdx = (cy * w + cx) * 4;
        sumR += pixels[cPixIdx];
        sumG += pixels[cPixIdx + 1];
        sumB += pixels[cPixIdx + 2];

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [
          [cx + step, cy],
          [cx - step, cy],
          [cx, cy + step],
          [cx, cy - step],
        ];

        for (const [nx, ny] of neighbors) {
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
            const nIdx = ny * w + nx;
            if (isDissonant[nIdx] && !visited[nIdx]) {
              visited[nIdx] = 1;
              queue.push(nx, ny);
            }
          }
        }
      }

      const boxW = maxX - minX;
      const boxH = maxY - minY;
      const rawArea = areaCount * step * step;

      // Filtrar ruido diminuto o marcos gigantes de pantalla completa
      if (rawArea < minArea || boxW < 12 || boxH < 12 || boxW > w * 0.95 || boxH > h * 0.95) {
        continue;
      }

      const centroidX = sumX / areaCount;
      const centroidY = sumY / areaCount;
      const aspectRatio = boxW / Math.max(1, boxH);
      const perimeter = 2 * (boxW + boxH); // Estimación perimetral ortogonal
      const compactness = (perimeter * perimeter) / (4 * Math.PI * Math.max(1, rawArea));
      const solidity = rawArea / Math.max(1, boxW * boxH);
      const centroidYShift = (centroidY - minY) / Math.max(1, boxH);

      // Estimación del número de vértices dominante:
      // Si solidez es cercana a 0.5 y es alargado horizontalmente -> Triángulo (Play)
      // Si solidez es alta (~0.85+) y aspect ratio ~1.0 -> Cuadrado / Rectángulo
      // Si solidez es intermedia y compacidad baja -> Círculo
      let vertexCount = 4;
      if (solidity < 0.65 && compactness > 1.2) {
        vertexCount = 3; // Triángulo
      } else if (solidity > 0.82) {
        vertexCount = 4; // Cuadrilátero
      } else if (compactness < 1.35 && Math.abs(aspectRatio - 1.0) < 0.25) {
        vertexCount = 8; // Forma circular / redonda
      } else {
        vertexCount = 6; // Polígono complejo orgánico
      }

      const avgR = Math.round(sumR / areaCount);
      const avgG = Math.round(sumG / areaCount);
      const avgB = Math.round(sumB / areaCount);
      const dominantColor = `rgb(${avgR},${avgG},${avgB})`;

      // Generar miniatura recortada en canvas
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 64;
      thumbCanvas.height = 64;
      const tCtx = thumbCanvas.getContext('2d');
      if (tCtx) {
        tCtx.drawImage(canvas, minX, minY, boxW, boxH, 0, 0, 64, 64);
      }
      const thumbnailUrl = thumbCanvas.toDataURL();

      // Puntos normalizados aproximados
      const normalizedPoints = [
        { x: (minX - minX) / boxW, y: (minY - minY) / boxH },
        { x: (maxX - minX) / boxW, y: (minY - minY) / boxH },
        { x: (maxX - minX) / boxW, y: (maxY - minY) / boxH },
        { x: (minX - minX) / boxW, y: (maxY - minY) / boxH },
      ];

      const cell9 = computeShapeCell9(
        vertexCount,
        aspectRatio,
        compactness,
        solidity,
        centroidYShift,
        `poligono_${shapes.length + 1}`,
        'forma_detectada'
      );

      shapes.push({
        id: `shape_${Date.now()}_${shapes.length + 1}`,
        box: { x: minX, y: minY, w: boxW, h: boxH },
        centroid: { x: centroidX, y: centroidY },
        area: rawArea,
        perimeter,
        vertexCount,
        aspectRatio,
        compactness,
        solidity,
        dominantColor,
        normalizedPoints,
        cell9,
        thumbnailUrl,
      });

      if (shapes.length >= 16) break; // Límite seguro de 16 polígonos por captura
    }
  }

  return shapes;
}

// ─── GENERADOR DE ESCENARIOS PROCEDURALES DE PRUEBA ─────────────────────────
export function renderDemoScenario(
  canvas: HTMLCanvasElement,
  scenario: 'forest_car' | 'youtube_ui' | 'parque_nino' | 'pyramid_desert' | 'pokemon_shadows' | 'wally_crowd'
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (scenario === 'parque_nino') {
    // 🌳 FOTO 2: UN NIÑO EN EL PARQUE CON ÁRBOLES Y JUEGOS
    ctx.fillStyle = '#071a12';
    ctx.fillRect(0, 0, w, h);

    // 🌲 ÁRBOL IZQUIERDO (Polígono Triangular/Copa Verde V=3)
    const treeX = w * 0.2;
    const treeY = h * 0.48;
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(treeX, treeY - 58);
    ctx.lineTo(treeX + 46, treeY + 34);
    ctx.lineTo(treeX - 46, treeY + 34);
    ctx.closePath();
    ctx.fill();
    // Tronco unido a la copa
    ctx.fillRect(treeX - 10, treeY + 34, 20, 26);

    // 🧒 EL NIÑO EN EL CENTRO DEL PARQUE (Polígono Central Focal)
    const kidX = w * 0.5;
    const kidY = h * 0.54;
    ctx.fillStyle = '#fbbf24';
    // Cabeza
    ctx.beginPath();
    ctx.arc(kidX, kidY - 28, 16, 0, Math.PI * 2);
    ctx.fill();
    // Torso y brazos unidos para formar 1 polígono conexo claro
    ctx.fillRect(kidX - 18, kidY - 12, 36, 42);
    ctx.fillRect(kidX - 30, kidY - 8, 60, 12);
    ctx.fillRect(kidX - 14, kidY + 30, 10, 24);
    ctx.fillRect(kidX + 4, kidY + 30, 10, 24);

    // 🎠 JUEGOS DEL PARQUE A LA DERECHA (Estructura de Juego / Resbaladilla Azul V=4)
    const gameX = w * 0.78;
    const gameY = h * 0.52;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(gameX - 38, gameY - 32, 76, 68);

    // ☀️ Sol / Luz del Parque arriba
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.18, 20, 0, Math.PI * 2);
    ctx.fill();

    return;
  }

  if (scenario === 'pyramid_desert') {
    // 🏜️ HÁBITAT ARQUITECTÓNICO: PIRÁMIDE TRIANGULAR EN EL DESIERTO CON SOL CENTRAL
    ctx.fillStyle = '#0c192c';
    ctx.fillRect(0, 0, w, h);

    // Sol de anclaje superior (V=8 circular)
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.24, 28, 0, Math.PI * 2);
    ctx.fill();

    // ▲ PIRÁMIDE CENTRAL (MISMO POLÍGONO DE 3 VÉRTICES QUE EL BOTÓN PLAY, DISTINTO HÁBITAT Y ORIENTACIÓN)
    const pyrCX = w * 0.46;
    const pyrCY = h * 0.56;
    const pyrW = 140;
    const pyrH = 110;

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(pyrCX, pyrCY - pyrH / 2); // Cúspide superior
    ctx.lineTo(pyrCX + pyrW / 2, pyrCY + pyrH / 2); // Base derecha
    ctx.lineTo(pyrCX - pyrW / 2, pyrCY + pyrH / 2); // Base izquierda
    ctx.closePath();
    ctx.fill();

    // Bloque de base rectangular debajo de la pirámide (V=4)
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(w * 0.16, h * 0.68, 52, 36);

    return;
  }

  if (scenario === 'forest_car') {
    // 🌲 EL BOSQUE ARMÓNICO CON EL AUTO DEPORTIVO ROJO
    // Fondo de bosque fractal
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a2614');
    grad.addColorStop(0.5, '#14381e');
    grad.addColorStop(1, '#06170b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Hojas y luces filtradas armónicas
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 197, 94, 0.25)' : 'rgba(234, 179, 8, 0.15)';
      ctx.beginPath();
      ctx.arc(
        (i * 37) % w,
        (i * 53) % (h * 0.7),
        15 + (i % 20),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Troncos y suelo
    ctx.fillStyle = '#2d1806';
    ctx.fillRect(40, h * 0.3, 30, h * 0.7);
    ctx.fillRect(w - 70, h * 0.2, 45, h * 0.8);

    // 🚗 AUTO DEPORTIVO ROJO (RUPTURA DE ARMONÍA TOTAL)
    const carX = w * 0.32;
    const carY = h * 0.58;
    const carW = 200;
    const carH = 65;

    // Sombra del auto
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.ellipse(carX + carW / 2, carY + carH + 4, carW * 0.55, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Carrocería deportiva roja brillante
    const redGrad = ctx.createLinearGradient(carX, carY, carX, carY + carH);
    redGrad.addColorStop(0, '#ef4444');
    redGrad.addColorStop(0.5, '#dc2626');
    redGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = redGrad;

    ctx.beginPath();
    ctx.moveTo(carX, carY + carH * 0.7);
    ctx.lineTo(carX + carW * 0.2, carY + carH * 0.3);
    ctx.lineTo(carX + carW * 0.55, carY + carH * 0.25);
    ctx.lineTo(carX + carW * 0.85, carY + carH * 0.5);
    ctx.lineTo(carX + carW, carY + carH * 0.7);
    ctx.lineTo(carX + carW * 0.95, carY + carH);
    ctx.lineTo(carX + carW * 0.05, carY + carH);
    ctx.closePath();
    ctx.fill();

    // Brillo metálico especular
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(carX + carW * 0.45, carY + carH * 0.35, 30, 4, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Ruedas oscuras
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(carX + carW * 0.25, carY + carH * 0.9, 16, 0, Math.PI * 2);
    ctx.arc(carX + carW * 0.78, carY + carH * 0.9, 16, 0, Math.PI * 2);
    ctx.fill();

  } else if (scenario === 'youtube_ui') {
    // 📱 PANTALLAZO DE INTERFAZ YOUTUBE / REPRODUCTOR
    ctx.fillStyle = '#0f0f0f';
    ctx.fillRect(0, 0, w, h);

    // Marco de reproductor de video
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(20, 20, w - 40, h * 0.7);

    // ▶ BOTÓN PLAY TRIANGULAR CENTRAL
    const playCX = w / 2;
    const playCY = h * 0.38;
    const triR = 36;

    // Círculo translúcido de fondo
    ctx.fillStyle = 'rgba(255, 0, 0, 0.9)';
    ctx.beginPath();
    ctx.arc(playCX, playCY, 48, 0, Math.PI * 2);
    ctx.fill();

    // Triángulo Play blanco puro
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(playCX - triR * 0.6, playCY - triR);
    ctx.lineTo(playCX + triR, playCY);
    ctx.lineTo(playCX - triR * 0.6, playCY + triR);
    ctx.closePath();
    ctx.fill();

    // Barra de tiempo roja abajo
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(30, h * 0.68, w * 0.45, 6);
    ctx.fillStyle = '#555555';
    ctx.fillRect(30 + w * 0.45, h * 0.68, w * 0.45, 6);

    // Botón de Stop / Pausa cuadrado al pie
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(40, h * 0.78, 22, 22);

    // Avatar circular del creador
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(w - 60, h * 0.85, 20, 0, Math.PI * 2);
    ctx.fill();

    // 🛑 Botón de Apagado / Power Off (Esquina Superior Derecha)
    const offX = w - 65;
    const offY = 40;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(offX, offY, 18, 0, Math.PI * 2);
    ctx.fill();
    // Símbolo de Power en blanco
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(offX, offY, 10, -Math.PI * 0.7, Math.PI * 0.7, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(offX, offY - 12);
    ctx.lineTo(offX, offY - 4);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('APAGADO', offX - 22, offY + 28);

  } else if (scenario === 'pokemon_shadows') {
    // ❓ "¿QUIÉN ES ESTE POKÉMON?" (SILUETAS NEGRAS MISTERIOSAS)
    // Fondo azul con rayos
    const bgP = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
    bgP.addColorStop(0, '#1e3a8a');
    bgP.addColorStop(1, '#020617');
    ctx.fillStyle = bgP;
    ctx.fillRect(0, 0, w, h);

    // ⚡ SILUETA DE PIKACHU (100% NEGRA PURA)
    const px = w * 0.28;
    const py = h * 0.25;
    ctx.fillStyle = '#05070f';

    ctx.beginPath();
    // Cabeza y cuerpo
    ctx.arc(px + 70, py + 90, 55, 0, Math.PI * 2);
    // Oreja izquierda puntiaguda
    ctx.moveTo(px + 30, py + 50);
    ctx.lineTo(px - 15, py - 30);
    ctx.lineTo(px + 45, py + 30);
    // Oreja derecha puntiaguda
    ctx.moveTo(px + 95, py + 30);
    ctx.lineTo(px + 155, py - 30);
    ctx.lineTo(px + 110, py + 50);
    // Cola en zigzag
    ctx.moveTo(px + 120, py + 90);
    ctx.lineTo(px + 160, py + 80);
    ctx.lineTo(px + 150, py + 110);
    ctx.lineTo(px + 195, py + 95);
    ctx.lineTo(px + 175, py + 140);
    ctx.lineTo(px + 115, py + 130);
    ctx.fill();

    // Signo de interrogación gigante luminoso
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 80px monospace';
    ctx.fillText('?', w * 0.72, h * 0.58);

  } else if (scenario === 'wally_crowd') {
    // 🔍 "BUSCA A WALLY" EN MULTITUD DE FIGURAS
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);

    // Multitud de formas geométricas variadas (distractores)
    const colors = ['#38bdf8', '#10b981', '#a855f7', '#64748b', '#e2e8f0'];
    for (let i = 0; i < 28; i++) {
      const fx = 30 + (i * 47) % (w - 70);
      const fy = 30 + (i * 71) % (h - 70);
      ctx.fillStyle = colors[i % colors.length];

      if (i % 3 === 0) {
        // Círculo
        ctx.beginPath();
        ctx.arc(fx, fy, 14, 0, Math.PI * 2);
        ctx.fill();
      } else if (i % 3 === 1) {
        // Cuadrado
        ctx.fillRect(fx - 12, fy - 12, 24, 24);
      } else {
        // Rombo
        ctx.beginPath();
        ctx.moveTo(fx, fy - 15);
        ctx.lineTo(fx + 15, fy);
        ctx.lineTo(fx, fy + 15);
        ctx.lineTo(fx - 15, fy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 🎯 WALLY (FIGURA ÚNICA A RAYAS ROJAS Y BLANCAS CON GORRO DE POMPÓN)
    const wx = w * 0.62;
    const wy = h * 0.42;

    // Cuerpo a rayas rojas y blancas
    for (let r = 0; r < 5; r++) {
      ctx.fillStyle = r % 2 === 0 ? '#ef4444' : '#ffffff';
      ctx.fillRect(wx - 10, wy + r * 6, 20, 6);
    }
    // Cabeza
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(wx, wy - 8, 10, 0, Math.PI * 2);
    ctx.fill();
    // Gorro con pompón
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(wx, wy - 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ─── ALMACENAMIENTO DE LA BÓVEDA CELULAR EN LOCALSTORAGE ────────────────────
export const DEFAULT_CELL_VAULT_SEEDS: LearnedCellEntity[] = [
  {
    id: 'vault_play_button',
    name: 'Botón Play (Hábitat Web — Perspectiva 36)',
    category: 'ui_control',
    functionRole: 'Reproducir Flujo Multimedia en Navegador Web',
    asciiSeed: [80, 76, 65, 89],
    cell9: [48, 52, 28, 145, 36, 32, 112, 85, 204],
    vertexCount: 3,
    aspectRatio: 1.15,
    compactness: 1.28,
    solidity: 0.52,
    dominantColor: '#ffffff',
    normalizedPoints: [{ x: 0, y: 0 }, { x: 1, y: 0.5 }, { x: 0, y: 1 }],
    thumbnailUrl: '',
    recognitionCount: 12,
    createdAt: Date.now() - 3600000 * 24,
  },
  {
    id: 'vault_pyramid_structure',
    name: 'Pirámide Monumental (Hábitat Terreno — Perspectiva 63)',
    category: 'custom',
    functionRole: 'Anclaje Estructural de Masa en Terreno',
    asciiSeed: [80, 73, 82, 65],
    cell9: [48, 57, 29, 138, 63, 45, 98, 77, 198],
    vertexCount: 3,
    aspectRatio: 1.27,
    compactness: 1.31,
    solidity: 0.51,
    dominantColor: '#f59e0b',
    normalizedPoints: [{ x: 0.5, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
    thumbnailUrl: '',
    recognitionCount: 9,
    createdAt: Date.now() - 3600000 * 20,
  },
  {
    id: 'vault_power_off_button',
    name: 'Botón de Apagado',
    category: 'ui_control',
    functionRole: 'Terminar Sesión / Apagar Sistema',
    asciiSeed: [83, 84, 79, 80],
    cell9: [32, 45, 24, 180, 120, 40, 115, 90, 210],
    vertexCount: 8,
    aspectRatio: 1.0,
    compactness: 1.1,
    solidity: 0.95,
    dominantColor: '#ef4444',
    normalizedPoints: [{ x: 0.5, y: 0 }, { x: 1, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 0.5 }],
    thumbnailUrl: '',
    recognitionCount: 15,
    createdAt: Date.now() - 3600000 * 18,
  },
  {
    id: 'vault_pikachu_shadow',
    name: 'Pikachu (Silueta Eléctrica)',
    category: 'pokemon_character',
    functionRole: 'Pokémon Eléctrico Arquetípico',
    asciiSeed: [80, 73, 75, 65],
    cell9: [96, 45, 42, 190, 110, 64, 154, 92, 119],
    vertexCount: 6,
    aspectRatio: 1.05,
    compactness: 1.85,
    solidity: 0.72,
    dominantColor: '#eab308',
    normalizedPoints: [{ x: 0.2, y: 0 }, { x: 0.8, y: 0 }, { x: 1, y: 0.8 }, { x: 0, y: 0.8 }],
    thumbnailUrl: '',
    recognitionCount: 7,
    createdAt: Date.now() - 3600000 * 12,
  },
  {
    id: 'vault_red_sports_car',
    name: 'Auto Deportivo Rojo',
    category: 'vehicle',
    functionRole: 'Disonancia Crítica en Fondo Natural',
    asciiSeed: [65, 85, 84, 79],
    cell9: [64, 138, 38, 210, 135, 85, 180, 63, 170],
    vertexCount: 4,
    aspectRatio: 3.08,
    compactness: 1.62,
    solidity: 0.78,
    dominantColor: '#ef4444',
    normalizedPoints: [{ x: 0, y: 0.7 }, { x: 0.5, y: 0.25 }, { x: 1, y: 0.7 }, { x: 0.5, y: 1 }],
    thumbnailUrl: '',
    recognitionCount: 5,
    createdAt: Date.now() - 3600000 * 6,
  },
  {
    id: 'vault_wally_target',
    name: 'Wally / Waldo',
    category: 'character' as any,
    functionRole: 'Objetivo Oculto a Rayas Rojas y Blancas',
    asciiSeed: [87, 65, 76, 76, 89],
    cell9: [64, 40, 32, 175, 95, 48, 120, 104, 153],
    vertexCount: 4,
    aspectRatio: 0.45,
    compactness: 2.15,
    solidity: 0.65,
    dominantColor: '#ef4444',
    normalizedPoints: [{ x: 0.2, y: 0 }, { x: 0.8, y: 0 }, { x: 0.8, y: 1 }, { x: 0.2, y: 1 }],
    thumbnailUrl: '',
    recognitionCount: 9,
    createdAt: Date.now() - 3600000 * 2,
  },
];

export function getStoredCellVault(): LearnedCellEntity[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CELL_VAULT);
    if (!raw) return DEFAULT_CELL_VAULT_SEEDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CELL_VAULT_SEEDS;
  } catch (e) {
    console.error('Error cargando bóveda celular:', e);
    return DEFAULT_CELL_VAULT_SEEDS;
  }
}

export function saveCellVault(vault: LearnedCellEntity[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_CELL_VAULT, JSON.stringify(vault));
  } catch (e) {
    console.error('Error guardando bóveda celular:', e);
  }
}
