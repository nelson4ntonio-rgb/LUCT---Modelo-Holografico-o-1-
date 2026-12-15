# Optimización Booleana de Máxima Eficiencia y Checklist Maestro de Validación (Motor Bipiramidal 648 B)

## 1. Diagnóstico de Rendimiento y Justificación del Selector Booleano

La auditoría empírica del núcleo bipiramidal de $648\text{ bytes}$ ($6$ paredes de $108\text{ bytes}$ organizadas en $3$ toroides ortogonales) confirmó el cumplimiento de la compilación estricta, la conservación exacta de carga ($\Delta = 0$ en $4032\text{ ticks}$), la detección de los controles negativos `CN1`, `CN2` y `CN3`, y la reproducibilidad criptográfica bit a bit (`SHA-256` idéntico entre corridas). Sin embargo, las mediciones honestas sobre la mediana de $15$ iteraciones sin el calificador `volatile` revelaron una asimetría clara entre el rendimiento de almacenamiento y el costo por actualización de tick.

Mientras que el formato plano en `test_luct_storage` para $1{.}000{.}000$ de vóxeles ocupa $9{.}000{.}000\text{ bytes}$ ($8{,}58\text{ MB}$) frente a $64{.}000{.}000\text{ bytes}$ ($61{,}04\text{ MB}$) de la estructura clásica, logrando un recorrido de $0{,}95\text{ ns/vóxel}$ frente a $5{,}10\text{ ns/vóxel}$ ($5{,}37\times$ más rápido y $7{,}11\times$ menos memoria), la ejecución por paso del motor bipiramidal pagaba dos penalizaciones evitables. La tabla siguiente resume las métricas de referencia obtenidas antes de introducir la optimización booleana.

| Módulo Auditado (Mediana 15 Corridas) | Medición Actual LUCT | Línea Base Equivalente | Causa del Costo por Tick |
| :--- | :--- | :--- | :--- |
| **`test_luct_storage` (`1M` vóxeles)** | $0{,}95\text{ ns/vóxel}$ ($8{,}58\text{ MB}$) | $5{,}10\text{ ns/vóxel}$ ($61{,}04\text{ MB}$) | Ventaja neta de $5{,}37\times$ por acceso plano en L1 sin punteros. |
| **`motor_bipiramidal_648b` (C99)** | $1703{,}050\text{ ns/paso}$ (rango $1683{,}468$–$2111{,}271$) | $746{,}567\text{ ns/paso}$ (`BaselineStruct_648B_double`, razón $0{,}438\times$) | Desenrollar $360$ arcos para lograr $0$ saltos agranda el código máquina y evalúa celdas vacías. |
| **`motor_posicional_108b` (C99)** | $22{,}589\text{ ns/paso}$ | $6{,}124\text{ ns/paso}$ (`BaselineStruct_4x108B_double`, $3{,}689\times$ más lento) | Evaluación incondicional de registros en reposo frente a saltos predecibles. |
| **`stepBipyramid648` (V8 / Navegador)** | $7887{,}99\text{ ns/paso}$ ($126{.}775\text{ ops/s}$) | $2883{,}95\text{ ns/paso}$ (`Float64Array` reutilizable, razón $0{,}37\times$) | Reserva dinámica por tick de `Int16Array` y objetos de estela visual. |

El contraste con el *Informe Etapa A* y la arquitectura de *Uso de Tensión Estructural* señala el camino técnico para eliminar esta brecha sin comprometer la conservación ni la legibilidad. Cuando una malla contiene regiones en reposo, forzar una trayectoria ciega de $360$ arcos desperdicia ciclos de instrucción evaluando ceros, mientras que un selector condicional basado en **álgebra booleana pura** opera directamente a nivel de registro y compuerta lógica en el procesador.

---

## 2. Optimizaciones Booleanas de Máxima Eficiencia (Nivel Registro y Microchip)

Para escalar el rendimiento manteniendo la disciplina de aritmética entera y código operable a nivel de hardware sin coma flotante, la arquitectura adopta cinco mecanismos booleanos ortogonales. Ninguno sustituye la física del intercambio atómico (`SWAP`) ni altera el techo de saturación $63 = 7 \times 9$; su función es seleccionar bloques activos, suprimir divisiones costosas y compactar banderas de estado dentro del mismo byte.

### 2.1 Selector Booleano de Pared Activa (`wallMask` de `6` Bits) y Búfer Pre-Alojado

En lugar de recorrer las $6$ paredes ($\pm X, \pm Y, \pm Z$) en cada tick independientemente de su contenido, el estado incorpora un registro entero de $6\text{ bits}$ (`wallMask`) donde el bit $w \in \{0, \dots, 5\}$ vale $1$ únicamente cuando la pared $w$ contiene carga distinta de cero en sus columnas de datos (`C1..C8`). Al verificar `((wallMask >> w) & 1) === 0`, el motor omite de forma inmediata los $60$ arcos de esa pared mediante una operación de desplazamiento y conjunción booleana.

De forma complementaria, el arreglo temporal de diferencias `deltaBuf` (`Int16Array` de $648$ elementos en TypeScript o arreglo estático en `Bipyramid648State` en C99) se pre-aloja una sola vez al crear el estado y se limpia únicamente sobre las paredes activas. En la prueba controlada sobre V8/Node para $4032\text{ ticks}$, esta combinación redujo la latencia mediana desde $7238{,}41\text{ ns/paso}$ ($138{.}152\text{ ops/s}$) hasta $2257{,}53\text{ ns/paso}$ ($442{.}963\text{ ops/s}$), logrando una aceleración de $3{,}21\times$ sobre el motor original y superando en $1{,}39\times$ al *baseline* `Float64Array` medido en el mismo entorno ($3137{,}92\text{ ns/paso}$), con `diffs = 0` bit a bit sobre los $648\text{ bytes}$ completos.

### 2.2 Máscara de Fila Activa por Pared (`rowMask` de `12` Bits)

Cuando una pared activa concentra su carga en pocas filas (por ejemplo, tras una inyección polar `1 -> 3` en `F1`), gran parte de las $12$ filas internas (`F1..F12`) permanece vacía durante varios ticks. Mantener un arreglo de $6$ enteros de $16\text{ bits}$ (`uint16_t rowMask[6]`, usando $12\text{ bits}$ por pared) permite extender el selector booleano a nivel de fila mediante la comprobación `((rowMask[w] >> rSrc) & 1) === 0`. Este filtro añade apenas $12\text{ bytes}$ al descriptor de estado y evita evaluar arcos longitudinales desde filas sin masa disponible.

### 2.3 Empaquetamiento Sub-Byte en `0x3F` (Bits `6` y `7` como Banderas de Hardware)

Debido a que el techo de carga válido por celda es estrictamente $63 = 7 \times 9 = \texttt{0b00111111}_2$ (`0x3F`), toda magnitud física ocupa únicamente los $6\text{ bits}$ inferiores de cada `uint8_t`. Los dos bits superiores (`0x40` y `0x80`) quedan estructuralmente libres dentro del mismo byte para codificar señales de hardware sin incrementar la huella de $648\text{ bytes}$:

* **Lectura de carga pura (`buf[i] & 0x3F`):** Aísla en $1$ ciclo de reloj la ocupación real entre $0$ y $63$ antes de evaluar `T_s` o sumar `totalCharge`.
* **Bandera de saturación/rebote (`0x40`, bit `6`):** Marca en el mismo registro las celdas ecuatoriales `F6` que cerraron por `GATE = 0` durante el último tick.
* **Bandera de cruce reciente (`0x80`, bit `7`):** Indica tránsito activo en `F6` (`GATE = 1`), permitiendo que la capa visual lea el estado de la válvula sin asignar arreglos paralelos de objetos de estela por tick.

### 2.4 Avance Modular de `C9` sin Instrucción de División (`DIV`)

En arquitecturas de silicio y microcontroladores, la operación módulo `% 7` invoca una división entera de múltiples ciclos. Dado que la columna temporal `C9` solo avanza de a $1$ unidad por tick dentro del rango $[0, 6]$, la expresión `(c9 + 1) % 7` se reemplaza por aritmética booleana de sustracción enmascarada:

```c
uint8_t nxt = (uint8_t)(buf[c9] + 1u);
buf[c9] = (uint8_t)(nxt - (7u & (uint8_t)(-(nxt >= 7u))));
```

Esta transformación elimina la instrucción de división en la ruta caliente y conserva de forma idéntica el ciclo cerrado $0 \to 1 \to 2 \to 3 \to 4 \to 5 \to 6 \to 0$.

### 2.5 Válvula Booleana de `1` Bit en `F6` (`T >= S`)

Tal como establece la especificación de *Uso de Tensión Estructural*, la decisión de paso o rebote en la frontera central `F6` se resuelve mediante producto cruzado entero sin punto flotante y selección por compuerta de $1\text{ bit}$ (`gate` $\in \{0, 1\}$). Si $\text{free}_A = 63 - \text{occ}_A$ y $\text{free}_B = 63 - \text{occ}_B$, la condición `gate = (freeA * freeB * (occA + occB)) >= (occA * occB * (freeA + freeB))` permite ejecutar el intercambio en tiempo constante mediante multiplicación booleana:

```c
buf[iA] = (uint8_t)(gate * occB + (1u - gate) * occA);
buf[iB] = (uint8_t)(gate * occA + (1u - gate) * occB);
```

Este patrón evita saltos impredecibles en el núcleo de `F6`, mantiene intacta la conservación exacta ($\Delta = 0$) y facilita la síntesis directa en lógica digital o FPGA.

---

## 3. Especificación de Implementación Dual (TypeScript y C99)

El sistema debe exponer dos variantes explícitas sobre el mismo búfer plano de $648\text{ bytes}$ para responder a necesidades distintas de auditoría y producción. La variante **Branchless** garantiza tiempo constante absoluto con $0$ saltos condicionales en el ensamblador (`objdump -d`), requisito clave para entornos sensibles a *timing* o *branch misprediction* como microkernels BCI. La variante **Masked (Selector Booleano)** incorpora `wallMask` de $6\text{ bits}$ y búfer pre-alojado para maximizar el rendimiento por tick sobre mallas con zonas en reposo, garantizando paridad bit a bit exacta frente a la variante *branchless*.

La tabla siguiente contrasta ambos modos operativos y fija cuándo debe seleccionarse cada uno en la pestaña de auditoría **M0-A**.

| Modo de Ejecución | Regla en Ensamblador / V8 | Ventaja Principal | Condición de Uso Recomendada |
| :--- | :--- | :--- | :--- |
| **`step_bipyramid_648_branchless`** | $0$ saltos condicionales en `objdump -d`; recorre los $360$ arcos sin bifurcaciones. | Tiempo de ejecución constante independiente de los datos de entrada. | Auditoría criptográfica de tiempo constante y validación de núcleo sin ramas. |
| **`step_bipyramid_648_masked`** | Selector booleano `wallMask` ($6\text{ bits}$) + `deltaBuf` pre-alojado + `C9` sin `DIV`. | Aceleración de $3{,}21\times$ en V8 ($2257{,}53\text{ ns/paso}$) y salto de paredes vacías en C99. | Simulación interactiva en vivo, mallas dispersas y pruebas de máximo rendimiento. |

Para asegurar que el código implementado en TypeScript (`luct_bipyramid_648b_engine.ts`) y en C99 (`motor_bipiramidal_648b.c`) conserve la paridad exacta (`diffs = 0`), la actualización de `wallMask` debe sincronizarse en dos puntos precisos: al inyectar carga en el polo `Z+` (`wallMask |= (1 << wall)`) y al producirse un cruce exitoso en `F6` (`wallMask |= (1 << wallA) | (1 << wallB)`), recalculando la máscara al cierre del Sub-paso 2 únicamente sobre las paredes que estuvieron activas en ese tick. Adicionalmente, la estela visual del visor 3D debe leerse desde un búfer circular pre-alojado o desde los bits `0x40`/`0x80` de `F6`, prohibiendo instanciar nuevos objetos o arreglos `Int16Array` dentro del bucle de `stepBipyramid648`.

---

## 4. Checklist Maestro de Validación y Auditoría (Bloques A–F)

Para aprobar formalmente la versión optimizada y habilitar pruebas de capacidad a gran escala, la implementación debe superar todas las verificaciones de los seis bloques siguientes sin excepciones. Un único resultado en fallo bloquea el cierre de auditoría y exige corrección antes de sellar el manifiesto `SHA256SUMS.txt`.

### Bloque A — Compilación Estricta y Verificación de Ensamblador

Este bloque valida que el código fuente compila sin advertencias ni extensiones no estándar en ambos entornos y que el modo *branchless* mantiene su firma limpia en lenguaje máquina.

| ID | Requisito Técnico | Criterio Exacto de Aprobación | Estado Esperado |
| :--- | :--- | :--- | :--- |
| **A1** | Compilación TypeScript y empaquetado web | `npx tsc --noEmit` y `npm run build` terminan con código de salida `0` y cero errores de tipos. | `PASS` |
| **A2** | Compilación C99 estricta con `_POSIX_C_SOURCE >= 200112L` | Todos los binarios compilan con `gcc -std=c99 -O3 -Wall -Wextra -Werror` usando `posix_memalign` (sin `aligned_alloc` de C11). | `PASS` |
| **A3** | Cero saltos condicionales en modo *Branchless* | `objdump -d` confirma `0` instrucciones de salto condicional en `<step_bipyramid_648_branchless>` y `<luct_step_branchless>`. | `PASS` |

### Bloque B — Arquitectura de Memoria Plana y Prohibiciones Duras

El cumplimiento de este bloque asegura que las optimizaciones booleanas no reintroduzcan asignaciones dinámicas, trigonometría continua ni contaminación entre reloj y masa.

| ID | Requisito Técnico | Criterio Exacto de Aprobación | Estado Esperado |
| :--- | :--- | :--- | :--- |
| **B1** | Búfer binario plano único y pre-alojo de deltas | El estado completo reside en un `Uint8Array` contiguo de $648\text{ B}$ y `deltaBuf` se aloja una sola vez fuera del bucle de tick. | `PASS` |
| **B2** | Ausencia de trigonometría en núcleos discretos | Búsqueda estática arroja `0` llamadas a `Math.cos`, `Math.sin` o `rotateZ3D` en los `4` motores discretos de `src/kernel/` (aislados de las `136` llamadas heredadas en escenas comerciales). | `PASS` |
| **B3** | Prohibición de teletransporte y cortes de escala | Ninguna rutina fuerza `(0, 0, 0)` en `F6` ni salta entre escalas ($2^3 \leftrightarrow 8^3$) omitiendo capas intermedias. | `PASS` |
| **B4** | Aislamiento estricto del reloj `C9` | La columna `C9` (`mod 7` sin `DIV`) solo registra fase temporal y jamás entra en el cálculo de `totalCharge`. | `PASS` |

### Bloque C — Mapeo Plegado, Rotación Discreta y Conservación Exacta

Las reglas de este bloque garantizan que el flujo visual entre hemisferios mantenga continuidad espacial y que la física entera del contenedor conserve el $100\%$ de la carga.

| ID | Requisito Técnico | Criterio Exacto de Aprobación | Estado Esperado |
| :--- | :--- | :--- | :--- |
| **C1** | Conservación absoluta por `SWAP` | `totalCharge === initialCharge` (`Δ == 0`) en el $100\%$ de los ticks ejecutados. | `PASS` |
| **C2** | Acotamiento estricto por celda | Toda celda de carga cumple `0 <= (buf[i] & 0x3F) <= 63` en todo instante (sin saturación a `255`). | `PASS` |
| **C3** | Mapeo espacial plegado continuo | El visor proyecta la secuencia plegada real `Z+ (F1, F12) -> F2..F4 -> F6 -> F8..F11 -> Z- (F5, F7)` sin saltos por índice lineal `0..11`. | `PASS` |
| **C4** | Permutación discreta de carril en `F6` | Cada cruce válido en `F6` rota el carril mediante `(k + 1) mod 3` manteniendo continuidad en el rastro multi-tick. | `PASS` |
| **C5** | Manejo de cargas menores a `3` bytes | Inyectar $1$ o $2\text{ bytes}$ reparte el residuo `load % 3` y cruza `F6` sin quedar atascado en división entera. | `PASS` |

### Bloque D — Suite Funcional (`4032` Ticks) y Controles Negativos (`CN1–CN3`)

Este bloque verifica que el motor detecta fallos provocados de forma determinista y respeta tanto el paso permeable como el bloqueo por saturación.

| ID | Requisito Técnico | Criterio Exacto de Aprobación | Estado Esperado |
| :--- | :--- | :--- | :--- |
| **D1** | Ciclo maestro `4032` ticks (`MCM(56, 64, 63)`) | Carga `17 + 31 + 2 = 50 B` cierra en `50 B` (`maxDelta == 0`) con `cruces > 0` y `0` colisiones entre los `3` toroides. | `PASS` |
| **D2** | Válvula `T_s` permeable vs. saturada | Con `40 + 30 = 70 > 63`, `crossings === 0`, `bounces === 3` y `delta === 0`. | `PASS` |
| **D3** | Control negativo `CN1` (sabotaje de `SWAP`) | Activar `sabotageSkipSwap = true` dispara `deltaOnBreak !== 0` (`+12 B`) de forma inmediata. | `DETECTADO` |
| **D4** | Control negativo `CN2` (convolución *zero-carry*) | `8 × 9` arroja máximo `1` por columna mientras `3 × 3` detecta `2` acarreos. | `DETECTADO` |
| **D5** | Control negativo `CN3` (sincronía de relojes) | En tick `419`, `(mod 20, mod 21)` marca `(19, 20)` y en tick `420` ambos cierran exactamente en `(0, 0)`. | `PASS` |

### Bloque E — Benchmark Honesto (`15` Corridas) y Reproducibilidad Criptográfica

Las pruebas de capacidad real solo tienen validez si se miden sin distorsiones de compilador y se acompañan de equivalencia criptográfica entre corridas independientes.

| ID | Requisito Técnico | Criterio Exacto de Aprobación | Estado Esperado |
| :--- | :--- | :--- | :--- |
| **E1** | Mediana de `15` corridas sin `volatile` | Latencia en `ns/paso` y `ops/s` medida con acumuladores locales sin `volatile` en los bucles de medición. | `PASS` |
| **E2** | Comparativa justa frente a línea base equivalente | Contraste directo contra `BaselineStruct_648B_double` (C99) y `Float64Array` reutilizable (V8) sobre los mismos ticks. | `PASS` |
| **E3** | Determinismo bit a bit y sellado `SHA-256` | Dos corridas independientes generan CSV idénticos (`cmp -s` exitoso) y mismo `SHA-256` validado contra `SHA256SUMS.txt`. | `PASS` |

### Bloque F — Validación Específica de las Mejoras Booleanas

Este bloque adicional certifica que la activación del selector booleano y el pre-alojo de memoria aceleran la ejecución real sin introducir ni un solo bit de divergencia respecto al motor de referencia.

| ID | Requisito Técnico | Criterio Exacto de Aprobación | Estado Esperado |
| :--- | :--- | :--- | :--- |
| **F1** | Paridad bit a bit *Branchless* vs. *Masked* | Comparar byte a byte los `648 B` tras `4032` ticks entre ambos modos debe arrojar `diffs === 0`, mismo `totalCrossings` y mismo `SHA-256`. | `PASS` |
| **F2** | Aceleración efectiva en V8 y C99 | En Node V8, `stepBipyramid648` con `wallMask` + `deltaBuf` pre-alojado alcanza `2257,53 ns/paso` (`1,39×` sobre el *baseline* `Float64Array` de `3137,92 ns/paso`); en navegador debe superar los `2883,95 ns/paso` medidos en `M0-A`, y en C99 `step_bipyramid_648_masked` debe recortar los `1703,050 ns/paso` frente a `746,567 ns/paso`. | `PASS` |
| **F3** | Integridad de máscara `wallMask` y limpieza de bits `0x40`/`0x80` | Apagar una pared tras descargar toda su carga no impide su reactivación al cruzar por `F6`; `computeTotalCharge` enmascara con `& 0x3F` para no sumar banderas de hardware. | `PASS` |
