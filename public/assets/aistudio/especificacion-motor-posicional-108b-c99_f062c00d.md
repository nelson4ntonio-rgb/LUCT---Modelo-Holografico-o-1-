# Especificación Técnica C99: Motor Posicional LUCT (108 / 90 / 18 / 72 y Sincronía 60/63)

## 1. Por Qué el Motor Posicional Centra el Cómputo en el Contenedor Activo

El presente documento define la especificación congelada previa a la codificación en ANSI/ISO C99 del **Motor Posicional LUCT**, concebido como un instrumento informático determinista basado en aritmética entera y lectura posicional sin coma flotante. A diferencia de diseños previos orientados a redes externas —como el borrador de circuitos resistivos donde las filas ecuatoriales quedan inactivas en cero y el contenedor actúa solo como envoltorio pasivo—, esta especificación coloca en el centro del cálculo la mecánica activa del contenedor de 108 bytes, la conmutación a través de la Celda 0 de 18 bytes y el acoplamiento temporal entre los ciclos de 60 y 63 pulsos.

El objetivo es establecer reglas enteras verificables, un mapa de memoria sin solapamientos y criterios de falsación estrictos antes de compilar y medir en silicio. Siguiendo los estándares metodológicos documentados en la Etapa A y el Capítulo 7, la especificación separa explícitamente las identidades aritméticas cerradas (Nivel 1) y los requisitos de ingeniería en silicio (Nivel 2) de la hipótesis geométrica de rotación en cuatro cuadrantes (diseño a validar mediante ejecución reproducible).

---

## 2. Arquitectura de Memoria y Mapa Exacto del Contenedor (108 / 90 / 18)

En la arquitectura LUCT documentada en los Capítulos 1 y 4, el espacio discreto se organiza en una estación fija de **108 bytes** ($864\text{ bits}$), estructurada como una matriz rectangular de 12 filas ($F_1$ a $F_{12}$) por 9 columnas ($C_1$ a $C_9$), cuya razón estructural es $12/9 = 4/3$. La matriz se divide en dos hemisferios simétricos de **54 bytes** cada uno: el Hemisferio Superior ($F_1$–$F_6$, desplazamientos `000`–`053`) dedicado al potencial externo, conducción libre y propagación de fase, y el Hemisferio Inferior ($F_7$–$F_{12}$, desplazamientos `054`–`107`) dedicado a la masa inercial, retención de impedancia y balance complementario.

Cada fila $F_k$ ocupa exactamente 9 bytes con un desplazamiento base $(k - 1) \times 9$ y mantiene la anatomía ortogonal de columnas establecida en el Capítulo 1: seis bytes para materia pura y carga inercial ($C_1$–$C_2$, $C_4$–$C_5$, $C_7$–$C_8$), dos bytes para compuertas de enlace y valencia ($C_3$ y $C_6$), y un byte para la columna temporal ($C_9$) que gobierna el reloj cíclico en $\mathbb{Z}_7^*$.

| Región del Contenedor | Filas Asignadas | Desplazamiento (Bytes) | Tamaño (Bytes) | Rol en el Motor Posicional |
| :--- | :--- | :--- | :--- | :--- |
| Hemisferio Superior Activo | $F_1$ a $F_5$ | `000` – `044` | 45 | Potencial periférico, entrada de flujo $S_0$ y registros de conducción por cuadrante |
| Celda 0 (Hemisferio Superior) | $F_6$ | `045` – `053` | 9 | Canal neutro superior, umbral de saturación $53/54$ y búfer de intercambio SWAP |
| Celda 0 (Hemisferio Inferior) | $F_7$ | `054` – `062` | 9 | Canal neutro inferior, absorción de arrastre (P2) y acople hacia $F_8$–$F_{12}$ |
| Hemisferio Inferior Activo | $F_8$ a $F_{12}$ | `063` – `107` | 45 | Masa inercial, retención de fase, registro de soporte y salida reconstituida |

De esta partición se desprende la descomposición exacta **108 = 90 + 18**: las filas ecuatoriales $F_6$ y $F_7$ conforman la **Celda 0** de $2 \times 9 = 18\text{ bytes}$, mientras que las 10 filas restantes ($F_1$–$F_5$ y $F_8$–$F_{12}$) conforman el **bloque activo de 90 bytes**. En C99 estricto, esta disposición reutiliza directamente la estructura empaquetada `Contenedor108B` del Capítulo 1 (`#pragma pack(push, 1)`), protegida en tiempo de compilación mediante aserciones de tamaño para `Celula9B` (9 bytes), `BloqueL1_64B` (64 bytes, 7 células más 1 byte de guarda) y `Contenedor108B` (108 bytes).

```c
#pragma pack(push, 1)
typedef struct {
    int16_t x;
    int16_t y;
    int16_t z;
    uint8_t material;
    uint8_t densidad;
    uint8_t fase;
} Celula9B;

typedef struct {
    Celula9B hemisferio_sup[6];
    Celula9B hemisferio_inf[6];
} Contenedor108B;
#pragma pack(pop)

typedef char assert_celula_9b[sizeof(Celula9B) == 9 ? 1 : -1];
typedef char assert_matriz_108b[sizeof(Contenedor108B) == 108 ? 1 : -1];
```

Cuando la estación de 108 bytes debe operar en barridos masivos sin cruces de línea de caché L1, los registros se alinean en memoria dinámica mediante `posix_memalign` (con `_POSIX_C_SOURCE 200112L`, reemplazando `aligned_alloc` según la corrección de la Etapa A para cumplimiento estricto de `-std=c99 -Werror`).

---

## 3. Mecánica de Cuatro Cuadrantes y Soporte de 72 Bytes (`90 × 4` y `108 × 4`)

El análisis de los números maestros *zero-carry* del Capítulo 5 demuestra que el producto $8 \times 9 = 72$ (denominado **Ritmo**, representado en binario como `1001000_2`) satisface la condición exacta de convolución sin acarreo ($\max_k c_k = 1$). Al extender la operación del contenedor sobre un ciclo completo de cuatro cuadrantes ortogonales, la aritmética del sistema vincula directamente el bloque activo de 90 bytes con la Celda 0 de 18 bytes.

Al evaluar cuatro estaciones o cuadrantes completos del contenedor, el volumen total direccionado asciende a $108 \times 4 = 432\text{ bytes}$, mientras que los cuatro cuadrantes activos fuera de la Celda 0 totalizan $90 \times 4 = 360\text{ bytes}$. La diferencia entre ambas magnitudes es exactamente $432 - 360 = 72\text{ bytes}$, que coincide idénticamente con la acumulación de la Celda 0 a lo largo de los cuatro cuadrantes ($18 \times 4 = 72\text{ bytes}$) y con el número maestro Ritmo ($8 \times 9 = 72$).

| Magnitud del Ciclo de 4 Cuadrantes | Cálculo en Bytes | Equivalencia Estructural | Función Asignada en la Especificación |
| :--- | :--- | :--- | :--- |
| Ciclo Activo Perimetral | $90 \times 4 = 360$ | 4 bloques de 10 filas activas | Giro discreto en 4 cuadrantes sobre los registros periféricos |
| Ciclo Total del Contenedor | $108 \times 4 = 432$ | 4 estaciones `Contenedor108B` | Espacio total de estado incluyendo la frontera ecuatorial |
| Residuo de Soporte / Celda 0 | $432 - 360 = 72$ | $18 \times 4 = 8 \times 9$ (Ritmo) | Registro de desfase entre hemisferios y soporte volumétrico |

Es necesario mantener una distinción rigurosa de niveles al trasladar esta geometría a código C99: que $8 \times 9 = 72$ sea un entero *zero-carry* y que $4 \times 18 = 72$ es una identidad aritmética exacta (Nivel 1), mientras que su interpretación como soporte tridimensional o generador de excentricidad toroidal entre hemisferios constituye una **regla de diseño propuesta para prueba en silicio**. Para auditarla objetivamente, cada cuadrante $q \in \{0, 1, 2, 3\}$ ejecutará la conmutación entre el hemisferio superior e inferior a través de `hemisferio_sup[5]` ($F_6$) y `hemisferio_inf[0]` ($F_7$), registrando en los acumuladores de desfase si la diferencia acumulada de los 72 bytes de Celda 0 permanece acotada y sin pérdida de información durante todo el ciclo de cuatro cuadrantes.

---

## 4. Operadores Posicionales, Lectura Dual (`÷ 8`, `÷ 7`) y Sincronía `60 / 63`

La dinámica interna del motor reemplaza la integración continua por operadores posicionales en enteros derivados del Postulado P3 y del Anexo A del informe posicional de flujo. Para un estado de entrada entero $S_0$ contenido en los registros de materia de una fila o cuadrante, el motor aplica dos lecturas simultáneas en tiempo constante $\mathcal{O}(1)$.

### 4.1 Lectura Dimensional (`÷ 8`) y Filtro Armónico (`÷ 7`)

La primera lectura descompone el contenedor en el molde octal ($8 = 2^3$) mediante desplazamientos de bits sin unidad de coma flotante, conforme al Lema 1.2 del Capítulo 1: el cociente dimensional es `Q = S_0 >> 3` y el residuo posicional es `R = S_0 & 0x07`. La segunda lectura proyecta el mismo valor sobre el filtro armónico del grupo multiplicativo $\mathbb{Z}_7^*$ mediante el módulo 7, mientras que el avance del reloj temporal en la columna $C_9$ (`fase`) se ejecuta sin saltos condicionales ni operador `%`, reproduciendo la lógica *branchless* verificada en el Capítulo 1.

```c
uint8_t f = (uint8_t)(c->fase + 1u);
uint8_t mask_reset = (uint8_t)(0u - (uint8_t)(f >= 7u));
c->fase = (uint8_t)(f & (uint8_t)(~mask_reset));
```

De acuerdo con el **Negativo N10**, ningún acumulador interno dentro de una célula aislada de 9 bytes se interpreta como masa física conservada; la variable de registro `>> 3` opera estrictamente como índice dimensional y de fase modular.

### 4.2 Regla de Enrutamiento, Campo 15 y Secuencia por Tick

Siguiendo la canonización del Anexo A.1 del documento de flujo determinista, el enrutamiento se evalúa sobre la base propia del contenedor ($\bmod 8$). La equivalencia exacta `VD ≡ 5 (mod 8)` y `S_0 ≡ 40 (mod 64)` aplica cuando la lectura dimensional `VD = S_0 / 8` tiene residuo nulo (`S_0` múltiplo de 8, es decir, `(S_0 & 0x3Fu) == 40u`). Si se evalúa el cociente entero truncado `VD = S_0 >> 3`, el rango `40..47` comparte el dígito `5` (`((S_0 >> 3) & 0x07u) == 5u`); la implementación en C99 debe fijar explícitamente si compara el pivote exacto (`40 mod 64`) o la banda octal completa (`5 mod 8` en el cociente). Cuando el pivote coincide, el flujo entra en contracción y activa el operador de salto $3/2$ (multiplicando por `3` y desplazando `>> 1` en enteros escalados); en caso contrario, aplica el operador de redistribución $10/7 = 1 + 3/7$, donde el factor `3` corresponde al nodo de sincronización temporal.

El **Campo 15** ($8^2 - 7^2 = 64 - 49 = 15$, o `0x0F`, producto *zero-carry* $3 \times 5$) actúa como máscara de holgura entre la capacidad del contenedor octal ($64$) y el cuadrado del filtro armónico ($49$). Cada tick completo sobre un cuadrante sigue una secuencia determinista de cuatro pasos:

1. **Lectura posicional de entrada:** Se extraen `Q = S_0 >> 3`, `R = S_0 & 0x07` y la fase actual en `C_9` (`0..6`).
2. **Enrutamiento y holgura (Campo 15):** Se evalúa la condición de pivote (`3/2` frente a `10/7`) aplicando la máscara de holgura `0x0F` para acotar la tensión interna; si un bloque alcanza el límite de saturación del contenedor madre $56 = 7 \times 8$, entra en acción el operador `56 + 1` (Postulado P5) proyectando el excedente hacia el anillo de direcciones.
3. **Conmutación SWAP en Celda 0:** El flujo neto calculado cruza entre `hemisferio_sup[5]` ($F_6$) y `hemisferio_inf[0]` ($F_7$) restando en el nodo emisor y sumando exactamente la misma cantidad en el receptor (sin sumideros, evitando el Negativo N8).
4. **Cierre de cuadrante y avance de reloj:** Se actualizan los contadores de los 72 bytes acumulados de soporte tras cada rotación de cuadrante y se avanza el reloj `mod 7` sin ramas.

### 4.3 Sincronización `60 / 63` y Ventana de 420 Ticks

El núcleo temporal del motor resuelve el desfase entre el toro discreto de la matriz, cuya extensión es $63 = 9 \times 7 = 3 \times 21$ pulsos, y la base sexagesimal de la métrica humana de $60 = 3 \times 20$ pulsos por segundo. Como ambos ciclos comparten el factor `3`, el mínimo común múltiplo de sus períodos reducidos fija la **ventana exacta de sincronía** en:

$$\mathrm{lcm}(20, 21) = 420\text{ ticks}$$

En el código C99, la prueba de integración completa debe ejecutarse sobre múltiplos exactos de **420 ticks** (por ejemplo, $420$, $4.200$ o $42.000$ pasos), verificando el cierre simultáneo de fase en el pulso 63 del contenedor y en la cuenta de 60 pulsos del reloj de referencia. La razón entre los dos hemisferios en saturación mantiene la cota geométrica interna $\Phi = 53/54$ (donde $54 = 63 \times 6/7$), sin reclamar equivalencia escalar con constantes métricas del Sistema Internacional.

---

## 5. Invariantes, Controles Negativos y Criterios de Aceptación en Silicio

Para que el motor sea útil como instrumento de software confiable e irreprochable ante cualquier auditoría de ingeniería, debe superar cinco criterios de aceptación fijados antes de escribir el código ejecutable, incorporando explícitamente las lecciones de los Negativos N7, N8 y N10.

| Criterio | Condición Verificable en Silicio | Tolerancia | Referencia / Origen |
| :--- | :--- | :--- | :--- |
| **I1 — Compilación y Ensamblador** | Compilación limpia con `-std=c99 -O3 -Wall -Wextra -Werror` usando `posix_memalign` y verificación de 0 saltos condicionales en la ruta caliente | 0 advertencias | Cap. 1, Etapa A y Cap. 7 |
| **I2 — Cero Pérdida (P2 / SWAP)** | La suma total de carga/información entre los 90 B activos y los 18 B de Celda 0 es idéntica en cada tick al usar transferencia tipo SWAP | `Delta == 0` exacto (igualdad entera) | Postulado P2 y Negativo N8 |
| **I3 — Sincronía 60 / 63** | Al completar $k \times 420$ ticks, los contadores modulares de 20 y 21 retornan simultáneamente a origen `0` | Desfase `== 0` | Documento de flujo posicional |
| **I4 — Determinismo Bit a Bit** | Dos corridas independientes y la comparación entre `-O0` y `-O3` producen el mismo hash SHA-256 sobre el archivo CSV de salida | 100 % idéntico | Etapa A y Cap. 7 |
| **I5 — Rendimiento Honesto** | Latencia medida por mediana de 15 repeticiones sin `volatile`, comparada frente a una línea base con `struct` simple e `if/else` | Reporte directo de la razón medida (sin prometer ventaja previa) | Etapa A y Cap. 7 |

Además de los casos positivos, el banco de pruebas en C99 debe incluir tres **controles negativos obligatorios** que demuestren capacidad de detección de fallos:

1. **Control Negativo CN1 (Ruptura de SWAP en Celda 0):** Desactivar la reinyección de arrastre entre $F_6$ y $F_7$ (replicando el escenario del Negativo N8); el auditor interno debe detectar pérdida de conservación (`Delta != 0`) y abortar con código distinto de cero.
2. **Control Negativo CN2 (Acarreo en Producto Binario):** Evaluar un factor fuera del conjunto *zero-carry* (como $3 \times 3$, donde $11_{10} \times 11_{10} = 121 \neq 1001$); la rutina de verificación debe marcar acarreo detectado.
3. **Control Negativo CN3 (Desalineación de Ventana Temporal):** Evaluar el estado fuera del múltiplo de 420 ticks (por ejemplo, en el tick 419); los relojes de 20 y 21 deben reportar desfase no nulo, confirmando que la sincronía `60 / 63` no es un artefacto trivial constante.

---

## 6. Empaquetado C99, Separación de Salidas y Sellado en Silicio

La implementación de prueba en silicio se encapsulará en un único archivo fuente autocontenido denominado `motor_posicional_108b.c`, evitando dependencias externas y utilizando únicamente cabeceras estándar de C99 (`<stdio.h>`, `<stdlib.h>`, `<stdint.h>`, `<string.h>`, `<time.h>`). Para verificar la ausencia de saltos condicionales en la función de actualización, se aplicará la auditoría de ensamblador documentada en el Capítulo 1:

```bash
gcc -std=c99 -O3 -Wall -Wextra -Werror -march=native motor_posicional_108b.c -o motor_posicional_108b
objdump -d motor_posicional_108b | awk '/<luct_step_branchless>:/,/^$/' | grep -E '\bj[a-z]+' || echo "VERIFICADO: 0 saltos condicionales."
```

Para evitar mezclar datos deterministas con fluctuaciones del procesador, las salidas se dividirán en dos archivos separados conforme al protocolo corregido en `reproducir.sh`:

1. **`motor_posicional_estados.csv` (Determinista):** Registra tick, cuadrante, lectura `VD = S_0 >> 3`, residuo `& 0x07`, estado de fase `mod 7`, saldo total de información en los 108 bytes (`90 + 18`), estado de los acumuladores de 72 bytes en los 4 cuadrantes y resultado de los controles negativos `CN1–CN3`. Este archivo entra al manifiesto criptográfico `SHA256SUMS.txt`.
2. **`motor_posicional_tiempos.csv` (Local):** Registra la mediana de latencia en nanosegundos por actualización sobre 15 corridas repetidas para el motor `Contenedor108B`, frente a una línea base en `double` y una estructura plana simple. Este archivo se conserva en el manifiesto local y no bloquea la reproducibilidad de hashes entre máquinas distintas.

Una vez compilado y validado con salida `0` en consola, el ejecutable y su script de verificación podrán integrarse en `reproducir.sh` sin alterar los seis módulos existentes de la Etapa A, dejando documentados los valores reales medidos en silicio.
