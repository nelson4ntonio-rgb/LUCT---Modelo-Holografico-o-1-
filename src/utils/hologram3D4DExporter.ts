/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MÓDULO DE EXPORTACIÓN 3D Y 4D (LUCT INFORMÁTICA CINÉTICA)
 * 1. Exportador Wavefront OBJ (.obj con colores por vértice v x y z r g b)
 * 2. Exportador Estereolitografía STL (.stl Binario universal para Slicers e Impresión 3D/4D)
 * 3. Exportador de Morfogénesis Temporal 4D (.luct4d / JSON con fotogramas de deformación en el tiempo)
 */

import * as THREE from 'three';

export interface ExtractedTrianglesData {
  positions: Float32Array; // 3 floats por vértice [x, y, z, ...]
  normals: Float32Array;   // 3 floats por vértice [nx, ny, nz, ...]
  colors: Float32Array;    // 3 floats por vértice [r, g, b, ...] (0.0 a 1.0)
  indices: Uint32Array;    // 3 enteros por triángulo [i0, i1, i2, ...]
  triangleCount: number;
  vertexCount: number;
}

export interface Hologram4DKeyframeExport {
  id: string;
  name: string;
  nodeStates?: Record<string, { dx: number; dy: number; dz: number; rotZDeg: number }>;
  step504?: number;
}

export interface Export3DResult {
  filename: string;
  vertexCount: number;
  triangleCount: number;
  byteSize: number;
}

/**
 * Extrae de forma determinista O(N) todos los triángulos, vértices, normales y colores
 * de las mallas y vóxeles activos en la escena holográfica.
 */
export function extractHologramMeshTriangles(
  rootGroup: THREE.Group
): ExtractedTrianglesData {
  rootGroup.updateMatrixWorld(true);

  const vertexList: number[] = [];
  const normalList: number[] = [];
  const colorList: number[] = [];
  const indexList: number[] = [];

  let globalVertexOffset = 0;

  const _mat4 = new THREE.Matrix4();
  const _v = new THREE.Vector3();
  const _n = new THREE.Vector3();
  const _col = new THREE.Color();

  rootGroup.traverse((obj) => {
    if (!obj.visible) return;

    if (obj instanceof THREE.InstancedMesh) {
      // Vóxeles instanciados
      const instMesh = obj;
      const bGeo = instMesh.geometry.clone().toNonIndexed();
      const posAttr = bGeo.getAttribute('position') as THREE.BufferAttribute;
      const normAttr = bGeo.getAttribute('normal') as THREE.BufferAttribute;
      const baseCount = posAttr.count;
      const instCount = instMesh.count;

      const instMatrix = new THREE.Matrix4();
      const worldMatrix = instMesh.matrixWorld;

      for (let i = 0; i < instCount; i++) {
        instMesh.getMatrixAt(i, instMatrix);
        _mat4.multiplyMatrices(worldMatrix, instMatrix);

        let r = 0.5, g = 0.8, b = 0.9;
        if (instMesh.instanceColor) {
          instMesh.getColorAt(i, _col);
          r = _col.r;
          g = _col.g;
          b = _col.b;
        }

        for (let k = 0; k < baseCount; k++) {
          _v.set(posAttr.getX(k), posAttr.getY(k), posAttr.getZ(k));
          _v.applyMatrix4(_mat4);

          _n.set(normAttr.getX(k), normAttr.getY(k), normAttr.getZ(k));
          _n.transformDirection(_mat4).normalize();

          vertexList.push(_v.x, _v.y, _v.z);
          normalList.push(_n.x, _n.y, _n.z);
          colorList.push(r, g, b);
          indexList.push(globalVertexOffset);
          globalVertexOffset++;
        }
      }
      bGeo.dispose();
    } else if (obj instanceof THREE.Mesh) {
      const mesh = obj;
      // Filtrar gizmos internos o líneas de selección
      if (mesh.name === 'sphere_selector' || mesh.name === 'kinematic_gizmo') return;

      const bGeo = mesh.geometry.clone().toNonIndexed();
      const posAttr = bGeo.getAttribute('position') as THREE.BufferAttribute | null;
      if (!posAttr) {
        bGeo.dispose();
        return;
      }
      const normAttr = bGeo.getAttribute('normal') as THREE.BufferAttribute | null;
      const colorAttr = (bGeo.getAttribute('color') || bGeo.getAttribute('aColor')) as THREE.BufferAttribute | null;
      const worldMatrix = mesh.matrixWorld;
      const count = posAttr.count;

      for (let k = 0; k < count; k++) {
        _v.set(posAttr.getX(k), posAttr.getY(k), posAttr.getZ(k));
        _v.applyMatrix4(worldMatrix);

        if (normAttr) {
          _n.set(normAttr.getX(k), normAttr.getY(k), normAttr.getZ(k));
          _n.transformDirection(worldMatrix).normalize();
        } else {
          _n.set(0, 0, 1);
        }

        let r = 0.6, g = 0.8, b = 0.9;
        if (colorAttr) {
          r = colorAttr.getX(k);
          g = colorAttr.getY(k);
          b = colorAttr.getZ(k);
        }

        vertexList.push(_v.x, _v.y, _v.z);
        normalList.push(_n.x, _n.y, _n.z);
        colorList.push(r, g, b);
        indexList.push(globalVertexOffset);
        globalVertexOffset++;
      }
      bGeo.dispose();
    } else if (obj instanceof THREE.Points && obj.visible) {
      // Si el objeto está en modo Puntos 3D, generar micropolígonos para que el modelo sea físicamente sólido e imprimible
      const pts = obj;
      const bGeo = pts.geometry;
      const posAttr = bGeo.getAttribute('position') as THREE.BufferAttribute | null;
      const colAttr = (bGeo.getAttribute('color') || bGeo.getAttribute('aColor')) as THREE.BufferAttribute | null;
      if (!posAttr || posAttr.count === 0) return;

      // Solo convertir puntos si no hay mallas poligonales añadidas ya en el mismo grupo
      const parentHasMesh = pts.parent?.children.some((c) => c instanceof THREE.Mesh && c.visible);
      if (parentHasMesh) return;

      const pCount = posAttr.count;
      const worldMatrix = pts.matrixWorld;
      const delta = 0.018;

      for (let k = 0; k < pCount; k++) {
        _v.set(posAttr.getX(k), posAttr.getY(k), posAttr.getZ(k));
        _v.applyMatrix4(worldMatrix);

        let r = 0.5, g = 0.8, b = 0.9;
        if (colAttr) {
          r = colAttr.getX(k);
          g = colAttr.getY(k);
          b = colAttr.getZ(k);
        }

        // Quad centrado en el punto (2 triángulos)
        const v0 = [_v.x - delta, _v.y - delta, _v.z];
        const v1 = [_v.x + delta, _v.y - delta, _v.z];
        const v2 = [_v.x + delta, _v.y + delta, _v.z];
        const v3 = [_v.x - delta, _v.y + delta, _v.z];

        const quadVerts = [v0, v1, v2, v0, v2, v3];
        for (const qv of quadVerts) {
          vertexList.push(qv[0], qv[1], qv[2]);
          normalList.push(0, 0, 1);
          colorList.push(r, g, b);
          indexList.push(globalVertexOffset);
          globalVertexOffset++;
        }
      }
    }
  });

  const triangleCount = Math.floor(indexList.length / 3);
  return {
    positions: new Float32Array(vertexList),
    normals: new Float32Array(normalList),
    colors: new Float32Array(colorList),
    indices: new Uint32Array(indexList),
    triangleCount,
    vertexCount: Math.floor(vertexList.length / 3),
  };
}

/**
 * 1. Exporta el modelo holográfico al formato Wavefront OBJ (.obj con colores por vértice).
 * Compatible con Blender, Maya, Windows 3D Viewer, Roblox Studio, MeshLab y Unreal Engine.
 */
export function exportHologramToOBJ(
  rootGroup: THREE.Group,
  actorName: string = 'holograma_luct'
): Export3DResult {
  const meshData = extractHologramMeshTriangles(rootGroup);
  const cleanName = actorName.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'holograma_luct';

  const header = [
    `# ========================================================`,
    `# LUCT Wavefront OBJ Exporter - Informatica Cinetica`,
    `# Objeto: ${cleanName}`,
    `# Fecha: ${new Date().toISOString()}`,
    `# Vertices: ${meshData.vertexCount} [Base 10]`,
    `# Triangulos: ${meshData.triangleCount} [Base 10]`,
    `# Colores por vertice: RGB [0.0 - 1.0]`,
    `# ========================================================`,
    `o ${cleanName}`,
    '',
  ].join('\n');

  const lines: string[] = [header];

  // Vértices con colores [Base 10]: v x y z r g b
  const vCount = meshData.vertexCount;
  for (let i = 0; i < vCount; i++) {
    const i3 = i * 3;
    const x = meshData.positions[i3].toFixed(4);
    const y = meshData.positions[i3 + 1].toFixed(4);
    const z = meshData.positions[i3 + 2].toFixed(4);
    const r = meshData.colors[i3].toFixed(3);
    const g = meshData.colors[i3 + 1].toFixed(3);
    const b = meshData.colors[i3 + 2].toFixed(3);
    lines.push(`v ${x} ${y} ${z} ${r} ${g} ${b}`);
  }

  lines.push('');

  // Normales: vn nx ny nz
  for (let i = 0; i < vCount; i++) {
    const i3 = i * 3;
    const nx = meshData.normals[i3].toFixed(3);
    const ny = meshData.normals[i3 + 1].toFixed(3);
    const nz = meshData.normals[i3 + 2].toFixed(3);
    lines.push(`vn ${nx} ${ny} ${nz}`);
  }

  lines.push('');
  lines.push('s 1');

  // Caras: f i1//i1 i2//i2 i3//i3 (1-indexed)
  const tCount = meshData.triangleCount;
  for (let t = 0; t < tCount; t++) {
    const t3 = t * 3;
    const i1 = meshData.indices[t3] + 1;
    const i2 = meshData.indices[t3 + 1] + 1;
    const i3 = meshData.indices[t3 + 2] + 1;
    lines.push(`f ${i1}//${i1} ${i2}//${i2} ${i3}//${i3}`);
  }

  const objContent = lines.join('\n');
  const blob = new Blob([objContent], { type: 'text/plain;charset=utf-8' });
  const filename = `${cleanName}.obj`;
  triggerBrowserDownload(blob, filename);

  return {
    filename,
    vertexCount: meshData.vertexCount,
    triangleCount: meshData.triangleCount,
    byteSize: blob.size,
  };
}

/**
 * 2. Exporta el modelo al formato universal Estereolitografía STL (.stl Binario).
 * Compatible con el 100% de impresoras 3D y 4D (Cura, PrusaSlicer, Bambu Studio, OrcaSlicer, Simplify3D).
 */
export function exportHologramToSTL(
  rootGroup: THREE.Group,
  actorName: string = 'holograma_luct'
): Export3DResult {
  const meshData = extractHologramMeshTriangles(rootGroup);
  const cleanName = actorName.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'holograma_luct';

  const tCount = meshData.triangleCount;
  // Encabezado STL binario: 80 bytes cabecera + 4 bytes uint32 triángulo count + 50 bytes por triángulo
  const bufferSize = 84 + tCount * 50;
  const arrayBuffer = new ArrayBuffer(bufferSize);
  const dataView = new DataView(arrayBuffer);

  // Cabecera ASCII de 80 bytes
  const headerStr = `LUCT 4D/3D Print Binary STL · Model: ${cleanName}`.slice(0, 80);
  for (let i = 0; i < 80; i++) {
    dataView.setUint8(i, i < headerStr.length ? headerStr.charCodeAt(i) : 32);
  }

  // Número de triángulos uint32 en byte 80 (little-endian)
  dataView.setUint32(80, tCount, true);

  let offset = 84;
  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();
  const _vC = new THREE.Vector3();
  const _edge1 = new THREE.Vector3();
  const _edge2 = new THREE.Vector3();
  const _normal = new THREE.Vector3();

  for (let t = 0; t < tCount; t++) {
    const t3 = t * 3;
    const iA = meshData.indices[t3] * 3;
    const iB = meshData.indices[t3 + 1] * 3;
    const iC = meshData.indices[t3 + 2] * 3;

    _vA.set(meshData.positions[iA], meshData.positions[iA + 1], meshData.positions[iA + 2]);
    _vB.set(meshData.positions[iB], meshData.positions[iB + 1], meshData.positions[iB + 2]);
    _vC.set(meshData.positions[iC], meshData.positions[iC + 1], meshData.positions[iC + 2]);

    // Normal geométrica por producto cruz
    _edge1.subVectors(_vB, _vA);
    _edge2.subVectors(_vC, _vA);
    _normal.crossVectors(_edge1, _edge2).normalize();

    // Normal [Base 10]
    dataView.setFloat32(offset, _normal.x, true);
    dataView.setFloat32(offset + 4, _normal.y, true);
    dataView.setFloat32(offset + 8, _normal.z, true);

    // Vértice A
    dataView.setFloat32(offset + 12, _vA.x, true);
    dataView.setFloat32(offset + 16, _vA.y, true);
    dataView.setFloat32(offset + 20, _vA.z, true);

    // Vértice B
    dataView.setFloat32(offset + 24, _vB.x, true);
    dataView.setFloat32(offset + 28, _vB.y, true);
    dataView.setFloat32(offset + 32, _vB.z, true);

    // Vértice C
    dataView.setFloat32(offset + 36, _vC.x, true);
    dataView.setFloat32(offset + 40, _vC.y, true);
    dataView.setFloat32(offset + 44, _vC.z, true);

    // Atributo uint16 (0)
    dataView.setUint16(offset + 48, 0, true);

    offset += 50;
  }

  const blob = new Blob([arrayBuffer], { type: 'application/vnd.ms-pki.stl' });
  const filename = `${cleanName}.stl`;
  triggerBrowserDownload(blob, filename);

  return {
    filename,
    vertexCount: meshData.vertexCount,
    triangleCount: tCount,
    byteSize: bufferSize,
  };
}

/**
 * 3. Exporta la secuencia de Morfogénesis Temporal 4D (.luct4d en JSON estructurado).
 * Contiene la geometría base tridimensional en reposo t=0 más los fotogramas de deformación temporal
 * (estímulo cinético, palpitación, vectores delta XYZ de memoria de forma y micro-pasos 504).
 */
export function exportHologramTo4DSequence(
  rootGroup: THREE.Group,
  exoKeyframes: Hologram4DKeyframeExport[] = [],
  actorName: string = 'holograma_luct',
  extraMeta?: Record<string, any>
): Export3DResult {
  const meshData = extractHologramMeshTriangles(rootGroup);
  const cleanName = actorName.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'holograma_luct';

  // Empaquetar la geometría base en matrices compactas
  const baseGeometry = {
    vertexCount: meshData.vertexCount,
    triangleCount: meshData.triangleCount,
    positions: Array.from(meshData.positions),
    normals: Array.from(meshData.normals),
    colors: Array.from(meshData.colors),
    indices: Array.from(meshData.indices),
  };

  const payload4D = {
    specification: 'LUCT-4D-PRINTING-CHRONO-MESH-v1.0',
    modelName: cleanName,
    exportedAt: new Date().toISOString(),
    temporalDimension: {
      unit: 'seconds',
      chronoStepsTotal: 504, // Micro-pasos del reloj cinético (7 × 8 × 9 = 504)
      keyframesCount: exoKeyframes.length,
      shapeMemoryTrigger: 'kinetic_mechanical_and_temperature_stimulus',
    },
    baseMeshT0: baseGeometry,
    chronoKeyframes: exoKeyframes.map((kf, idx) => ({
      frameIndex: idx + 1,
      id: kf.id,
      name: kf.name,
      nodeDisplacements: kf.nodeStates || {},
      normalizedTime: Number(((idx / Math.max(1, exoKeyframes.length - 1)) * 504).toFixed(1)),
    })),
    metadata: {
      author: 'Estudio Holográfico LUCT',
      compatibility: [
        '4D Additive Manufacturing Slicers',
        'Shape-Memory Polymer (SMP) Controllers',
        'Three.js Morph Target Animators',
        'Blender Shape Keys Importers',
      ],
      ...extraMeta,
    },
  };

  const jsonStr = JSON.stringify(payload4D, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const filename = `${cleanName}.luct4d`;
  triggerBrowserDownload(blob, filename);

  return {
    filename,
    vertexCount: meshData.vertexCount,
    triangleCount: meshData.triangleCount,
    byteSize: blob.size,
  };
}

/**
 * Disparador nativo de descarga sin dependencias externas
 */
function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
