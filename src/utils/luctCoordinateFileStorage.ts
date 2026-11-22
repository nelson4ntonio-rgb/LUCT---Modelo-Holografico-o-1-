/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * LUCT Coordinate File Storage & Session Isolation Engine
 * Permite guardar y cargar coordenadas (X, Y, Z, rotación, escala, nodos, capas)
 * en archivos locales .luct / .json garantizando privacidad absoluta del usuario
 * y eliminando residuos entre sesiones.
 */

export interface LuctCoordinatePackage {
  format: 'LUCT_COORDINATE_FILE_V1';
  sourceModule: 'photo3d' | 'npc_factory' | 'stage' | 'sandbox3d';
  title: string;
  savedAt: string;
  coordinates: Record<string, any>;
  settings?: Record<string, any>;
}

/**
 * Descarga directamente al disco del usuario un archivo de coordenadas (.luct)
 * No usa servidores ni base de datos: 100% privado en el equipo local.
 */
export function downloadLuctCoordinateFile(
  filename: string,
  sourceModule: LuctCoordinatePackage['sourceModule'],
  title: string,
  coordinates: Record<string, any>,
  settings?: Record<string, any>
): void {
  const payload: LuctCoordinatePackage = {
    format: 'LUCT_COORDINATE_FILE_V1',
    sourceModule,
    title,
    savedAt: new Date().toISOString(),
    coordinates,
    settings,
  };

  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = filename.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  a.href = url;
  a.download = `${safeName || 'coordenadas_luct'}.luct`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Lee y valida un archivo .luct o .json seleccionado por el usuario.
 */
export async function readLuctCoordinateFile(file: File): Promise<LuctCoordinatePackage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object') {
          // Si es formato LUCT directo
          if (parsed.format === 'LUCT_COORDINATE_FILE_V1' && parsed.coordinates) {
            resolve(parsed as LuctCoordinatePackage);
            return;
          }
          // Compatibilidad con guardados .sav de estudio previo
          if (parsed.magic === 'LUCT_STUDIO_SAVE_V1') {
            resolve({
              format: 'LUCT_COORDINATE_FILE_V1',
              sourceModule: 'photo3d',
              title: parsed.actorName || 'Holograma Importado',
              savedAt: parsed.savedAt || new Date().toISOString(),
              coordinates: {
                layers: parsed.layers || [],
                exoNodes: parsed.exoNodes || [],
                exoKeyframes: parsed.exoKeyframes || [],
                sparseEditsByLayer: parsed.sparseEditsByLayer || {},
              },
              settings: parsed.settings,
            });
            return;
          }
          // Objeto genérico de coordenadas
          resolve({
            format: 'LUCT_COORDINATE_FILE_V1',
            sourceModule: 'photo3d',
            title: file.name.replace(/\.[^/.]+$/, ''),
            savedAt: new Date().toISOString(),
            coordinates: parsed,
          });
        } else {
          reject(new Error('El archivo no contiene un JSON de coordenadas válido.'));
        }
      } catch (err) {
        reject(new Error('No se pudo leer el archivo: formato no compatible.'));
      }
    };
    reader.onerror = () => reject(new Error('Error de lectura de archivo.'));
    reader.readAsText(file);
  });
}

/**
 * Limpia todos los residuos y cachés locales del navegador para volver
 * al estado de fábrica 100% en blanco.
 */
export function purgeAllSessionResidues(): void {
  try {
    const keysToRemove = [
      'luct_stage_actors_v1',
      'luct_stage_shots_v1',
      'luct_stage_commands_v1',
      'luct_invariant_voxels_v1',
      'luct_actor_erase_counts_v1',
      'hologram_actors_v1',
      'hologram_custom_multi_presets_v1',
      'hologram_saved_memory_orbs_v1',
      'luct_ecosystem_secondary_cells_v1',
      'luct_bot_learned_verbs_v1',
    ];
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    window.dispatchEvent(new CustomEvent('luct_stage_actors_updated', { detail: [] }));
    window.dispatchEvent(new CustomEvent('luct_invariant_voxels_updated', { detail: [] }));
    window.dispatchEvent(new CustomEvent('luct_ecosystem_cells_updated', { detail: [] }));
  } catch (e) {
    console.warn('Error purgando residuos locales:', e);
  }
}
