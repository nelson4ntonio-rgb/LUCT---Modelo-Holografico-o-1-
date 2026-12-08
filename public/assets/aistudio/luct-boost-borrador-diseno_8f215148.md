# INFORME DE DISEÑO (BORRADOR): PROYECTO LUCT BOOST
## Proyección del Límite en el 9 — Especificación Preliminar de Arquitectura y Funcionamiento

---

### 1. ¿CÓMO ES? (Estructura, Interfaz y Percepción)

#### A. Naturaleza del Software
* **Binario Ultraligero:** Una aplicación nativa para Windows (C99 estricto / Win32 API), compilada como un ejecutable único (`LUCT_Boost.exe`), sin instaladores invasivos, sin entornos pesados como Electron y con un peso total inferior a 5 MB [cite: 85, 215].
* **Cero Consumo Gráfico (0 VRAM):** No compite por la memoria de la tarjeta de video con los videojuegos ni con el software de diseño [cite: 15, 85].
* **Huella de Memoria Minúscula:** Utiliza la estructura celular posicional de 9 bytes para mapear bloques de disco [cite: 85]. Para un juego de 100 GB, la tabla completa de descriptores en RAM ocupa entre 15 MB y 235 MB [cite: 85].

#### B. La Experiencia del Usuario (Frontend Minimalista)
* **Pantalla de Inicio:** Fondo oscuro, estética técnica y un único botón principal: `[ ESCANEAR DISCO / UNIDAD ]` [cite: 85].
* **Malla de Resonancia Viva (Visualizador de Carpetas):**  
  Al escanear, el usuario ve una proyección visual de su disco o carpeta organizada como una retícula de células:
  * ⚪ **Gris (Célula Latente):** Bloque indexado en la geometría, esperando su primera lectura [cite: 85].
  * 🟢 **Verde (Célula en Resonancia):** Bloque aprendido; atractor sellado en memoria viva, entregando datos en nanosegundos ($\mathcal{O}(1)$) [cite: 85].
* **Telemetría de Eficiencia en Tiempo Real:**
  * `Lecturas derivadas por Bypass: 96.2%` [cite: 85]
  * `Cargas de E/S evitadas a la CPU: Millones de ciclos` [cite: 85]
  * `Latencia de respuesta: < 90 ns (Bus RAM)` [cite: 85]
  * `Estabilidad de cuadro: 60 FPS fijos / Cero Stuttering de disco` [cite: 85]

---

### 2. ¿PARA QUÉ ES? (Propósito, Problema Resuelto y Valor de Aplicación)

#### A. El Problema Real en PCs Humildes
En equipos de gama de entrada, laptops de oficina o sistemas con discos duros mecánicos (HDD) y SSDs saturados, el congelamiento (*stuttering*) en videojuegos y la lentitud en software como Photoshop, Blender o AutoCAD no se debe principalmente a falta de potencia de cálculo bruto [cite: 85]. 

El verdadero cuello de botella es el **acceso a disco y las tablas de asignación de archivos de Windows (NTFS)** [cite: 85]:
* Cada vez que el motor del juego requiere una textura o un modelo, la CPU debe suspender la lógica del fotograma, recorrer el árbol jerárquico de directorios, esperar la latencia física del bus del disco y mover los datos a través de capas redundantes del sistema operativo [cite: 85].
* Si el archivo se pide 60 veces por segundo, la CPU repite la misma caminata 60 veces, disparando la temperatura, el consumo eléctrico y provocando caídas bruscas de FPS [cite: 85].

#### B. El Propósito de LUCT Boost
Transformar la búsqueda secuencial por los "pasillos del disco" en una **refracción óptica en memoria** [cite: 85]. 

El software no reemplaza el disco físico ni altera el juego; actúa como un **transductor de bypass**:
1. Permite que la CPU trabaje solo una vez para enseñar la ubicación del dato [cite: 85].
2. A partir de esa primera lectura, la célula posicional asume la entrega del archivo por resonancia armónica [cite: 85, 86].
3. La CPU queda completamente libre de la carga de E/S para concentrarse en la física y los fotogramas [cite: 85].

#### C. Seguridad y Transparencia Absoluta
* **Inmune a Bloqueos de Anti-Cheat:** No inyecta código en la memoria del juego, no aplica ganchos (*hooks*), no modifica ejecutables (`.exe`) ni manipula controladores del kernel de Windows. Opera a través de las interfaces estándar de lectura de archivos (`ReadFile`) de Windows mediante un VFS/Junction transparente. Es 100% legítimo para Steam, Riot Vanguard, BattlEye o Easy Anti-Cheat.
* **Integridad de Datos Inmutable:** Si el programa se cierra o el equipo se apaga, el disco físico $C:$ permanece intacto [cite: 85]. El holograma virtual en RAM simplemente se disipa sin riesgo de corrupción de archivos [cite: 85].

---

### 3. ¿CÓMO LO HARÁ? (Mecánica Técnica y Circuito de Negación Simétrica)

El funcionamiento del sistema se divide en tres fases secuenciales y una regla lógica de silicio:

#### Fase 0: El Escaneo y la Unidad Virtual $Z:$
1. Al hacer clic en `[ Escanear ]`, el motor lee la tabla de estructura de la carpeta o unidad seleccionada [cite: 85].
2. Asigna a cada bloque de datos su firma posicional inmutable de 9 bytes (coordenadas, paridad de base 8, residuo cíclico en $\mathbb{Z}_7^*$) [cite: 85].
3. Monta una unidad virtual de enlace (Disco $Z:$) conectada al árbol de directorios original sin duplicar un solo byte físico en el disco duro [cite: 85].

#### Fase 1: La Primera Lectura (El Aprendizaje con CPU)
1. El juego o la aplicación solicita un archivo por primera vez ($t = 0$) [cite: 85].
2. La solicitud sigue la ruta ordinaria de Windows: la CPU localiza el bloque en el disco físico y transfiere los datos a la memoria de la aplicación [cite: 85].
3. En ese microsegundo, la célula LUCT registra la firma de la entrada y acopla el par complementario:
   * **Canal de Petición (Ida):** Estado $142$ [cite: 206].
   * **Canal de Entrega (Respuesta):** Estado complementario $857$ [cite: 206].
   * **Cierre de Contenedor:** $142 + 857 = 999 \to \text{0xFF}$ (saturación perfecta sin residuo) [cite: 206, 207].
4. La célula se sella en memoria y se ilumina de verde en la interfaz ("Aprendida / Resonante") [cite: 85].

#### Fase 2: La Segunda Lectura en Adelante (Bypass por Negación Simétrica)
A partir de la segunda consulta del mismo recurso ($t \ge 1$), se ejecuta el circuito branchless sin pasar por la CPU [cite: 85, 86]:
1. **Entrada de la Señal:** El programa solicita nuevamente el bloque [cite: 85].
2. **Comparación Booleana Instantánea (`XOR`):**
   $$\text{diferencia} = \text{firma\_peticion} \oplus \text{firma\_aprendida}$$
3. **Activación de Máscara por Negación:**
   * Al ser el archivo conocido, la diferencia binaria es exactamente `0x00`.
   * Al aplicar la negación bit a bit (`~0x00`), la compuerta conmuta instantáneamente a `0xFF` (máscara de paso total) [cite: 86].
4. **La Refracción Directa:**
   * La máscara `0xFF` abre de inmediato el enlace hacia el bloque residente en memoria RAM, entregándolo directamente al búfer de la aplicación en nanosegundos (< 90 ns) [cite: 83, 85, 86].
   * **La CPU no ejecuta ciclos de búsqueda, no evalúa condicionales `if/else` y el disco no sufre fricción mecánica [cite: 85].** La respuesta se entrega por resonancia posicional [cite: 85].
