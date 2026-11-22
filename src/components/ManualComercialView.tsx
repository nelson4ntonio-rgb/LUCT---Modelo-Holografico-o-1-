/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * HOJA 02: MANUAL DE USO DE LOS MÓDULOS COMERCIALES PRINCIPALES
 * Guía operativa paso a paso sin exceso de jerga ni exposición de fórmulas privadas.
 * Posiciona el Estudio Holográfico 3D como Producto Primario de demostración.
 */

import React, { useState } from 'react';
import {
  BookOpen,
  Sparkles,
  Zap,
  Activity,
  Scan,
  Database,
  ArrowRight,
  CheckCircle2,
  Layers,
  MousePointerClick,
  Play,
  Box,
} from 'lucide-react';
import { NavTab } from './Header';

interface ManualComercialViewProps {
  onNavigateTab: (tab: NavTab) => void;
}

type ManualSectionId = 'holograma' | 'conway' | 'enjambre' | 'poligonos' | 'compresion';

export const ManualComercialView: React.FC<ManualComercialViewProps> = ({ onNavigateTab }) => {
  const [activeGuide, setActiveGuide] = useState<ManualSectionId>('holograma');

  return (
    <div className="space-y-6 pb-10">
      {/* Cabecera del Manual */}
      <div className="rounded-2xl bg-slate-900 text-white border border-slate-800 p-6 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-mono font-bold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>HOJA 02 · MANUAL DE USO RÁPIDO PARA DEMOSTRACIÓN</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">
            Guía Práctica de los Módulos Principales (Holograma 3D como Producto Primario)
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Selecciona cualquiera de los 5 módulos principales para ver en 4 pasos exactos cómo operarlo, qué botones
            utilizar y cómo comprobar su ventaja técnica en vivo.
          </p>
        </div>

        <button
          onClick={() => onNavigateTab('photo3d')}
          className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-2 shrink-0 cursor-pointer transition-colors shadow"
        >
          <Sparkles className="w-4 h-4" />
          <span>Ir Directo al Estudio Holográfico 3D</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Selector de Módulo del Manual */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 font-mono text-xs">
        <button
          onClick={() => setActiveGuide('holograma')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeGuide === 'holograma'
              ? 'bg-cyan-950 text-white border-cyan-500 shadow-md ring-2 ring-cyan-500/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold text-amber-400 uppercase">★ 1. Producto Primario</span>
          <span className="font-bold text-xs">Estudio Holográfico 3D &amp; Exoesqueleto</span>
        </button>

        <button
          onClick={() => setActiveGuide('conway')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeGuide === 'conway'
              ? 'bg-emerald-950 text-white border-emerald-500 shadow-md ring-2 ring-emerald-500/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold text-emerald-500 uppercase">2. Eficiencia CPU</span>
          <span className="font-bold text-xs">Autómata LUCT vs. Conway</span>
        </button>

        <button
          onClick={() => setActiveGuide('enjambre')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeGuide === 'enjambre'
              ? 'bg-amber-950 text-white border-amber-500 shadow-md ring-2 ring-amber-500/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold text-amber-500 uppercase">3. Multi-Agente</span>
          <span className="font-bold text-xs">Enjambre Autónomo Multi-Agente</span>
        </button>

        <button
          onClick={() => setActiveGuide('poligonos')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeGuide === 'poligonos'
              ? 'bg-purple-950 text-white border-purple-500 shadow-md ring-2 ring-purple-500/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold text-purple-500 uppercase">4. Percepción</span>
          <span className="font-bold text-xs">Lector de Polígonos &amp; Frases</span>
        </button>

        <button
          onClick={() => setActiveGuide('compresion')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeGuide === 'compresion'
              ? 'bg-slate-900 text-white border-cyan-500 shadow-md ring-2 ring-cyan-500/30'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold text-cyan-500 uppercase">5. Big Data 9B</span>
          <span className="font-bold text-xs">Compresión 29,000 : 1</span>
        </button>
      </div>

      {/* CONTENIDO DEL MANUAL SEGÚN MÓDULO ACTIVO */}
      {activeGuide === 'holograma' && (
        <div className="rounded-2xl bg-white border-2 border-cyan-500 p-6 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono font-extrabold text-[11px]">
                ★ PRODUCTO PRIMARIO · DEMOSTRACIÓN PRINCIPAL
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                1. Estudio Holográfico 3D, Exoesqueleto por Selección (A → B) y Mesa de Trabajo
              </h2>
              <p className="text-xs text-slate-600">
                Crea hologramas volumétricos limpios, únelos por capas y articúlalos con un esqueleto invisible de 9 huesos.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onNavigateTab('photo3d')}
                className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow"
              >
                <span>Abrir Estudio Holográfico 3D</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigateTab('stage')}
                className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-mono font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Box className="w-3.5 h-3.5" />
                <span>Mesa Multi-Holograma</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-cyan-800 text-sm">
                PASO 1 · Cargar Preset Poligonal o Subir Imagen
              </div>
              <p className="text-slate-700 leading-relaxed">
                En la barra superior del Estudio Holográfico tienes dos botones rápidos de demostración inmediata:{' '}
                <strong className="font-mono text-cyan-700">🪼 Preset Medusa Poligonal</strong> (carga una medusa 3D con
                facetas poligonales y animación automática) y{' '}
                <strong className="font-mono text-amber-700">🪲 Preset Escarabajo</strong>. También puedes abrir{' '}
                <strong>1. Capas &amp; Lienzo</strong> para subir cualquier foto (PNG/JPG) o apilar hasta 4 capas (ej.
                chasis, puertas y ruedas de un vehículo por separado).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-cyan-800 text-sm">
                PASO 2 · Colocar Nodos y Conectar Selección A → Selección B
              </div>
              <p className="text-slate-700 leading-relaxed">
                Para armar un exoesqueleto personalizado desde cero:
              </p>
              <ul className="space-y-1 text-slate-700 font-mono text-[11px]">
                <li>• Pulsa <strong>📍 +Nodo (A→Nuevo)</strong> y haz clic sobre el holograma para colocar nodos en cadena.</li>
                <li>• Para unir dos nodos existentes, activa <strong>🔗 Conectar A → B</strong> y haz clic primero en el <strong>Nodo A</strong> y luego en el <strong>Nodo B</strong> (o elígelos en los selectores <em>Selección A</em> y <em>Selección B</em> de la barra).</li>
                <li>• Los polígonos situados entre A y B quedan vinculados automáticamente al hueso que los une.</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-cyan-800 text-sm">
                PASO 3 · Articulación Cinemática y Grabación de Fotogramas
              </div>
              <p className="text-slate-700 leading-relaxed">
                Activa la herramienta <strong className="font-mono text-amber-700">⛄ Mover Articulación</strong> y arrastra
                cualquier nodo en el visor 3D. Con la casilla <strong>Arrastrar A+Hijos</strong> activa, al mover un
                nodo padre se desplazan solidariamente todos los nodos hijos conectados a él. En el menú{' '}
                <strong>2. Exoesqueleto A→B</strong> puedes capturar poses en el ciclo de 504 pasos y pulsar{' '}
                <strong>Reproducir Ciclo</strong> para ver el movimiento en cámara fluida.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-cyan-800 text-sm">
                PASO 4 · Editar Píxeles y Enviar a la Mesa de Trabajo
              </div>
              <p className="text-slate-700 leading-relaxed">
                Usa <strong>✋ Mover Píxeles</strong>, <strong>🧹 Borrar</strong> y los botones <strong>↶ Deshacer / ↷ Rehacer</strong>{' '}
                para limpiar o reacomodar detalles del holograma. Cuando el modelo esté listo, abre el menú{' '}
                <strong>4. Guardar</strong> y envíalo a la <strong>Mesa de Trabajo (Hoja 07)</strong> para combinar
                varios hologramas en un mismo escenario espacial.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeGuide === 'conway' && (
        <div className="rounded-2xl bg-white border-2 border-emerald-500 p-6 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-mono font-bold text-[11px]">
                MÓDULO 2 · PRUEBA DE EFICIENCIA DE PROCESADOR Y MEMORIA
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                2. Autómata Celular LUCT O(1) vs. Juego de la Vida de Conway
              </h2>
              <p className="text-xs text-slate-600">
                Cómo demostrar frente a un evaluador técnico la ganancia de velocidad en hardware y software.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('conway')}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow shrink-0"
            >
              <span>Abrir Benchmark Conway vs LUCT</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-emerald-800 text-sm">1. Elegir Patrón y Tamaño</div>
              <p className="text-slate-700">
                Selecciona uno de los patrones de prueba (ej. <em>Cañón de Planeadores de Gosper</em> o{' '}
                <em>Pulsar 504</em>) y la resolución de rejilla (desde 36×36 hasta 144×144 celdas).
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-emerald-800 text-sm">2. Ejecutar Ráfaga Benchmark</div>
              <p className="text-slate-700">
                Pulsa <strong>⚡ Ejecutar Benchmark (504 Generaciones)</strong>. El sistema corre en paralelo el motor
                tradicional de Conway y el motor LUCT sobre la misma entrada exacta.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-emerald-800 text-sm">3. Leer Métricas de Ahorro</div>
              <p className="text-slate-700">
                Verifica en la tabla inferior la reducción a <strong>0 saltos condicionales por celda</strong>, las
                celdas vacías omitidas en tiempo constante y el factor de aceleración obtenido.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeGuide === 'enjambre' && (
        <div className="rounded-2xl bg-white border-2 border-amber-500 p-6 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-bold text-[11px]">
                MÓDULO 3 · COORDINACIÓN AUTÓNOMA DE AGENTES
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                3. Simulador de Enjambre Autónomo Multi-Agente
              </h2>
              <p className="text-xs text-slate-600">
                Demostración de logística distribuida, polinización/riego autónomo y equilibrio de energía sin servidor central.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('resonancia')}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow shrink-0"
            >
              <span>Abrir Enjambre Multi-Agente</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-amber-900 text-sm">1. Inyectar Agentes y Nodos</div>
              <p className="text-slate-700">
                Usa los botones <strong>+ Añadir Abeja</strong> y <strong>+ Añadir Flor</strong> para escalar el
                enjambre en tiempo real y observar cómo se reparten las rutas sin chocar ni saturar una misma fuente.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-amber-900 text-sm">2. Simular Déficit / Estrés</div>
              <p className="text-slate-700">
                Haz clic sobre cualquier nodo/flor del lienzo y pulsa <strong>Deshidratar Flor</strong> para provocar
                una urgencia local; verás cómo el enjambre redirige unidades automáticamente para estabilizarla.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-amber-900 text-sm">3. Monitorear Equilibrio</div>
              <p className="text-slate-700">
                Revisa la barra de proporción energética para comprobar cómo la bóveda central y las reservas se
                mantienen equilibradas con cálculo entero ligero.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeGuide === 'poligonos' && (
        <div className="rounded-2xl bg-white border-2 border-purple-500 p-6 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded bg-purple-100 text-purple-900 font-mono font-bold text-[11px]">
                MÓDULO 4 · VISIÓN GEOMÉTRICA Y EMPAQUETADO CONTEXTUAL
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                4. Lector de Polígonos &amp; Empaquetado de Frases por Bloques
              </h2>
              <p className="text-xs text-slate-600">
                Segmentación de siluetas en polígonos y asociación de contextos mediante palabras empaquetadas como números.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('vision')}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow shrink-0"
            >
              <span>Abrir Lector de Polígonos</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-purple-900 text-sm">1. Escanear Escena o Imagen</div>
              <p className="text-slate-700">
                Elige una escena de prueba o sube una fotografía para que el detector extraiga los polígonos y vértices
                principales de cada objeto en milisegundos.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-purple-900 text-sm">2. Empaquetar Palabras y Contexto</div>
              <p className="text-slate-700">
                Escribe una oración o consulta (ej. <em>&quot;el niño está en el parque&quot;</em> o reemplaza el sujeto
                en la <strong>Prueba Espejo</strong>) para ver cómo cada palabra se empaqueta en su código ASCII y se
                vincula a la célula de oración.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-purple-900 text-sm">3. Consultar Memoria Asociativa</div>
              <p className="text-slate-700">
                Comprueba cómo el sistema distingue qué objetos pertenecen al contexto activo y cuáles son
                reemplazos externos sin necesidad de entrenar redes neuronales costosas.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeGuide === 'compresion' && (
        <div className="rounded-2xl bg-white border-2 border-cyan-600 p-6 shadow-md space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="px-2.5 py-0.5 rounded bg-cyan-100 text-cyan-900 font-mono font-bold text-[11px]">
                MÓDULO 5 · COMPRESIÓN ESPACIAL Y CONSULTAS O(1)
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                5. Tablas Celulares O(1) &amp; Cubo de 9 Bytes (Relación 29,000 : 1)
              </h2>
              <p className="text-xs text-slate-600">
                Almacenamiento y consulta instantánea de grandes volúmenes de registros en bloques de 9 bytes.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('bigdata')}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow shrink-0"
            >
              <span>Abrir Compresor 29,000:1</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-slate-900 text-sm">1. Generar o Inyectar Registros</div>
              <p className="text-slate-700">
                Ingresa una semilla o filtra por coordenadas del cubo 3D para reconstruir filas completas de datos en
                tiempo constante O(1).
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-slate-900 text-sm">2. Filtrar sin JOINs</div>
              <p className="text-slate-700">
                Filtra por sector o resonancia y observa cómo el agente lector localiza los bloques directamente por su
                posición espacial sin recorrer toda la tabla.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-mono font-bold text-slate-900 text-sm">3. Verificar Ahorro 29,000:1</div>
              <p className="text-slate-700">
                Inspecciona el comparador de bytes en pantalla: 261,000 bytes de estructura tradicional reducidos a una
                palabra compacta de 9 bytes (72 bits).
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
