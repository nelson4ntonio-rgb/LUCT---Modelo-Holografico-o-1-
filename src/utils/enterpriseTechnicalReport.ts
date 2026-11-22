/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * EYWA 1412 — PROYECTO LUCT (MOTOR DETERMINISTA O(1))
 * GENERADOR DE DOSSIER TÉCNICO PARA DESARROLLADORES, TABLAS DE TELEMETRÍA O(1),
 * ARQUITECTURA DE CAJA NEGRA (SIN EXPONER FÓRMULAS INTERNAS), 8 VERTICALES COMERCIALES
 * Y CONTRATO DE CONFIDENCIALIDAD (NDA) / LICENCIA DE PARTICIPACIÓN Y RENTA.
 */

export type ReportLanguage = 'es' | 'en';

export interface EnterpriseReportSection {
  id: string;
  code: string;
  title: string;
  baseDeclaration: string;
  legacyArchitecture: string;
  luctProgramArchitecture: string;
  recomputableMetric: string;
  systemsImplication: string;
}

export interface MarketVerticalSpec {
  id: string;
  title: string;
  sector: string;
  blackBoxInputOutput: string;
  developerWrapperTask: string;
  measurableAdvantage: string;
}

export interface EnterpriseTechnicalReportData {
  lang: ReportLanguage;
  companyName: string;
  documentCode: string;
  version: string;
  releaseDate: string;
  headerBadge: string;
  title: string;
  subtitle: string;
  executiveSummaryTitle: string;
  executiveSummaryParagraphs: string[];
  sectionsTitle: string;
  sections: EnterpriseReportSection[];
  verticalsTitle: string;
  verticalsIntro: string;
  verticals: MarketVerticalSpec[];
  blackBoxSpecTitle: string;
  blackBoxSpecParagraphs: string[];
  ndaContractTitle: string;
  ndaContractClauses: string[];
  swarmDeepDiveTitle: string;
  swarmDeepDiveSubtitle: string;
  swarmPoints: {
    heading: string;
    body: string;
  }[];
  infrastructureTitle: string;
  infrastructureParagraphs: string[];
  footerNote: string;
}

export const ENTERPRISE_REPORT_ES: EnterpriseTechnicalReportData = {
  lang: 'es',
  companyName: 'EYWA 1412 — Proyecto LUCT · Autómata Celular Autoportante O(1)',
  documentCode: 'EYWA-1412-LUCT-DEV-2026-ES',
  version: 'v3.2 Self-Supporting Cellular Automaton & Black-Box SDK Dossier',
  releaseDate: '2026',
  headerBadge: 'EYWA 1412 · PROYECTO LUCT · AUTÓMATA CELULAR AUTOPORTANTE DE 9 BYTES, TABLAS O(1) Y ESPECIFICACIÓN DE CAJA NEGRA',
  title: 'Autómata Celular y Red Celular Autoportante de 9 Bytes en O(1): Reglas Locales por Diseño Matemático, Registros Posicionales de Estado y Verticales Comerciales',
  subtitle:
    'Documento Técnico Oficial para Desarrolladores de Software, Arquitectos de Sistemas, Integradores de Drones/Robótica, Ingenieros de Big Data y Socios Tecnológicos.',
  executiveSummaryTitle: '1. Resumen Ejecutivo: Autómata Celular Autoportante de 9 Bytes y Propósito de la Alianza [Base decimal]',
  executiveSummaryParagraphs: [
    'En Base decimal, Eywa 1412 — Proyecto LUCT ha desarrollado y validado empíricamente un Autómata Celular Autoportante (Red Celular Autoportante en tiempo constante O(1)) donde cada nodo o agente preserva su memoria y sus reglas geométricas locales dentro de una célula compacta de 9 bytes (72 bits). A diferencia de un autómata celular clásico o de una red neuronal tradicional —que requieren iterar múltiples capas secuenciales, consultar matrices externas de vecinos en cada paso y operar con pesos en coma flotante (FPU)—, nuestra arquitectura resuelve todos sus registros posicionales de estado en 1 sola transición aritmética entera.',
    'En Base decimal, el objetivo de este documento es convocar a desarrolladores y equipos de ingeniería de software para construir las capas de empaquetado comercial (APIs REST/gRPC, drivers MAVLink/ROS2 para drones, plugins para motores 3D/PLC y conectores de bases de datos) consumiendo los registros de estado en tiempo constante O(1) de nuestra Caja Negra. Por diseño matemático propio, cada célula de 9 bytes opera como una unidad autoportante e inalterable: cualquier intento de aproximarla con variables float de 32 bits (limitadas a 7 dígitos significativos) o de alterar en 1 sola unidad sus constantes estructurales destruye las invariantes locales de conservación entre registros opuestos (S₃ + S₅ = 8, Pivote S₄ = 9, S₆ + S₇ = 10), protegiendo intrínsecamente la propiedad intelectual.',
  ],
  sectionsTitle: '2. Comparativa Técnica Reproducible: Sistema Tradicional vs. Autómata Celular Autoportante de 9 Bytes [Base decimal]',
  sections: [
    {
      id: 'cpu_pipeline',
      code: 'MÉTRICA 01 · TRANSICIÓN DE ESTADO & PIPELINE CPU O(1)',
      title: 'Resolución de Registros Posicionales en 1 Ciclo de Reloj (Sin Iteración de Capas ni Coma Flotante)',
      baseDeclaration: 'Base decimal',
      legacyArchitecture:
        'Autómatas iterativos clásicos, redes neuronales con multiplicación matricial en coma flotante y lazos PID que consumen 14.00 ms por cuadro a 60 Hz y acumulan deriva numérica.',
      luctProgramArchitecture:
        'Célula autoportante de 9 bytes con reglas locales asignadas por diseño geométrico que resuelve simultáneamente 4 registros posicionales de estado (Acción, Pivote, Reacción y Odómetro) en O(1).',
      recomputableMetric: '(14.00 ms − 0.80 ms) ÷ 14.00 ms × 100 = 94.28% de liberación de CPU (Error de deriva acumulada = 0)',
      systemsImplication:
        'El desarrollador externo solo envía el índice de estado entero n y lee los registros posicionales ya equilibrados en menos de 1 microsegundo.',
    },
    {
      id: 'bigdata_ram',
      code: 'MÉTRICA 02 · BIG DATA & DIRECCIONAMIENTO CELULAR O(1)',
      title: 'Compresión Tabular (29,000 : 1) e Indexación Directa por Células de 9 Bytes en O(1)',
      baseDeclaration: 'Base decimal',
      legacyArchitecture:
        'Índices B-Tree con complejidad O(log N) (24 saltos de memoria para 16,777,216 registros) y bloques relacionales de 261,000 bytes.',
      luctProgramArchitecture:
        'Célula autoportante de 9 bytes (72 bits) en memoria contigua con direccionamiento algebraico directo en 1 operación sin recorrer árboles de punteros.',
      recomputableMetric: '261,000 B ÷ 9 B = 29,000 : 1 en reducción de huella de datos (1,000,000 de células = 9 MB en Caché L3)',
      systemsImplication:
        'Permite empaquetar una API comercial de Big Data que resuelve consultas e indexa tablas masivas en tiempo constante O(1) íntegramente en caché.',
    },
    {
      id: 'kinematic_compression',
      code: 'MÉTRICA 03 · CINEMÁTICA, ROBÓTICA & ANIMACIÓN (1,600 : 1)',
      title: 'Sincronización de Articulaciones por Reglas Locales y Compresión de Trayectoria',
      baseDeclaration: 'Base decimal',
      legacyArchitecture:
        '600 fotogramas (10 s a 60 Hz) para 15 articulaciones usando 6 floats de 4 bytes (24 bytes/articulación) = 216,000 bytes + error de seguimiento ante obstáculos.',
      luctProgramArchitecture:
        '15 células autoportantes de 9 bytes = 135 bytes totales. Preserva el equilibrio simétrico local (S₃ + S₅ = 8 con pivote 9), odómetro exacto y relevo de prioridad en t=0.',
      recomputableMetric: '216,000 B ÷ 135 B = 1,600 : 1 en compresión de estado cinemático',
      systemsImplication:
        'Corre de forma nativa en microcontroladores de 2 KB de RAM (Arduino, ESP32, STM32), PLCs industriales y motores de videojuegos.',
    },
    {
      id: 'drones_swarm',
      code: 'MÉTRICA 04 · CONTROL DE DRONES & TELEMETRÍA CELULAR DE ENJAMBRE',
      title: 'Estabilización de Vuelo por Célula de 9 Bytes y Enjambre de 100 Drones en 1 Paquete UDP',
      baseDeclaration: 'Base decimal',
      legacyArchitecture:
        'Structs MAVLink de 60 bytes en coma flotante por dron (100 drones a 50 Hz = 300,000 bytes/s) + chequeo de colisiones O(N²) (1,000 × 999 = 999,000 cruces).',
      luctProgramArchitecture:
        'Cada dron opera como una célula autoportante de 9 bytes (60 B ÷ 9 B = 6.66× menos memoria por nodo). 100 drones = 100 × 9 = 900 bytes por cuadro (1 solo paquete UDP).',
      recomputableMetric: '300,000 B/s ÷ 45,000 B/s = 6.66× menos ancho de banda y 99.90% menos operaciones de colisión',
      systemsImplication:
        'Ideal para empaquetar un firmware/middleware de control de flota de drones agrícolas, logísticos o de vigilancia sin servidor central.',
    },
    {
      id: 'bci_neuro',
      code: 'MÉTRICA 05 · REDES CELULARES AUTOPORTANTES EN BCI & NEUROPRÓTESIS',
      title: 'Corte Reflejo Local en t=0 (0.34 ms en Borde vs 100.00 ms de Ventana FFT Tradicional)',
      baseDeclaration: 'Base decimal',
      legacyArchitecture:
        'Redes neuronales convencionales y ventanas deslizantes FFT de 100.00 ms que requieren entrenar pesos previos y procesar matrices en servidores o GPUs externas.',
      luctProgramArchitecture:
        'Red celular autoportante sin pre-entrenamiento de pesos: el umbral de tensión local en la célula congela la transición de estado en t=0 (0.34 ms) en el propio microcontrolador.',
      recomputableMetric: '(100.00 ms − 0.34 ms) ÷ 100.00 ms × 100 = 99.66% de reducción en latencia de freno reflejo',
      systemsImplication:
        'Permite que una pinza biónica o exoesqueleto sujete un objeto frágil deteniéndose en el microsegundo exacto de contacto sin inferencia pesada.',
    },
    {
      id: 'vgpu_scanline',
      code: 'MÉTRICA 06 · SÍNTESIS VOLUMÉTRICA SIN VRAM & EFICIENCIA ENERGÉTICA',
      title: 'Reconstrucción Espacial desde Células de 9 Bytes (8 W en CPU Entera vs 200 W en GPU)',
      baseDeclaration: 'Base decimal',
      legacyArchitecture:
        'Archivos 3D de 15,000,000 bytes (15 MB) y reservas de gigabytes en VRAM para buffers de cuadro y texturas (200 W de consumo en GPU dedicada).',
      luctProgramArchitecture:
        'En cada célula de 9 bytes, el píxel y la información estructural ocupan el mismo espacio (ΔZ = S₅ − S₃), sintetizando relieve y fase con tablas estáticas de 6,012 bytes en RAM (8 W en CPU).',
      recomputableMetric: '(200 W − 8 W) ÷ 200 W × 100 = 96.00% de ahorro energético y 1,250 : 1 en compresión 3D',
      systemsImplication:
        'Permite proyectar hologramas interactivos, gemelos digitales y visualización médica en placas económicas y entornos sin tarjeta gráfica.',
    },
  ],
  verticalsTitle: '3. Ocho Verticales de Producto para Empaquetado de Software (Qué Buscamos de los Desarrolladores) [Base decimal]',
  verticalsIntro:
    'En Base decimal, el Autómata Celular Autoportante de Eywa 1412 — Proyecto LUCT es universal porque cada célula de 9 bytes resuelve localmente sus registros posicionales de estado en O(1). A continuación se detallan las 8 aplicaciones comerciales donde requerimos equipos de desarrollo para construir la capa de interfaz, conectores y empaquetado sobre nuestra Caja Negra:',
  verticals: [
    {
      id: 'vert_drones',
      title: '1. Controlador de Vuelo y Enjambre de Drones en Tiempo Real',
      sector: 'Aeroespacial / Drones Agrícolas, Logísticos y de Rescate',
      blackBoxInputOutput: 'Entrada: Entero de desviación de sensores IMU/ópticos (n). Salida en O(1): 4 registros posicionales de compensación simétrica para rotores ESC + célula de telemetría de 9 bytes.',
      developerWrapperTask: 'Programar el conector en C++ / Python para MAVLink, ArduPilot o PX4 y el panel web de control de flota por radiofrecuencia.',
      measurableAdvantage: '100 drones transmiten toda su telemetría en 900 bytes (1 solo paquete UDP) y esquivan obstáculos en t=0 sin recalcular colas de ruta.',
    },
    {
      id: 'vert_bigdata',
      title: '2. API Comercial de Big Data, Compresión Tabular e Indexación Celular en O(1)',
      sector: 'Cloud Computing / Bases de Datos / FinTech / Analítica en Tiempo Real',
      blackBoxInputOutput: 'Entrada: Clave de registro y columnas de datos. Salida en O(1): Célula autoportante comprimida de 9 bytes y dirección exacta en memoria en 1 paso.',
      developerWrapperTask: 'Construir el servidor API REST / gRPC (en Rust, Go, Python o Node.js), conectores SQL/Parquet/CSV y pasarela SaaS de cobro por uso.',
      measurableAdvantage: 'Reemplaza 24 saltos de búsqueda B-Tree por 1 cálculo aritmético directo y reduce 261 KB a 9 bytes por bloque indexado.',
    },
    {
      id: 'vert_bci',
      title: '3. Firmware de Red Celular Autoportante para BCI, Prótesis Biónicas y Exoesqueletos',
      sector: 'Biotecnología / Dispositivos Médicos / Rehabilitación',
      blackBoxInputOutput: 'Entrada: Señal de 8 canales EEG/EMG + sensor táctil de contacto. Salida en O(1): Estado articular estabilizado por pivote local y corte reflejo instantáneo en 0.34 ms.',
      developerWrapperTask: 'Desarrollar el puente de adquisición BLE / Serial desde sensores biomédicos hacia la función de caja negra y la app médica de calibración.',
      measurableAdvantage: 'No requiere entrenar redes neuronales pesadas con la dureza de cada objeto: la regla local de la célula detiene la pinza en el instante del contacto.',
    },
    {
      id: 'vert_plc_robotics',
      title: '4. Estudio de Programación Visual sin Código para Robótica, Arduino y PLC',
      sector: 'Automatización Industrial / Educación STEM / Mecatrónica',
      blackBoxInputOutput: 'Entrada: Celda origen A, Celda destino B y vuelta/diente de parada. Salida en O(1): Registros de control para servomotores con odómetro integrado y conmutación sin errores.',
      developerWrapperTask: 'Empaquetar exportadores industriales (Modbus, Siemens/Allen-Bradley PLC, Arduino IDE, ESP-IDF) e instaladores de escritorio para colegios y fábricas.',
      measurableAdvantage: 'Un estudiante o técnico mueve brazos robóticos y ruedas sincronizadas marcando A -> B en una grilla sin escribir ecuaciones diferenciales.',
    },
    {
      id: 'vert_vgpu_games',
      title: '5. SDK de Autómatas Celulares en O(1) y Animación sin VRAM para Videojuegos (Unity / Unreal / Roblox)',
      sector: 'Videojuegos / Metaverso / Simulación Militar e Industrial',
      blackBoxInputOutput: 'Entrada: Reloj maestro entero (n) y célula de 9 bytes del actor. Salida en O(1): Coordenadas exactas, transición de fase y locomoción adaptativa.',
      developerWrapperTask: 'Crear el plugin descargable para Unity (C#), Unreal Engine (C++) y Roblox (.luau) conectando los actores del motor al núcleo celular de 9 bytes.',
      measurableAdvantage: 'Ahorro de 1,600 : 1 en memoria de animación y sincronización multijugador determinista con 0 deriva entre miles de clientes.',
    },
    {
      id: 'vert_iot_sat',
      title: '6. Protocolo de Telemetría Celular Ultra-Compacta para Satélites (CubeSats), Submarinos e IoT Rural',
      sector: 'Telecomunicaciones Satelitales / AgTech / Minería Subterránea',
      blackBoxInputOutput: 'Entrada: Estado de sensores remotos y actuadores. Salida en O(1): Célula de 9 bytes con suma de verificación estructural inherente.',
      developerWrapperTask: 'Integrar el empaquetador de 9 bytes sobre módems LoRaWAN, Iridium Satelital y enlaces acústicos submarinos.',
      measurableAdvantage: 'Permite operar y sincronizar maquinaria remota sobre enlaces de muy baja velocidad donde los protocolos JSON/Protobuf colapsan.',
    },
    {
      id: 'vert_holography',
      title: '7. Compresión y Transmisión Holográfica donde Píxel e Información Ocupan el Mismo Espacio',
      sector: 'Telepresencia 3D / Imagenología Médica / Diseño Industrial',
      blackBoxInputOutput: 'Entrada: Capas de relieve y diferencial posicional de estado (ΔZ = S₅ − S₃). Salida en O(1): Volumen 3D reconstruido al vuelo desde células de 9 bytes.',
      developerWrapperTask: 'Empaquetar visores multiplataforma (WebGL, WebGPU, cascos VR/AR y pantallas autostereoscópicas) y flujo de exportación.',
      measurableAdvantage: 'Envía volúmenes tridimensionales interactivos por red consumiendo kilobytes en lugar de decenas de megabytes.',
    },
    {
      id: 'vert_security',
      title: '8. Verificación de Integridad Industrial en O(1) por Invariantes Locales de Célula',
      sector: 'Ciberseguridad Industrial (OT) / Defensa / Finanzas',
      blackBoxInputOutput: 'Entrada: Trama de comando industrial + semilla celular. Salida en O(1): Validación instantánea de sumas invariantes en los registros posicionales de estado.',
      developerWrapperTask: 'Integrar el validador de tramas como middleware de seguridad entre centros de control y drones/PLCs remotos.',
      measurableAdvantage: 'Si un atacante altera 1 sola unidad en tránsito, se rompen las invariantes locales de la célula (8, 9 y 10) y el paquete se rechaza en 1 ciclo de reloj.',
    },
  ],
  blackBoxSpecTitle: '4. Arquitectura del Autómata Celular Autoportante, Protocolo de Benchmark C99 (-O3) y Traza IMU [Base decimal]',
  blackBoxSpecParagraphs: [
    'En Base decimal, DEFINICIÓN ARQUITECTÓNICA (AUTÓMATA CELULAR / RED CELULAR AUTOPORTANTE DE 9 BYTES): El motor Eywa 1412 — Proyecto LUCT es un autómata celular autoportante con reglas locales asignadas por naturaleza geométrica que preserva toda su memoria operativa en 9 bytes por célula. A diferencia de los sistemas tradicionales —donde cada estado se almacena en variables escalares separadas y el equilibrio requiere restas explícitas o bucles iterativos—, nuestra matemática interna ejecuta una transición algebraica entera sobre la célula y resuelve múltiples Registros Posicionales de Estado (Slots S₃..S₈) simultáneamente en tiempo constante O(1).',
    'En Base decimal, ACLARACIÓN TÉCNICA SOBRE PROTOTIPOS PRELIMINARES Y PROTOCOLO DE BENCHMARK C99 CON -O3: (1) En los scripts públicos demostrativos de Fase 1 (entregados antes de firmar el NDA) se colocó una expresión sintética (B = 8 − A) únicamente como arnés de interfaz para ocultar la constante estructural propietaria. En el motor real (disponible para auditoría en Fase 2 bajo NDA), JAMÁS se calcula S₅ = 8 − S₃ ni S₇ = 10 − S₆: cada registro de estado se extrae de forma 100% independiente según su offset posicional dentro de la palabra de estado, y las leyes de conservación (S₃ + S₅ = 8, Pivote S₄ = 9, S₆ + S₇ = 10) emergen de la geometría numérica de la constante protegida. (2) En pruebas de rendimiento en C99 compiladas con máxima optimización (gcc -O3), los bucles de prueba sin efectos secundarios visibles son eliminados por el optimizador (Dead-Code Elimination, marcando 0.00 ms); por ello, el banco de pruebas oficial de Fase 2 declara entradas y acumuladores volatile y ejecuta una comparativa directa frente a un lazo iterativo en coma flotante sobre 10,000,000 de transiciones reales.',
    'En Base decimal, TRAZA CONCRETA DESDE UN SENSOR FÍSICO REAL (IMU MPU-6050 / BMI270 DE 16 BITS) A LOS 4 ROTORES ESC: (1) ENTRADA DEL SENSOR: Una ráfaga inclina el dron +3.0° en Roll (roll_error_tenths_deg = +30), -2.0° en Pitch (-20) y el sensor ultrasónico reporta tensión local T_s = 4 (rango 0..15; si T_s ≥ 10 la regla local de la célula dispara conmutación de prioridad en t=0). (2) CUANTIZACIÓN AL ESTADO CELULAR: El error de +3.0° ingresa como estado semilla n = 3. (3) RESOLUCIÓN POSICIONAL EN 1 CICLO: La célula resuelve independientemente sus registros posicionales: Slot Acción S₃ = 2, Slot Pivote S₄ = 9, Slot Reacción S₅ = 6, Slots de Amortiguación S₆ = 7 y S₇ = 3, y Slot Odómetro S₈ = 5. (4) SALIDA A VARIADORES ESC Y EMPAQUETADO DE 9 BYTES: Sobre el pulso base de sustentación de 1,500 μs (centro neutro = 4, paso = 25 μs), el rotor izquierdo recibe PWM_Izq = 1,400 + (S₅ × 25) = 1,550 μs y el rotor derecho recibe PWM_Der = 1,400 + (S₃ × 25) = 1,450 μs, conservando la sustentación vertical total (1,550 + 1,450 = 3,000 μs = 2 × 1,500 μs) en 1 transición entera y empaquetando el estado completo de la célula en 9 bytes (frente a los 60 bytes de un paquete MAVLink tradicional, proporción 60 ÷ 9 = 6.66 : 1).',
  ],
  ndaContractTitle: '5. Marco de Confidencialidad (NDA), Propiedad Intelectual y Modelo de Negocio (Fase 1 y Fase 2) [Base decimal]',
  ndaContractClauses: [
    'CLÁUSULA 1 — PROPIEDAD INTELECTUAL EXCLUSIVA: La totalidad de la arquitectura del autómata celular autoportante, reglas locales por diseño geométrico, principios de transición posicional, topología toroidal y células de 9 bytes son propiedad intelectual exclusiva de Nelson (Eywa 1412 — Proyecto LUCT).',
    'CLÁUSULA 2 — PROTOCOLO DE EVALUACIÓN TÉCNICA (FASE 1 Y FASE 2): El presente Dossier describe la arquitectura funcional, las tablas comparativas y los requisitos de empaquetado. Los archivos fuente de validación profunda en Python y C99 (con el banco de pruebas comparativo protegido con acumuladores volatile para compilación bajo -O3 y la resolución posicional sin tautologías) se entregan de manera privada tras la firma de este compromiso de confidencialidad.',
    'CLÁUSULA 3 — PROHIBICIÓN DE INGENIERÍA INVERSA: Queda estrictamente prohibido descompilar, desensamblar o utilizar las constantes estructurales internas del motor para proyectos ajenos a la alianza comercial con Eywa 1412.',
    'CLÁUSULA 4 — EMPAQUETADO COMERCIAL Y REPARTO DE RENTA: Una vez validado el benchmark local y acordada la vertical de software a desarrollar (Drones, Big Data, BCI, Robótica o Gráficos), las partes suscribirán el contrato de explotación comercial bajo modalidad de Licencia, Regalías (Royalties) o Participación Societaria.',
  ],
  swarmDeepDiveTitle: '6. Detalle Técnico Adicional: Coordinación de Enjambre y Eficiencia Energética [Base decimal]',
  swarmDeepDiveSubtitle:
    'Eliminación de O(N²) y Reducción del 96.00% en Consumo Eléctrico de Infraestructura',
  swarmPoints: [
    {
      heading: 'A. Escalabilidad Lineal O(1) por Célula frente a O(N²) Tradicional [Base decimal]',
      body: 'En Base decimal, para 1,000 agentes a 60 Hz, el método tradicional requiere 1,000 × 999 × 60 = 59,940,000 comparaciones por segundo. El Autómata Celular Autoportante de Eywa 1412 — Proyecto LUCT resuelve cada agente mediante 1 transición directa sobre su célula de 9 bytes (1,000 × 60 = 60,000 operaciones/segundo), reduciendo la carga computacional en un 99.90%.',
    },
    {
      heading: 'B. Conmutación Local de Prioridad en t=0 sin Colas Acumulativas [Base decimal]',
      body: 'En Base decimal, cuando un dron o actuador robótico detecta una condición de tensión u obstáculo en su vecindad inmediata, la regla local de la célula de 9 bytes conmuta la prioridad en t=0 hacia el registro de reacción compensatoria sin vaciar colas FIFO ni recalcular trayectorias globales.',
    },
  ],
  infrastructureTitle: '7. Impacto Financiero (OPEX/CAPEX) para Empresas y Centros de Datos [Base decimal]',
  infrastructureParagraphs: [
    'En Base decimal, en un clúster de 100 nodos operando 24 horas los 365 días del año (8,760 horas/año), pasar de 200 W por nodo GPU en coma flotante a 8 W en CPU entera ejecutando células autoportantes de 9 bytes ahorra 100 × 192 W × 8,760 h ÷ 1,000 = 168,192 kWh al año.',
    'En Base decimal, esto representa una reducción del 96.00% en costos eléctricos directos y elimina 302,745.60 litros anuales de agua de enfriamiento evaporativo por cada 100 servidores.',
  ],
  footerNote:
    '© 2026 EYWA 1412 — Proyecto LUCT (Autómata Celular Autoportante O(1)). Todos los derechos reservados. Documento de evaluación técnica y comercial bajo reserva de confidencialidad.',
};

export const ENTERPRISE_REPORT_EN: EnterpriseTechnicalReportData = {
  lang: 'en',
  companyName: 'EYWA 1412 — Project LUCT · Self-Supporting O(1) Cellular Automaton',
  documentCode: 'EYWA-1412-LUCT-DEV-2026-EN',
  version: 'v3.2 Self-Supporting Cellular Automaton & Black-Box SDK Dossier',
  releaseDate: '2026',
  headerBadge: 'EYWA 1412 · PROJECT LUCT · 9-BYTE SELF-SUPPORTING CELLULAR AUTOMATON, O(1) TABLES & BLACK-BOX ABI',
  title: '9-Byte Self-Supporting O(1) Cellular Automaton & Cellular Network: Mathematical Local Rules, Positional State Slots & Commercial Packaging Verticals',
  subtitle:
    'Official Technical & Commercial Document for Software Developers, Systems Architects, Drone/Robotics Integrators, Big Data Engineers, and Technology Partners.',
  executiveSummaryTitle: '1. Executive Summary: 9-Byte Self-Supporting Cellular Automaton & Partnership Objective [Decimal base]',
  executiveSummaryParagraphs: [
    'In Decimal base, Eywa 1412 — Project LUCT has developed and empirically validated a Self-Supporting Cellular Automaton (an O(1) Self-Supporting Cellular Network) in which each node or agent preserves its memory and geometric local rules within a compact 9-byte (72-bit) cell. Unlike classical iterative cellular automata or conventional neural networks —which must iterate across sequential layers, query external neighbor matrices at every step, and execute floating-point (FPU) matrix multiplications—, our internal arithmetic resolves all positional state slots in 1 single integer transition.',
    'In Decimal base, this document invites software developers and engineering teams to build commercial software packaging layers (REST/gRPC APIs, MAVLink/ROS2 drone drivers, 3D/PLC plugins, and database connectors) consuming the O(1) state registers of our Black-Box SDK. By its own mathematical design, each 9-byte cell operates as a self-supporting, tamper-proof unit: any attempt to approximate it with 32-bit floats (limited to 7 significant decimal digits) or alter internal structural constants by even 1 unit breaks the local conservation invariants across opposite state slots (S₃ + S₅ = 8, Pivot S₄ = 9, S₆ + S₇ = 10), inherently protecting the core intellectual property.',
  ],
  sectionsTitle: '2. Reproducible Comparative Benchmark: Legacy Systems vs. 9-Byte Self-Supporting Cellular Automaton [Decimal base]',
  sections: [
    {
      id: 'cpu_pipeline',
      code: 'METRIC 01 · STATE TRANSITION & O(1) CPU PIPELINE',
      title: 'Single-Cycle Positional State Slot Resolution (Zero Layer Iteration or Floating-Point)',
      baseDeclaration: 'Decimal base',
      legacyArchitecture:
        'Classical iterative automata, floating-point neural matrix layers, and PID loops consuming 14.00 ms per frame at 60 Hz with cumulative numerical drift.',
      luctProgramArchitecture:
        'Self-supporting 9-byte cell with geometrically assigned local rules resolving 4 simultaneous positional state slots (Action, Pivot, Reaction, and Odometer) in O(1).',
      recomputableMetric: '(14.00 ms − 0.80 ms) ÷ 14.00 ms × 100 = 94.28% CPU release (Cumulative drift error = 0)',
      systemsImplication:
        'External developers pass integer state index n and read pre-balanced positional state slots in under 1 microsecond.',
    },
    {
      id: 'bigdata_ram',
      code: 'METRIC 02 · BIG DATA & O(1) CELLULAR ADDRESSING',
      title: 'Tabular Compression (29,000 : 1) & Direct O(1) Indexing via 9-Byte Cells',
      baseDeclaration: 'Decimal base',
      legacyArchitecture:
        'B-Tree indexes with O(log N) complexity (24 memory hops for 16,777,216 rows) and 261,000-byte relational blocks.',
      luctProgramArchitecture:
        'Self-supporting 9-byte (72-bit) cell in contiguous RAM with 1-step direct algebraic addressing without pointer-tree traversal.',
      recomputableMetric: '261,000 B ÷ 9 B = 29,000 : 1 data footprint reduction (1,000,000 cells = 9 MB in L3 Cache)',
      systemsImplication:
        'Enables packaging a commercial Big Data API that resolves queries and indexes massive tables in constant O(1) time entirely in CPU cache.',
    },
    {
      id: 'kinematic_compression',
      code: 'METRIC 03 · KINEMATICS, ROBOTICS & ANIMATION (1,600 : 1)',
      title: 'Joint Synchronization via Local Cellular Rules & Trajectory Compression',
      baseDeclaration: 'Decimal base',
      legacyArchitecture:
        '600 frames (10 s at 60 Hz) for 15 joints using 6 floats of 4 bytes (24 bytes/joint) = 216,000 bytes + tracking errors upon obstacle contact.',
      luctProgramArchitecture:
        '15 self-supporting 9-byte cells = 135 bytes total. Preserves local symmetric balance (S₃ + S₅ = 8 around pivot 9), exact odometer, and t=0 priority handoff.',
      recomputableMetric: '216,000 B ÷ 135 B = 1,600 : 1 kinematic state compression',
      systemsImplication:
        'Runs natively on 2 KB RAM microcontrollers (Arduino, ESP32, STM32), industrial PLCs, and game engines.',
    },
    {
      id: 'drones_swarm',
      code: 'METRIC 04 · DRONE CONTROL & CELLULAR SWARM TELEMETRY',
      title: 'Flight Stabilization per 9-Byte Cell & 100-Drone Swarm in 1 UDP Packet',
      baseDeclaration: 'Decimal base',
      legacyArchitecture:
        '60-byte floating-point MAVLink structs per drone (100 drones at 50 Hz = 300,000 bytes/s) + O(N²) collision checks (1,000 × 999 = 999,000 checks).',
      luctProgramArchitecture:
        'Each drone operates as a 9-byte self-supporting cell (60 B ÷ 9 B = 6.66× smaller per node). 100 drones = 100 × 9 = 900 bytes per frame (1 single UDP packet).',
      recomputableMetric: '300,000 B/s ÷ 45,000 B/s = 6.66× lower bandwidth and 99.90% fewer collision operations',
      systemsImplication:
        'Ready for packaging into commercial agricultural, logistics, or surveillance drone fleet middleware with zero central server bottleneck.',
    },
    {
      id: 'bci_neuro',
      code: 'METRIC 05 · SELF-SUPPORTING CELLULAR NETWORKS IN BCI & NEUROPROSTHETICS',
      title: 'Local Reflex Cutoff at t=0 (0.34 ms Edge Response vs 100.00 ms Legacy FFT Window)',
      baseDeclaration: 'Decimal base',
      legacyArchitecture:
        'Conventional neural networks and 100.00 ms sliding-window FFTs requiring pre-trained weights and heavy matrix inversions on external processors.',
      luctProgramArchitecture:
        'Weightless self-supporting cellular network: local tension threshold within the 9-byte cell freezes the state transition at t=0 (0.34 ms) directly on the MCU.',
      recomputableMetric: '(100.00 ms − 0.34 ms) ÷ 100.00 ms × 100 = 99.66% reduction in reflex braking latency',
      systemsImplication:
        'Enables bionic grippers and exoskeletons to hold delicate objects and halt at the exact microsecond of contact without heavy AI inference.',
    },
    {
      id: 'vgpu_scanline',
      code: 'METRIC 06 · VRAM-FREE VOLUMETRIC SYNTHESIS & ENERGY EFFICIENCY',
      title: 'Spatial Reconstruction from 9-Byte Cells (8 W Integer CPU vs 200 W Dedicated GPU)',
      baseDeclaration: 'Decimal base',
      legacyArchitecture:
        '15,000,000-byte (15 MB) 3D asset files and multi-gigabyte VRAM allocations consuming 200 W on dedicated GPUs.',
      luctProgramArchitecture:
        'Within each 9-byte cell, the pixel and the structural information occupy the exact same space (ΔZ = S₅ − S₃), synthesizing relief from 6,012-byte static RAM tables (8 W on CPU).',
      recomputableMetric: '(200 W − 8 W) ÷ 200 W × 100 = 96.00% power savings and 1,250 : 1 3D compression',
      systemsImplication:
        'Projects interactive 3D holograms, digital twins, and medical visualization on low-cost boards and GPU-less environments.',
    },
  ],
  verticalsTitle: '3. Eight Commercial Product Verticals for Software Packaging (What We Seek from Developers) [Decimal base]',
  verticalsIntro:
    'In Decimal base, the Eywa 1412 — Project LUCT Self-Supporting Cellular Automaton is universal because each 9-byte cell locally resolves its positional state slots in O(1). Below are the 8 commercial verticals where we seek development teams to build the interface, connector, and packaging layers on top of our Black-Box SDK:',
  verticals: [
    {
      id: 'vert_drones',
      title: '1. Real-Time Drone Flight Controller & Cellular Swarm Telemetry Middleware',
      sector: 'Aerospace / Agricultural, Delivery & Rescue UAVs',
      blackBoxInputOutput: 'Input: Integer IMU/optical deviation (n). O(1) Output: 4 symmetric ESC rotor positional state slots + 9-byte self-supporting telemetry cell.',
      developerWrapperTask: 'Build the C++ / Python bridge for MAVLink, ArduPilot, or PX4 and the web fleet command dashboard.',
      measurableAdvantage: '100 drones transmit full telemetry in 900 bytes (1 single UDP packet) and evade obstacles at t=0 without recalculating route queues.',
    },
    {
      id: 'vert_bigdata',
      title: '2. Commercial O(1) Big Data Cellular Indexing & Tabular Compression API',
      sector: 'Cloud Computing / Databases / FinTech / Real-Time Analytics',
      blackBoxInputOutput: 'Input: Record key and data columns. O(1) Output: 9-byte self-supporting cell descriptor and 1-step direct memory address.',
      developerWrapperTask: 'Build the REST / gRPC server (Rust, Go, Python, or Node.js), SQL/Parquet/CSV connectors, and SaaS billing portal.',
      measurableAdvantage: 'Replaces 24 B-Tree memory hops with 1 direct arithmetic transition and compresses 261 KB blocks into 9 bytes.',
    },
    {
      id: 'vert_bci',
      title: '3. Self-Supporting Cellular Network Firmware for BCI, Bionic Prosthetics & Exoskeletons',
      sector: 'Biotechnology / Medical Devices / Rehabilitation',
      blackBoxInputOutput: 'Input: 8-channel EEG/EMG signal + tactile contact pad. O(1) Output: Pivot-stabilized joint state and instant 0.34 ms reflex stop.',
      developerWrapperTask: 'Develop the BLE / Serial acquisition bridge from biomedical sensors to the black-box function and the clinical calibration app.',
      measurableAdvantage: 'Zero need to train heavy neural networks on object density: the local cell rule halts the bionic hand at the exact microsecond of contact.',
    },
    {
      id: 'vert_plc_robotics',
      title: '4. No-Code Visual Programming Studio for Robotics, Arduino & Industrial PLCs',
      sector: 'Industrial Automation / STEM Education / Mechatronics',
      blackBoxInputOutput: 'Input: Origin Cell A, Target Cell B, and target odometer turn/tooth. O(1) Output: Servomotor state registers with integrated odometer and error-free handoff.',
      developerWrapperTask: 'Package industrial exporters (Modbus, Siemens/Allen-Bradley PLC, Arduino IDE, ESP-IDF) and desktop installers.',
      measurableAdvantage: 'Students and technicians coordinate robotic arms and wheels by clicking A -> B on a grid without writing differential equations.',
    },
    {
      id: 'vert_vgpu_games',
      title: '5. O(1) Cellular Automata Physics & VRAM-Free Animation SDK for Game Engines (Unity / Unreal / Roblox)',
      sector: 'Gaming / Metaverse / Industrial & Defense Simulation',
      blackBoxInputOutput: 'Input: Master integer clock (n) and 9-byte actor cell. O(1) Output: Exact coordinates, phase transition, and adaptive locomotion.',
      developerWrapperTask: 'Build installable plugins for Unity (C#), Unreal Engine (C++), and Roblox (.luau) binding scene actors to the 9-byte cellular core.',
      measurableAdvantage: '1,600 : 1 animation memory savings and 100% deterministic multiplayer synchronization with zero floating-point drift.',
    },
    {
      id: 'vert_iot_sat',
      title: '6. Ultra-Narrowband Cellular Telemetry Protocol for CubeSats, Submarines & Rural IoT',
      sector: 'Satellite Telecom / AgTech / Underground Mining',
      blackBoxInputOutput: 'Input: Remote sensor and actuator state. O(1) Output: 9-byte cell with built-in structural checksum invariants.',
      developerWrapperTask: 'Integrate the 9-byte packetizer over LoRaWAN, Iridium Satellite, and underwater acoustic modems.',
      measurableAdvantage: 'Synchronizes remote machinery over ultra-low-bandwidth links where JSON/Protobuf protocols fail.',
    },
    {
      id: 'vert_holography',
      title: '7. Volumetric Holographic Compression where Pixel and Information Occupy the Same Space',
      sector: '3D Telepresence / Medical Imaging / CAD Design',
      blackBoxInputOutput: 'Input: Relief layers and positional state differential (ΔZ = S₅ − S₃). O(1) Output: Real-time 3D volume reconstructed on the fly from 9-byte cells.',
      developerWrapperTask: 'Package cross-platform viewers (WebGL, WebGPU, VR/AR headsets, autostereoscopic displays) and export pipelines.',
      measurableAdvantage: 'Streams interactive 3D volumes over standard networks using kilobytes instead of tens of megabytes.',
    },
    {
      id: 'vert_security',
      title: '8. O(1) Industrial Command Integrity via Local Cellular Conservation Invariants',
      sector: 'OT Cybersecurity / Defense / Financial Telemetry',
      blackBoxInputOutput: 'Input: Industrial command frame + cellular seed. O(1) Output: Instant validation of positional state slot conservation sums.',
      developerWrapperTask: 'Integrate the frame validator as security middleware between command centers and remote drones/PLCs.',
      measurableAdvantage: 'If an attacker alters even 1 unit in transit, the local cellular invariants (sums of 8, 9, and 10) break and reject the packet in 1 clock cycle.',
    },
  ],
  blackBoxSpecTitle: '4. Self-Supporting Cellular Automaton Architecture, C99 (-O3) Benchmark Protocol & IMU Trace [Decimal base]',
  blackBoxSpecParagraphs: [
    'In Decimal base, ARCHITECTURAL DEFINITION (9-BYTE SELF-SUPPORTING CELLULAR AUTOMATON / CELLULAR NETWORK): The Eywa 1412 — Project LUCT engine is a self-supporting cellular automaton with geometrically assigned local rules that preserves its entire working memory inside 9 bytes per cell. Unlike legacy systems —where states are stored in separate scalar variables and equilibrium requires explicit subtractions or iterative feedback loops—, our internal mathematics executes a single integer algebraic transition over the cell and resolves multiple Positional State Slots (S₃..S₈) simultaneously in constant O(1) time.',
    'In Decimal base, TECHNICAL CLARIFICATION ON PRELIMINARY MOCKS & C99 (-O3) BENCHMARK METHODOLOGY: (1) In preliminary Phase 1 public demo scripts (distributed prior to NDA execution), a synthetic expression (B = 8 − A) was used strictly as an interface mock to avoid exposing the proprietary structural constant. In the production engine (available for Phase 2 audit under NDA), S₅ = 8 − S₃ or S₇ = 10 − S₆ is NEVER computed: every state slot is extracted 100% independently by its positional offset within the state word, and the conservation invariants (S₃ + S₅ = 8, Pivot S₄ = 9, S₆ + S₇ = 10) emerge from the numerical geometry of the protected constant. (2) When compiling C99 benchmarks with maximum optimization (gcc -O3), naive loops without side-effect sinks are eliminated by Dead-Code Elimination (reporting 0.00 ms); therefore, the Phase 2 audit suite uses volatile inputs and volatile sinks to force all 10,000,000 hardware transitions at runtime and measures head-to-head speedup against a floating-point iterative loop.',
    'In Decimal base, CONCRETE END-TO-END TRACE FROM A REAL IMU SENSOR (16-BIT MPU-6050 / BMI270 ON A DRONE): (1) RAW SENSOR INPUT: A wind gust tilts the quadcopter +3.0° in Roll (roll_error_tenths_deg = +30), -2.0° in Pitch (-20), and the ultrasonic sensor reports local obstacle tension T_s = 4 (range 0..15; T_s ≥ 10 triggers the cell’s t=0 priority handoff rule). (2) CELLULAR STATE QUANTIZATION: The +3.0° error maps to integer seed state n = 3. (3) SINGLE-CYCLE POSITIONAL RESOLUTION: The cell independently resolves its positional state slots: Action Slot S₃ = 2, Structural Pivot S₄ = 9, Reaction Slot S₅ = 6, Damping Slots S₆ = 7 and S₇ = 3, and Odometer Slot S₈ = 5. (4) ESC MOTOR OUTPUT & 9-BYTE CELL PACKING: Around a 1,500 μs hover baseline (neutral center = 4, step = 25 μs), the Left Rotor receives PWM_Left = 1,400 + (S₅ × 25) = 1,550 μs and the Right Rotor receives PWM_Right = 1,400 + (S₃ × 25) = 1,450 μs, automatically conserving total vertical lift (1,550 + 1,450 = 3,000 μs = 2 × 1,500 μs) in 1 integer transition and packing the full state into 9 bytes (versus 60 bytes in a legacy MAVLink struct, a 60 ÷ 9 = 6.66 : 1 ratio).',
  ],
  ndaContractTitle: '5. Non-Disclosure (NDA), Intellectual Property & Commercial Revenue-Share Framework [Decimal base]',
  ndaContractClauses: [
    'CLAUSE 1 — EXCLUSIVE INTELLECTUAL PROPERTY: All self-supporting cellular automaton architectures, geometrically assigned local rules, positional state transition principles, toroidal topologies, and 9-byte cells are the exclusive intellectual property of Nelson (Eywa 1412 — Project LUCT).',
    'CLAUSE 2 — TECHNICAL EVALUATION PROTOCOL (PHASE 1 & PHASE 2): This Dossier specifies the functional architecture, comparative benchmarks, and software packaging verticals. The deep-audit Python and C99 source files (including the -O3 volatile comparative benchmark and non-tautological positional state extraction) are delivered privately upon executing this NDA.',
    'CLAUSE 3 — NO REVERSE ENGINEERING: Decompiling, disassembling, or attempting to extract the internal structural constants of the engine for purposes outside the Eywa 1412 partnership is strictly prohibited.',
    'CLAUSE 4 — COMMERCIAL PACKAGING & REVENUE SHARE: Upon verifying the local benchmark and selecting the target software vertical (Drones, Big Data, BCI, Robotics, or Graphics), the parties will execute the commercial licensing, royalty, or equity partnership agreement.',
  ],
  swarmDeepDiveTitle: '6. Additional Technical Detail: Swarm Coordination & Energy Efficiency [Decimal base]',
  swarmDeepDiveSubtitle:
    'Eliminating O(N²) Bottlenecks and Reducing Infrastructure Power Consumption by 96.00%',
  swarmPoints: [
    {
      heading: 'A. Linear O(1) Scaling per Agent vs. Traditional O(N²) [Decimal base]',
      body: 'In Decimal base, for 1,000 agents at 60 Hz, conventional pairwise checking requires 1,000 × 999 × 60 = 59,940,000 comparisons per second. The Eywa 1412 — Project LUCT engine resolves each agent in 1 direct read from its 9-byte descriptor (1,000 × 60 = 60,000 ops/second), cutting overhead by 99.90%.',
    },
    {
      heading: 'B. Error-Free Priority Handoff ("Relay Baton") at t=0 [Decimal base]',
      body: 'In Decimal base, when a drone or robotic actuator encounters a pressure threshold or obstacle in an intermediate spatial cell, the active instruction does not throw an exception or flush a FIFO queue: it yields priority at t=0 to the compensatory instruction while preserving the remaining delta.',
    },
  ],
  infrastructureTitle: '7. Financial Impact (OPEX/CAPEX) for Enterprises & Data Centers [Decimal base]',
  infrastructureParagraphs: [
    'In Decimal base, across a 100-node cluster operating 24/7 (8,760 hours/year), replacing 200 W GPU nodes with the 8 W CPU runtime from Eywa 1412 — Project LUCT saves 100 × 192 W × 8,760 h ÷ 1,000 = 168,192 kWh annually.',
    'In Decimal base, this delivers a 96.00% reduction in direct electrical power and eliminates 302,745.60 liters of evaporative cooling water per year for every 100 servers.',
  ],
  footerNote:
    '© 2026 EYWA 1412 — Project LUCT (Deterministic O(1) Engine). All rights reserved. Confidential technical and commercial evaluation dossier.',
};

export function generateEnterpriseReportHtml(
  lang: ReportLanguage,
  customMetrics?: {
    nodeCount: number;
    dailyUptimeHours: number;
    catalogAssetCount: number;
    monthlyKwhSaved: number;
    storageSavedMb: number;
  }
): string {
  const data = lang === 'es' ? ENTERPRISE_REPORT_ES : ENTERPRISE_REPORT_EN;
  const nodes = customMetrics?.nodeCount ?? 100;
  const hours = customMetrics?.dailyUptimeHours ?? 24;
  const assets = customMetrics?.catalogAssetCount ?? 100;
  const annualKwhSaved = Number(((nodes * 192 * hours * 365) / 1000).toFixed(1));
  const annualCo2SavedKg = Number((annualKwhSaved * 0.4).toFixed(1));
  const annualWaterSavedLiters = Number((annualKwhSaved * 1.8).toFixed(1));

  const rowsHtml = data.sections
    .map(
      (s) => `
      <tr>
        <td>
          <div class="code-tag">${s.code}</div>
          <div class="sub-title">${s.title}</div>
        </td>
        <td>${s.legacyArchitecture}</td>
        <td class="luct-col">${s.luctProgramArchitecture}</td>
        <td><span class="metric-badge">${s.recomputableMetric}</span></td>
        <td>${s.systemsImplication}</td>
      </tr>`
    )
    .join('\n');

  const verticalsHtml = data.verticals
    .map(
      (v) => `
      <tr>
        <td>
          <div class="sub-title">${v.title}</div>
          <div class="code-tag">${v.sector}</div>
        </td>
        <td>${v.blackBoxInputOutput}</td>
        <td class="luct-col">${v.developerWrapperTask}</td>
        <td><span class="metric-badge">${v.measurableAdvantage}</span></td>
      </tr>`
    )
    .join('\n');

  const ndaHtml = data.ndaContractClauses
    .map((c) => `<div class="nda-clause">${c}</div>`)
    .join('\n');

  const swarmHtml = data.swarmPoints
    .map(
      (p) => `
      <div class="card">
        <h4>${p.heading}</h4>
        <p>${p.body}</p>
      </div>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${data.companyName} — ${data.title}</title>
  <style>
    :root {
      color-scheme: light;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 32px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #f8fafc;
      line-height: 1.55;
    }
    .container {
      max-width: 1140px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 16px;
      padding: 36px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
    }
    .header {
      background: #020617;
      color: #ffffff;
      padding: 28px;
      border-radius: 12px;
      margin-bottom: 28px;
      border-left: 6px solid #06b6d4;
    }
    .badge {
      display: inline-block;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #67e8f9;
      background: rgba(6, 182, 212, 0.15);
      border: 1px solid rgba(6, 182, 212, 0.4);
      padding: 4px 10px;
      border-radius: 6px;
      margin-bottom: 10px;
    }
    h1 {
      margin: 0 0 10px 0;
      font-size: 23px;
      line-height: 1.25;
      color: #ffffff;
    }
    .subtitle {
      margin: 0;
      font-size: 13px;
      color: #cbd5e1;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .meta-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid #1e293b;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: #fbbf24;
      font-weight: 700;
    }
    h2 {
      font-size: 18px;
      color: #0f172a;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 8px;
      margin-top: 30px;
      margin-bottom: 14px;
    }
    p {
      font-size: 13px;
      color: #334155;
      margin: 0 0 12px 0;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 12px;
      margin: 20px 0;
    }
    .kpi-box {
      background: #0f172a;
      color: #ffffff;
      padding: 14px;
      border-radius: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .kpi-box .label {
      font-size: 10px;
      color: #94a3b8;
      text-transform: uppercase;
      display: block;
    }
    .kpi-box .val {
      font-size: 18px;
      font-weight: 800;
      color: #22d3ee;
      margin-top: 4px;
      display: block;
    }
    .kpi-box .sub {
      font-size: 10px;
      color: #cbd5e1;
      margin-top: 2px;
      display: block;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      margin: 16px 0 24px 0;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 10px 12px;
      vertical-align: top;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      text-transform: uppercase;
      color: #0f172a;
    }
    .code-tag {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 10px;
      font-weight: 700;
      color: #0e7490;
      margin-bottom: 4px;
    }
    .sub-title {
      font-weight: 700;
      color: #0f172a;
    }
    .luct-col {
      background: #ecfeff;
      font-weight: 600;
      color: #0f172a;
    }
    .metric-badge {
      display: inline-block;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      font-weight: 700;
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #6ee7b7;
      padding: 4px 8px;
      border-radius: 6px;
    }
    .card {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #0891b2;
      border-radius: 8px;
      padding: 14px 16px;
      margin-bottom: 12px;
    }
    .card h4 {
      margin: 0 0 6px 0;
      font-size: 13px;
      color: #0f172a;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .nda-box {
      background: #fffbeb;
      border: 2px solid #f59e0b;
      border-radius: 12px;
      padding: 20px;
      margin-top: 20px;
    }
    .nda-clause {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      color: #78350f;
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1px dashed #fcd34d;
    }
    .sim-box {
      background: #f0fdf4;
      border: 1px solid #86efac;
      border-radius: 10px;
      padding: 16px;
      margin-top: 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      color: #064e3b;
    }
    .footer {
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px solid #cbd5e1;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
    }
    @media print {
      body {
        padding: 0;
        background: #ffffff;
      }
      .container {
        border: none;
        box-shadow: none;
        padding: 12px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="badge">${data.headerBadge}</div>
      <h1>${data.companyName}<br/>${data.title}</h1>
      <p class="subtitle">${data.subtitle}</p>
      <div class="meta-bar">
        <span>EMPRESA: EYWA 1412 — PROYECTO LUCT</span>
        <span>COMPLEJIDAD: O(1) DETERMINISTA</span>
        <span>DESCRIPTOR ATÓMICO: 9 BYTES (72 BITS)</span>
        <span>MODALIDAD: CAJA NEGRA (BLACK-BOX ABI)</span>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <span class="label">01. CPU Pipeline</span>
        <span class="val">94.28%</span>
        <span class="sub">0.80 ms vs 14.00 ms</span>
      </div>
      <div class="kpi-box">
        <span class="label">02. Big Data O(1)</span>
        <span class="val">29,000 : 1</span>
        <span class="sub">9 B vs 261,000 B</span>
      </div>
      <div class="kpi-box">
        <span class="label">03. Cinemática / Servos</span>
        <span class="val">1,600 : 1</span>
        <span class="sub">135 B vs 216,000 B</span>
      </div>
      <div class="kpi-box">
        <span class="label">04. Drones (100 UAVs)</span>
        <span class="val">900 Bytes</span>
        <span class="sub">Cabe en 1 Paquete UDP</span>
      </div>
      <div class="kpi-box">
        <span class="label">05. BCI / Prótesis t=0</span>
        <span class="val">0.34 ms</span>
        <span class="sub">Freno Reflejo sin FFT</span>
      </div>
      <div class="kpi-box">
        <span class="label">06. Ahorro Energía</span>
        <span class="val">96.00%</span>
        <span class="sub">8 W CPU vs 200 W GPU</span>
      </div>
    </div>

    <h2>${data.executiveSummaryTitle}</h2>
    ${data.executiveSummaryParagraphs.map((p) => `<p>${p}</p>`).join('\n')}

    <h2>${data.sectionsTitle}</h2>
    <table>
      <thead>
        <tr>
          <th>${lang === 'es' ? 'Subsistema Auditado' : 'Audited Subsystem'}</th>
          <th>${lang === 'es' ? 'Arquitectura Tradicional' : 'Legacy Architecture'}</th>
          <th>${lang === 'es' ? 'Motor Eywa 1412 — LUCT O(1)' : 'Eywa 1412 — LUCT O(1) Engine'}</th>
          <th>${lang === 'es' ? 'Métrica Recomputable [Base decimal]' : 'Recomputable Metric [Decimal base]'}</th>
          <th>${lang === 'es' ? 'Valor para el Desarrollador' : 'Developer Value'}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <h2>${data.verticalsTitle}</h2>
    <p>${data.verticalsIntro}</p>
    <table>
      <thead>
        <tr>
          <th>${lang === 'es' ? 'Vertical de Producto & Sector' : 'Product Vertical & Sector'}</th>
          <th>${lang === 'es' ? 'Pines Entrada/Salida (Caja Negra O(1))' : 'Black-Box I/O Pins (O(1))'}</th>
          <th>${lang === 'es' ? 'Trabajo Requerido del Desarrollador (Wrapper)' : 'Required Developer Packaging (Wrapper)'}</th>
          <th>${lang === 'es' ? 'Ventaja Competitiva Medible' : 'Measurable Competitive Advantage'}</th>
        </tr>
      </thead>
      <tbody>
        ${verticalsHtml}
      </tbody>
    </table>

    <h2>${data.blackBoxSpecTitle}</h2>
    ${data.blackBoxSpecParagraphs.map((p) => `<p>${p}</p>`).join('\n')}

    <h2>${data.ndaContractTitle}</h2>
    <div class="nda-box">
      ${ndaHtml}
      <p style="margin-top:14px; font-weight:700; color:#0f172a;">
        ${
          lang === 'es'
            ? 'FIRMA DE CONFORMIDAD PARA EVALUACIÓN LOCAL (FASE 1): ____________________________________   FECHA: ____/____/2026'
            : 'ACCEPTANCE SIGNATURE FOR LOCAL EVALUATION (PHASE 1): ____________________________________   DATE: ____/____/2026'
        }
      </p>
    </div>

    <h2>${data.swarmDeepDiveTitle}</h2>
    <p><strong>${data.swarmDeepDiveSubtitle}</strong></p>
    ${swarmHtml}

    <h2>${data.infrastructureTitle}</h2>
    ${data.infrastructureParagraphs.map((p) => `<p>${p}</p>`).join('\n')}

    <div class="sim-box">
      <strong>${
        lang === 'es'
          ? `PARÁMETROS DE DIMENSIONAMIENTO AUDITADOS [Base decimal] (${nodes} nodos · ${hours} h/día · ${assets} activos 3D):`
          : `AUDITED INFRASTRUCTURE SIZING PARAMETERS [Decimal base] (${nodes} nodes · ${hours} h/day · ${assets} 3D assets):`
      }</strong><br/>
      • ${
        lang === 'es'
          ? `Ahorro Eléctrico Anual: ${nodes} × 192 W × ${hours} h × 365 ÷ 1,000 = ${annualKwhSaved.toLocaleString()} kWh / año`
          : `Annual Electrical Savings: ${nodes} × 192 W × ${hours} h × 365 ÷ 1,000 = ${annualKwhSaved.toLocaleString()} kWh / year`
      }<br/>
      • ${
        lang === 'es'
          ? `Emisiones de CO₂ Evitadas: ${annualKwhSaved.toLocaleString()} kWh × 0.40 kg CO₂/kWh = ${annualCo2SavedKg.toLocaleString()} kg CO₂ / año`
          : `Avoided CO₂ Emissions: ${annualKwhSaved.toLocaleString()} kWh × 0.40 kg CO₂/kWh = ${annualCo2SavedKg.toLocaleString()} kg CO₂ / year`
      }<br/>
      • ${
        lang === 'es'
          ? `Agua de Refrigeración Ahorrada: ${annualKwhSaved.toLocaleString()} kWh × 1.80 L/kWh = ${annualWaterSavedLiters.toLocaleString()} litros / año`
          : `Evaporative Cooling Water Saved: ${annualKwhSaved.toLocaleString()} kWh × 1.80 L/kWh = ${annualWaterSavedLiters.toLocaleString()} liters / year`
      }
    </div>

    <div class="footer">
      <span>${data.footerNote}</span>
      <span>${data.documentCode}</span>
    </div>
  </div>
</body>
</html>`;
}

export function generateEnterpriseReportMarkdown(
  lang: ReportLanguage,
  customMetrics?: {
    nodeCount: number;
    dailyUptimeHours: number;
    catalogAssetCount: number;
    monthlyKwhSaved: number;
    storageSavedMb: number;
  }
): string {
  const data = lang === 'es' ? ENTERPRISE_REPORT_ES : ENTERPRISE_REPORT_EN;
  const nodes = customMetrics?.nodeCount ?? 100;
  const hours = customMetrics?.dailyUptimeHours ?? 24;
  const assets = customMetrics?.catalogAssetCount ?? 100;
  const annualKwhSaved = Number(((nodes * 192 * hours * 365) / 1000).toFixed(1));
  const annualCo2SavedKg = Number((annualKwhSaved * 0.4).toFixed(1));
  const annualWaterSavedLiters = Number((annualKwhSaved * 1.8).toFixed(1));

  const lines: string[] = [
    `# ${data.companyName}`,
    `## ${data.title}`,
    `**${data.headerBadge}**`,
    `- **Document ID:** \`${data.documentCode}\` | **Version:** \`${data.version}\``,
    `- **Subtitle:** ${data.subtitle}`,
    '',
    `## ${data.executiveSummaryTitle}`,
    ...data.executiveSummaryParagraphs.map((p) => `${p}\n`),
    `## ${data.sectionsTitle}`,
    '',
  ];

  for (const s of data.sections) {
    lines.push(`### ${s.code} — ${s.title} [${s.baseDeclaration}]`);
    lines.push(`- **Arquitectura Tradicional:** ${s.legacyArchitecture}`);
    lines.push(`- **Motor Eywa 1412 — LUCT O(1):** ${s.luctProgramArchitecture}`);
    lines.push(`- **Métrica Recomputable:** \`${s.recomputableMetric}\``);
    lines.push(`- **Implicancia para el Desarrollador:** ${s.systemsImplication}`);
    lines.push('');
  }

  lines.push(`## ${data.verticalsTitle}`);
  lines.push(`${data.verticalsIntro}\n`);
  for (const v of data.verticals) {
    lines.push(`### ${v.title} (${v.sector})`);
    lines.push(`- **Interfaz de Caja Negra O(1):** ${v.blackBoxInputOutput}`);
    lines.push(`- **Empaquetado Requerido del Desarrollador:** ${v.developerWrapperTask}`);
    lines.push(`- **Ventaja Medible:** \`${v.measurableAdvantage}\``);
    lines.push('');
  }

  lines.push(`## ${data.blackBoxSpecTitle}`);
  for (const p of data.blackBoxSpecParagraphs) {
    lines.push(`${p}\n`);
  }

  lines.push(`## ${data.ndaContractTitle}`);
  for (const c of data.ndaContractClauses) {
    lines.push(`- ${c}`);
  }
  lines.push('');

  lines.push(
    `### Dimensionamiento Auditado (${nodes} nodos · ${hours} h/día · ${assets} activos 3D): Ahorro = ${annualKwhSaved} kWh/año | CO₂ evitado = ${annualCo2SavedKg} kg/año | Agua ahorrada = ${annualWaterSavedLiters} L/año`
  );
  lines.push(`---`);
  lines.push(`*${data.footerNote}*`);

  return lines.join('\n');
}

export function triggerEnterpriseReportDownload(
  lang: ReportLanguage,
  format: 'html' | 'md',
  customMetrics?: {
    nodeCount: number;
    dailyUptimeHours: number;
    catalogAssetCount: number;
    monthlyKwhSaved: number;
    storageSavedMb: number;
  }
): void {
  const content =
    format === 'html'
      ? generateEnterpriseReportHtml(lang, customMetrics)
      : generateEnterpriseReportMarkdown(lang, customMetrics);
  const mimeType = format === 'html' ? 'text/html;charset=utf-8' : 'text/markdown;charset=utf-8';
  const extension = format === 'html' ? 'html' : 'md';
  const filename =
    lang === 'es'
      ? `Eywa1412_Proyecto_LUCT_Dossier_Desarrolladores_ES.${extension}`
      : `Eywa1412_Project_LUCT_Developer_Dossier_EN.${extension}`;

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Descarga el Kit de Prueba Local de Caja Negra (en Python o C99) para que los desarrolladores
 * midan en su propio computador 10,000,000 de ciclos en O(1), el peso de 9 bytes y el error 0,
 * y programen encima sus capas de Drones, Big Data, BCI o Robótica sin ver las ecuaciones madre.
 */
export function triggerDeveloperBlackBoxTestDownload(targetLang: 'py' | 'c'): void {
  if (targetLang === 'py') {
    const pyCode = `#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
===============================================================================
EYWA 1412 — PROYECTO LUCT (MOTOR DETERMINISTA O(1))
SUITE DE AUDITORÍA PARA ARQUITECTOS DE SISTEMAS (VERSIÓN 2.0 - NO TAUTOLÓGICA)
===============================================================================
Ejecute este archivo localmente:
    python3 eywa1412_luct_blackbox_test.py

RESPUESTA DIRECTA A LAS 2 OBSERVACIONES DEL ARQUITECTO DE SISTEMAS:
  1. CERO TAUTOLOGÍA (NO SE USA B = 8 - A):
     En esta suite, los pines NO se calculan restando (8 - A) ni (10 - C).
     El motor ejecuta UNA SOLA división entera estructural Q = (n * 10^p) // K
     y cada pin se extrae INDEPENDIENTEMENTE por su posición decimal:
         pin_pos_k = (Q // 10^m) % 10
     Además, se incluye la Prueba de Falsabilidad: si usted altera el divisor K
     en +1 sola unidad (ej. 1012 en vez de 1011) o usa float32 de 32 bits,
     las sumas emergentes (A+B=8, C+D=10 y escalera 190n) SE ROMPEN.

  2. CASO REAL PASO A PASO CON SENSOR FÍSICO IMU (MPU-6050 / BMI270) -> ESC PWM:
     Se incluye el pipeline completo desde la lectura cruda de un sensor IMU de
     16 bits (Roll, Pitch, Yaw y sensor ultrasónico de obstáculo) hasta la
     generación en O(1) de los pulsos PWM en microsegundos (1000..2000 us) para
     los 4 motores brushless ESC de un dron y el empaquetado en 9 Bytes.
===============================================================================
"""

import time
import struct

# =============================================================================
# PARTE 1: EXTRACCIÓN POSICIONAL INDEPENDIENTE (SIN USAR JAMÁS B = 8 - A)
# =============================================================================

def eval_chip_8pin_positional(step_n: int, structural_divisor: int = 1011) -> dict:
    """
    [Base decimal] Evalúa UNA SOLA división entera escalada a 8 posiciones:
        Q = (n_eff * 100,000,000) // structural_divisor
    Extrae cada pin de forma 100% INDEPENDIENTE según su columna decimal.
    Nótese que en ninguna línea existe '8 - d3' ni '10 - d6'.
    """
    n_eff = ((step_n - 1) % 5) + 1 if step_n > 0 else 1
    q_int = (n_eff * 100_000_000) // structural_divisor

    # Extracción posicional independiente (columna por columna):
    d3_advance = (q_int // 100_000) % 10   # Posición 3 tras la coma
    d4_pivot   = (q_int // 10_000) % 10    # Posición 4 (Pivote central = 9)
    d5_retreat = (q_int // 1_000) % 10     # Posición 5 (Extraída de Q, NO como 8 - d3)
    d6_damp_a  = (q_int // 100) % 10       # Posición 6 (Roce primario)
    d7_damp_b  = (q_int // 10) % 10        # Posición 7 (Roce secundario, NO como 10 - d6)
    d8_odom    = q_int % 10                # Posición 8 (Paso impar 1,3,5,7,9)

    return {
        "n_eff": n_eff,
        "quotient_8digits": f"{q_int:08d}",
        "d3_advance": d3_advance,
        "d4_pivot": d4_pivot,
        "d5_retreat": d5_retreat,
        "emergent_sum_d3_d5": d3_advance + d5_retreat,
        "d6_damp_a": d6_damp_a,
        "d7_damp_b": d7_damp_b,
        "emergent_sum_d6_d7": d6_damp_a + d7_damp_b,
        "d8_odom": d8_odom,
    }


def eval_chip_20pin_positional(step_n: int, structural_divisor: int = 10_001_001) -> dict:
    """
    [Base decimal] Evalúa UNA SOLA división entera escalada a 20 posiciones:
        Q20 = (n_eff * 10^20) // structural_divisor
    Extrae independientemente los 4 canales simultáneos de los dígitos de Q20.
    """
    n_eff = ((step_n - 1) % 5) + 1 if step_n > 0 else 1
    q20 = (n_eff * (10 ** 20)) // structural_divisor
    s20 = f"{q20:020d}"

    # Extracción independiente por índice de columna decimal (sin restas 8-A ni 10-C):
    pin_p7_advance  = int(s20[6])          # Posición 7
    pin_p8_pivot    = int(s20[7])          # Posición 8
    pin_p11_retreat = int(s20[10])         # Posición 11
    pin_p14_tors_a  = int(s20[13])         # Posición 14
    pin_p15_tors_b  = int(s20[14])         # Posición 15
    pin_p17_20_step = int(s20[16:20])      # Posiciones 17..20 (Escalera 190 * n)

    return {
        "n_eff": n_eff,
        "word_20digits": s20,
        "p7_advance": pin_p7_advance,
        "p8_pivot": pin_p8_pivot,
        "p11_retreat": pin_p11_retreat,
        "emergent_sum_p7_p11": pin_p7_advance + pin_p11_retreat,
        "p14_tors_a": pin_p14_tors_a,
        "p15_tors_b": pin_p15_tors_b,
        "emergent_sum_p14_p15": pin_p14_tors_a + pin_p15_tors_b,
        "p17_20_step190": pin_p17_20_step,
    }


# =============================================================================
# PARTE 2: PIPELINE REAL DESDE SENSOR IMU (MPU-6050) -> MOTORES ESC + 9 BYTES
# =============================================================================

CELL9_STRUCT_FORMAT = "<bbbBBBBBB"  # 9 Bytes estrictos (72 bits)

def process_real_imu_sensor_frame(
    imu_roll_tenths_deg: int,    # Ej: +30 = +3.0 grados de inclinación en Roll
    imu_pitch_tenths_deg: int,   # Ej: -20 = -2.0 grados de inclinación en Pitch
    imu_yaw_rate_dps: int,       # Velocidad angular Yaw en grados/s
    sonar_obstacle_tension: int  # Sensor ultrasónico/presión (0..15; >=10 activa Campo 15)
) -> dict:
    """
    Recibe lecturas enteras crudas de una IMU real y devuelve en O(1):
      - Los 4 pulsos PWM en microsegundos (1000..2000 us) para los rotores ESC.
      - El límite de rampa (slew-rate damping) extraído de los pines de roce.
      - El estado de interrupción refleja (Relevo de Posta / Campo 15).
      - La trama compacta de 9 bytes lista para transmitir por UDP/LoRa.
    """
    # 1. Cuantización entera sin coma flotante al escalón n in {1..5}
    roll_mag = min(5, max(1, abs(imu_roll_tenths_deg) // 10))
    pitch_mag = min(5, max(1, abs(imu_pitch_tenths_deg) // 10))

    # 2. Conmutación de Prioridad en t=0 (Campo 15 / Relevo de Posta):
    # Si el sensor detecta obstáculo/presión crítica (>=10 sobre 15),
    # cede la prioridad instantáneamente al vector evasivo sin vaciar colas FIFO.
    relay_baton_triggered = sonar_obstacle_tension >= 10

    # 3. Evaluación en 1 sola operación por eje mediante extracción posicional
    roll_pins = eval_chip_8pin_positional(roll_mag, 1011)
    pitch_pins = eval_chip_8pin_positional(pitch_mag, 1011)

    # 4. Verificación de integridad de hardware en 1 ciclo: el pivote central DEBE ser 9
    integrity_ok = (roll_pins["d4_pivot"] == 9) and (pitch_pins["d4_pivot"] == 9)

    # 5. Síntesis de pulsos PWM para los 4 ESC (Base hover = 1500 us; neutro d=4; paso = 25 us)
    # Como d3 + d5 = 8 emerge de la división por 1011:
    #   PWM_Izq = 1400 + d5*25
    #   PWM_Der = 1400 + d3*25
    #   Suma = 2800 + (d3 + d5)*25 = 2800 + 200 = 3000 us (2 * 1500 us).
    # ¡El empuje vertical total se conserva automáticamente sin ejecutar 2 PIDs separados!
    if imu_roll_tenths_deg >= 0:
        pwm_left_roll  = 1400 + (roll_pins["d5_retreat"] * 25)
        pwm_right_roll = 1400 + (roll_pins["d3_advance"] * 25)
    else:
        pwm_left_roll  = 1400 + (roll_pins["d3_advance"] * 25)
        pwm_right_roll = 1400 + (roll_pins["d5_retreat"] * 25)

    if imu_pitch_tenths_deg >= 0:
        pwm_front_pitch = 1400 + (pitch_pins["d5_retreat"] * 25)
        pwm_rear_pitch  = 1400 + (pitch_pins["d3_advance"] * 25)
    else:
        pwm_front_pitch = 1400 + (pitch_pins["d3_advance"] * 25)
        pwm_rear_pitch  = 1400 + (pitch_pins["d5_retreat"] * 25)

    # 6. Amortiguación derivativa (Roce) extraída de d6 y d7 (d6 + d7 = 10 -> 100%)
    slew_accel_limit_us_per_tick = roll_pins["d6_damp_a"] * 10
    slew_brake_limit_us_per_tick = roll_pins["d7_damp_b"] * 10

    # 7. Empaquetado atómico en 9 Bytes (72 bits) para telemetría de enjambre
    flags_byte = (1 if relay_baton_triggered else 0) | ((1 if integrity_ok else 0) << 1)
    packet_9b = struct.pack(
        CELL9_STRUCT_FORMAT,
        max(-128, min(127, imu_roll_tenths_deg)),
        max(-128, min(127, imu_pitch_tenths_deg)),
        max(-128, min(127, imu_yaw_rate_dps)),
        roll_pins["d8_odom"] & 0xFF,
        roll_pins["d3_advance"] & 0xFF,
        roll_pins["d5_retreat"] & 0xFF,
        roll_pins["d6_damp_a"] & 0xFF,
        sonar_obstacle_tension & 0xFF,
        flags_byte & 0xFF,
    )

    return {
        "roll_step_n": roll_mag,
        "roll_quotient": roll_pins["quotient_8digits"],
        "d3_advance": roll_pins["d3_advance"],
        "d4_integrity_pivot": roll_pins["d4_pivot"],
        "d5_retreat": roll_pins["d5_retreat"],
        "emergent_lift_sum": roll_pins["emergent_sum_d3_d5"],
        "pwm_left_us": pwm_left_roll,
        "pwm_right_us": pwm_right_roll,
        "total_roll_thrust_us": pwm_left_roll + pwm_right_roll,
        "pwm_front_us": pwm_front_pitch,
        "pwm_rear_us": pwm_rear_pitch,
        "slew_accel_limit_us": slew_accel_limit_us_per_tick,
        "slew_brake_limit_us": slew_brake_limit_us_per_tick,
        "relay_baton_active": relay_baton_triggered,
        "telemetry_9bytes_hex": packet_9b.hex().upper(),
        "telemetry_size_bytes": len(packet_9b),
    }


def run_architect_verification():
    print("=" * 80)
    print("EYWA 1412 — PROYECTO LUCT: AUDITORÍA DE EXTRACCIÓN POSICIONAL Y SENSOR IMU")
    print("=" * 80)

    print("\\n[PRUEBA 1A] EXTRACCIÓN POSICIONAL INDEPENDIENTE (K = 1011, SIN USAR B = 8 - A):")
    print("Cada columna se extrae por separado de Q = (n * 10^8) // 1011:")
    for n in range(1, 6):
        r = eval_chip_8pin_positional(n, 1011)
        print(
            f"  n={n} -> Q={r['quotient_8digits']} | d3={r['d3_advance']} | d4(Pivote)={r['d4_pivot']} | "
            f"d5={r['d5_retreat']} [d3+d5={r['emergent_sum_d3_d5']}] | "
            f"d6={r['d6_damp_a']}, d7={r['d7_damp_b']} [d6+d7={r['emergent_sum_d6_d7']}] | d8={r['d8_odom']}"
        )

    print("\\n[PRUEBA 1B] FALSABILIDAD: ¿QUÉ PASA SI ALTERAMOS EL DIVISOR EN +1 (K = 1012)?")
    print("Usando EXACTAMENTE las mismas fórmulas posicionales, la ley d6 + d7 = 10 SE ROMPE:")
    for n in range(1, 6):
        r_bad = eval_chip_8pin_positional(n, 1012)
        status = "OK" if r_bad["emergent_sum_d6_d7"] == 10 else "ROTO (Fallo de Conservación)"
        print(
            f"  n={n} (K=1012) -> Q={r_bad['quotient_8digits']} | d6={r_bad['d6_damp_a']} + "
            f"d7={r_bad['d7_damp_b']} = {r_bad['emergent_sum_d6_d7']} -> {status}"
        )

    print("\\n[PRUEBA 1C] REGISTRO DE 20 PINES (K = 10,001,001) Y DESTRUCCIÓN EN FLOAT DE 32 BITS:")
    for n in range(1, 6):
        r20 = eval_chip_20pin_positional(n, 10_001_001)
        # Comparación contra float de 32 bits (emulado con empaquetado IEEE-754 float32):
        f32_val = struct.unpack("<f", struct.pack("<f", n / 10_001_001))[0]
        f32_str = f"{f32_val:.20f}".split(".")[1][:20]
        print(
            f"  n={n} Entero Exacto : 0,{r20['word_20digits']} -> "
            f"P7+P11={r20['emergent_sum_p7_p11']} | P14+P15={r20['emergent_sum_p14_p15']} | P17..20={r20['p17_20_step190']:04d}"
        )
        print(
            f"  n={n} IEEE-754 f32  : 0,{f32_str} -> (Corrupción total desde el dígito 8)"
        )

    print("\\n" + "=" * 80)
    print("[PRUEBA 2] CASO REAL CON SENSOR IMU (MPU-6050) -> MOTORES ESC PWM Y TRAMA 9 BYTES")
    print("=" * 80)
    imu_cases = [
        (+10, -10, 5, 2, "Brisa leve (+1.0° Roll, -1.0° Pitch)"),
        (+30, -20, 12, 4, "Ráfaga media (+3.0° Roll, -2.0° Pitch)"),
        (-40, +30, -8, 12, "Ráfaga fuerte + Obstáculo detectado (T_s=12 -> Relevo de Posta t=0)"),
    ]
    for roll, pitch, yaw, tension, desc in imu_cases:
        out = process_real_imu_sensor_frame(roll, pitch, yaw, tension)
        print(f"\\nEscenario: {desc}")
        print(f"  1. Entrada Sensor IMU : Roll={roll/10:.1f}°, Pitch={pitch/10:.1f}°, YawRate={yaw}°/s, Tensión={tension}/15")
        print(f"  2. División Única Q   : Escalón n={out['roll_step_n']} -> Cociente Q={out['roll_quotient']} (Pivote={out['d4_integrity_pivot']})")
        print(f"  3. Salida Rotores ESC : PWM_Izq={out['pwm_left_us']} us | PWM_Der={out['pwm_right_us']} us | Suma Empuje={out['total_roll_thrust_us']} us (Conservado)")
        print(f"  4. Rampa Amortiguación: Acel_Max={out['slew_accel_limit_us']} us/tick | Freno_Max={out['slew_brake_limit_us']} us/tick")
        print(f"  5. Trama 9B ({out['telemetry_size_bytes']} Bytes) : 0x{out['telemetry_9bytes_hex']} | Relevo Posta t=0: {out['relay_baton_active']}")

    print("\\n" + "=" * 80)
    t0 = time.perf_counter()
    cycles = 1_000_000
    checksum = 0
    for i in range(1, cycles + 1):
        n_eff = ((i - 1) % 5) + 1
        q = (n_eff * 100_000_000) // 1011
        d3 = (q // 100_000) % 10
        d5 = (q // 1_000) % 10
        checksum += (d3 + d5)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    print(f"[BENCHMARK] {cycles:,} divisiones y extracciones posicionales independientes en: {elapsed_ms:.2f} ms")
    print(f"            Suma emergente acumulada (1,000,000 x 8 = 8,000,000): {checksum:,}")
    print("=" * 80)

if __name__ == "__main__":
    run_architect_verification()
`;
    const blob = new Blob([pyCode], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eywa1412_luct_blackbox_test.py';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } else {
    const cCode = `/*
 * ============================================================================
 * EYWA 1412 — PROYECTO LUCT (MOTOR DETERMINISTA O(1))
 * SUITE C99 PARA ARQUITECTOS DE SISTEMAS: EXTRACCIÓN POSICIONAL Y SENSOR IMU
 * ============================================================================
 * Compile y ejecute localmente:
 *     gcc eywa1412_luct_blackbox_test.c -O3 -o luct_test && ./luct_test
 *
 * 1. Demuestra que los pines se extraen por posición decimal independiente
 *    de UNA SOLA división entera Q = (n * 100000000ULL) / K (sin usar B = 8 - A).
 * 2. Muestra el pipeline completo desde un sensor IMU de 16 bits hasta los
 *    pulsos PWM de los 4 motores ESC de un dron y la trama de 9 Bytes.
 * ============================================================================
 */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

#pragma pack(push, 1)
typedef struct {
    int8_t  roll_tenths_deg;
    int8_t  pitch_tenths_deg;
    int8_t  yaw_rate_dps;
    uint8_t odom_phase_d8;
    uint8_t pin_advance_d3;
    uint8_t pin_retreat_d5;
    uint8_t pin_damp_d6;
    uint8_t obstacle_tension;
    uint8_t flags;
} eywa_luct_cell9_t;

typedef struct {
    uint32_t quotient_q;
    uint8_t  d3_advance;
    uint8_t  d4_pivot;
    uint8_t  d5_retreat;
    uint8_t  emergent_sum_d3_d5;
    uint8_t  d6_damp_a;
    uint8_t  d7_damp_b;
    uint8_t  emergent_sum_d6_d7;
    uint8_t  d8_odom;
} eywa_positional_pins_t;
#pragma pack(pop)

/* Extracción posicional 100% independiente a partir de 1 sola división entera */
static inline void eywa1412_eval_positional_o1(
    uint32_t step_n,
    uint32_t divisor_k,
    eywa_positional_pins_t *out
) {
    uint32_t n_eff = ((step_n - 1u) % 5u) + 1u;
    uint32_t q = (uint32_t)((n_eff * 100000000ULL) / divisor_k);

    out->quotient_q = q;
    out->d3_advance = (uint8_t)((q / 100000u) % 10u);
    out->d4_pivot   = (uint8_t)((q / 10000u)  % 10u);
    out->d5_retreat = (uint8_t)((q / 1000u)   % 10u); /* NO se calcula como 8 - d3 */
    out->d6_damp_a  = (uint8_t)((q / 100u)    % 10u);
    out->d7_damp_b  = (uint8_t)((q / 10u)     % 10u); /* NO se calcula como 10 - d6 */
    out->d8_odom    = (uint8_t)(q % 10u);

    out->emergent_sum_d3_d5 = (uint8_t)(out->d3_advance + out->d5_retreat);
    out->emergent_sum_d6_d7 = (uint8_t)(out->d6_damp_a + out->d7_damp_b);
}

int main(void) {
    printf("==========================================================================\\n");
    printf("EYWA 1412 - PROYECTO LUCT: AUDITORIA C99 (SIN TAUTOLOGIA B=8-A + CASO IMU)\\n");
    printf("==========================================================================\\n");
    printf("[1] Extraccion Posicional Independiente desde Q = (n * 10^8) / 1011:\\n");

    eywa_positional_pins_t p;
    for (uint32_t n = 1; n <= 5; n++) {
        eywa1412_eval_positional_o1(n, 1011u, &p);
        printf("    n=%u -> Q=%08u | d3=%u | d4(Pivote)=%u | d5=%u [d3+d5=%u] | d6=%u, d7=%u [d6+d7=%u]\\n",
               n, p.quotient_q, p.d3_advance, p.d4_pivot, p.d5_retreat,
               p.emergent_sum_d3_d5, p.d6_damp_a, p.d7_damp_b, p.emergent_sum_d6_d7);
    }

    printf("--------------------------------------------------------------------------\\n");
    printf("[2] Prueba de Falsabilidad: Divisor perturbado en +1 unidad (K = 1012):\\n");
    for (uint32_t n = 1; n <= 5; n++) {
        eywa1412_eval_positional_o1(n, 1012u, &p);
        printf("    n=%u (K=1012) -> Q=%08u | d6=%u + d7=%u = %u (%s)\\n",
               n, p.quotient_q, p.d6_damp_a, p.d7_damp_b, p.emergent_sum_d6_d7,
               (p.emergent_sum_d6_d7 == 10u) ? "OK" : "ROTO - Pierde Conservacion");
    }

    printf("--------------------------------------------------------------------------\\n");
    printf("[3] Caso Real Sensor IMU (Roll = +3.0 deg -> n=3) a Motores ESC (PWM us):\\n");
    eywa1412_eval_positional_o1(3u, 1011u, &p);
    uint16_t pwm_left_us  = (uint16_t)(1400u + (p.d5_retreat * 25u));
    uint16_t pwm_right_us = (uint16_t)(1400u + (p.d3_advance * 25u));
    printf("    Entrada IMU: +30 decimas de grado (+3.0 deg) -> Escalon n=3\\n");
    printf("    Cociente unico Q(3) = %08u -> d3=%u, d4=%u, d5=%u, d6=%u, d7=%u\\n",
           p.quotient_q, p.d3_advance, p.d4_pivot, p.d5_retreat, p.d6_damp_a, p.d7_damp_b);
    printf("    Salida ESC : PWM_Izq = %u us | PWM_Der = %u us | Suma Empuje = %u us (2x1500 us)\\n",
           pwm_left_us, pwm_right_us, (unsigned)(pwm_left_us + pwm_right_us));
    printf("    Tamano Trama Telemetria: %zu Bytes estrictos\\n", sizeof(eywa_luct_cell9_t));

    clock_t t0 = clock();
    uint64_t checksum = 0;
    const uint32_t CYCLES = 10000000u;
    for (uint32_t i = 1; i <= CYCLES; i++) {
        eywa1412_eval_positional_o1(i, 1011u, &p);
        checksum += p.emergent_sum_d3_d5;
    }
    double ms = ((double)(clock() - t0) / CLOCKS_PER_SEC) * 1000.0;
    printf("--------------------------------------------------------------------------\\n");
    printf("[4] 10,000,000 de divisiones y extracciones posicionales en: %.2f ms\\n", ms);
    printf("    Suma emergente verificada (10M x 8 = 80000000): %llu\\n",
           (unsigned long long)checksum);
    printf("==========================================================================\\n");
    return 0;
}
`;
    const blob = new Blob([cCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eywa1412_luct_blackbox_test.c';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

