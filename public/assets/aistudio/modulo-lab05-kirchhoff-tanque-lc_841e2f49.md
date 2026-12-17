# Módulo de Laboratorio LAB-05: Conservación Estricta ($\Delta = 0$), Circuitos DC/CO₂ (Nivel 2) y Oscilador Tanque L-C (Nivel 3)

## 1. Criterio Académico: Separación Estricta entre Nivel 2 y Nivel 3

Desde el estándar académico de verificación numérica y reproducibilidad científica, **no es recomendable fundir en un mismo veredicto** un solucionador con solución analítica cerrada (como las redes resistivas de Kirchhoff y Ohm o la ecuación de estado de Van der Waals) y una hipótesis abierta de acoplamiento dinámico (como el oscilador Tanque L-C y la sincronía modular de fase). Mezclar ambos planos en una única pestaña indiferenciada produce dos riesgos metodológicos opuestos: si el módulo completo se etiqueta como **Nivel 2 (`● Aprobada`)**, se otorga falsamente rango de verificación numérica cerrada a la analogía del Tanque L-C; inversamente, si todo se mantiene como **Nivel 3 (`▲ En prueba`)**, se oculta el rigor de una prueba en enteros que sí alcanza igualdad exacta contra soluciones analíticas cerradas.

La arquitectura académicamente más sólida para **LAB-05** consiste en estructurar la pestaña en **dos sub-módulos con auditoría independiente**:

1. **Sub-módulo 5A — Verificación Numérica Cerrada (Nivel 2):** Implementa la **Ficha de Puente 05** (redes resistivas DC de Kirchhoff y Ohm en aritmética entera de punto fijo con conservación exacta de carga en cada tick) y el **Isomorfismo Termodinámico de Van der Waals en $\text{CO}_2$**, contrastados frente a soluciones analíticas cerradas y sin parámetros ajustados tras ver los datos.
2. **Sub-módulo 5B — Oscilador Tanque L-C y Fase Modular (Nivel 3):** Implementa el desacoplamiento entre inductancia ($L$) y capacitancia ($C$) dentro del contenedor de 108 bytes, la transición de respiro $54 \to 55 \to 56$ con guarda aislante `F7 = 0x00` y el cierre de fase temporal en la ventana $\text{lcm}(20, 21) = 420$ ticks, manteniéndolo explícitamente acotado como hipótesis abierta de modelado discreto.

| Dimensión de Auditoría | Sub-módulo 5A: Kirchhoff / Ohm y $\text{CO}_2$ | Sub-módulo 5B: Tanque L-C y Fase Modular |
| :--- | :--- | :--- |
| **Nivel Epistémico** | **Nivel 2** (Verificación numérica cerrada) | **Nivel 3** (Hipótesis abierta de modelado) |
| **Objeto de Prueba** | Ley de Corrientes (LCK), Ley de Ohm, conservación entera de $Q_{\text{tot}}$ y presión de $\text{CO}_2$ | Desacoplamiento $L/C$ en 108 B, respiro `54 → 55 → 56` y sincronía $\text{lcm}(20, 21) = 420$ |
| **Referencia de Contraste** | Solución analítica exacta (LU en doble precisión y ecuación cúbica NIST) | Invariantes internos de conservación ($\Delta = 0$, `F7 = 0x00`) y relojes coprimos |
| **Rol de `C9` ($\bmod 7$) y Celda 0** | Inactivos en la física (`C9` es solo contador; Celda 0 permanece en cero) | Activos en la dinámica de cruce (`F6` tránsito, `F7` guarda aislante) |
| **Estado en el Menú** | **`● Aprobada`** (si supera criterios A1–A7 y controles `NC1–NC4`) | **`▲ En prueba`** (sujeto a delimitación de alcance frente a integradores continuos) |

Esta partición preserva la regla de oro de la gobernanza del proyecto: ningún resultado de Nivel 3 hereda automáticamente la validez de Nivel 2, y ninguna verificación de Nivel 2 queda bloqueada por hipótesis abiertas.

---

## 2. Sub-módulo 5A (Nivel 2): Circuitos DC de Kirchhoff/Ohm y Gas Real $\text{CO}_2$

El Sub-módulo 5A traduce exactamente lo especificado en la **Ficha de Puente 05 (`FICHA_PUENTE_KIRCHHOFF_OHM.md`)** y en el bloque de unificación termodinámica. Su objetivo no es reclamar nueva física ni superioridad de memoria —de hecho, la Ficha de Puente 05 declara de forma explícita que solo emplea **50 de los 108 bytes** por nodo ($46\%$) y que la tesis de compacidad no aplica a este módulo—, sino demostrar que un autómata determinista en aritmética entera reproduce el régimen estacionario DC con error $\le 1\%$ y conserva la carga bit a bit en cada paso.

### 2.1 Mapeo Entero en Punto Fijo y Conservación por `SWAP`

En un relajador clásico de potenciales tipo Jacobi, la Ley de Corrientes de Kirchhoff (LCK) solo se cumple al converger. Para garantizar conservación estricta $\Delta = 0$ en **el 100 % de los ticks**, el Sub-módulo 5A opera por **transferencia conservativa de carga por rama** (`SWAP`), exactamente equivalente a una red RC discreta con relajación perezosa (peso propio $\ge 1/2$ para evitar el modo de oscilación $-1$ en grafos bipartitos). Al inicializar cada caso se verifican las precondiciones de estabilidad ($g_{\text{q16}} \ge 328$ en toda rama para acotar el error de cuantización $\le 0{,}15\%$, $\sum g \le 32768$ por nodo, simetría de puertos, grado $\le 4$, $N \le 65\,534$ nodos y ninguna rama directa entre dos nodos de frontera), rechazando cualquier incumplimiento con `RANGO_INSUFICIENTE`.

| Magnitud Física | Representación Entera | Ecuación de Conversión y Cota de Estabilidad |
| :--- | :--- | :--- |
| **Potencial $V$** | `int32` (Q20) | $V[\text{volt}] = V_q \cdot V_{\text{ref}} / 2^{20}$ (con $V_{\text{ref}} \in \{10, 12\}\text{ V}$) |
| **Conductancia $g$** | `uint16` (Q16) | $g = \text{round}(65536 \cdot G / S)$, con $S = 2 \cdot \max_i \sum_j G_{ij} \implies \sum_j g_{ij} \le 32768$ |
| **Flujo por tick $f$** | `int32` (Q20) | $f = \operatorname{sgn}(d) \cdot ((g \cdot |d| + 2^{15}) \gg 16)$ en `int64`, donde $d = V_i - V_j$ |
| **Acumulador frontera $A_b$** | `int64` (Q20) | Registra la carga neta recibida o cedida por cada nodo fijo de frontera |

En cada tick, las dos fases del paso mantienen congelado el potencial de entrada para que el orden de recorrido de nodos sea irrelevante. El flujo $f$ se calcula **una sola vez por rama** en el nodo de menor identificador y se aplica por antisimetría (`emisor -= f`, `receptor += f`). De esta antisimetría se deduce el invariante exacto verificado con igualdad entera (`==`) en todos los ticks:

$$Q_{\text{tot}} = \sum_{i \in \text{internos}} V_i + \sum_{b \in \text{frontera}} A_b = \text{constante}$$

La Ficha de Puente 05 delimita con precisión los alcances del algoritmo: la Ley de Tensiones de Kirchhoff (KVL) es trivial por construcción (los flujos derivan de diferencias de potencial $V_i - V_j$), la complejidad $\mathcal{O}(1)$ aplica únicamente por actualización de célula (4 puertos fijos, no a la convergencia global que escala como $\mathcal{O}(n^2)$ ticks hasta $T_{\max} = 100\,000$ ticks), y el redondeo entero introduce una zona muerta acotada cuando $|d| < 2^{15}/g$ ($\le 100\text{ LSB} \approx 10^{-4}$ de la escala).

### 2.2 Casos Analíticos (`C1–C8`) y Criterios de Aceptación (`A1–A7`)

El simulador debe ejecutar los ocho casos con solución analítica cerrada en doble precisión (`I0`) y contrastar las cuatro implementaciones exigidas por la comparativa justa (`I0` solución directa LU, `I1` esquema explícito en `double`, `I2` esquema entero en `struct` simple de $\approx 40\text{ B}$ y `I3` contenedor de `108 B`, verificando igualdad bit a bit entre `I2` e `I3` vía `memcmp`).

| Caso | Topología del Circuito | Referencia Analítica Esperada |
| :--- | :--- | :--- |
| **C1** | Divisor de tensión ($10\text{ V}$; $R_1 = 1\text{ k}\Omega$, $R_2 = 3\text{ k}\Omega$) | $V_{\text{medio}} = 7{,}5\text{ V}$; $I = 2{,}5\text{ mA}$ |
| **C2** | Serie ($12\text{ V}$; $1, 2, 3\text{ k}\Omega$) | Nodos en $10\text{ V}$ y $6\text{ V}$; $I = 2\text{ mA}$; $R_{\text{eq}} = 6\text{ k}\Omega$ |
| **C3** | Paralelo ($12\text{ V}$; rama A $2 \times 1\text{ k}\Omega$, rama B $2 \times 1{,}5\text{ k}\Omega$) | $V_A = V_B = 6\text{ V}$; $I = 10\text{ mA}$; $R_{\text{eq}} = 1{,}2\text{ k}\Omega$ |
| **C4** | Puente de Wheatstone equilibrado ($10\text{ V}$; $R_1=1, R_2=2, R_3=2, R_4=4$, puente $5\text{ k}\Omega$) | $V_A = V_B = 6{,}6667\text{ V}$; $I_{\text{puente}} = 0$; $I = 5\text{ mA}$; $R_{\text{eq}} = 2\text{ k}\Omega$ |
| **C5** | Puente de Wheatstone desequilibrado ($10\text{ V}$; $R_1=1, R_2=2, R_3=2, R_4=3$, puente $1\text{ k}\Omega$) | $V_A = 6{,}5116\text{ V}$; $V_B = 6{,}2791\text{ V}$; $I_{\text{puente}} = 0{,}2326\text{ mA}$; $I = 5{,}3488\text{ mA}$; $R_{\text{eq}} = 1{,}8696\text{ k}\Omega$ |
| **C6** | Escalera resistiva $n = 5$ (serie $1\text{ k}\Omega$, derivación $2\text{ k}\Omega$) | $V_1 \dots V_5 = 5{,}0073 \dots 0{,}4685\text{ V}$; $I = 4{,}9927\text{ mA}$; $R_{\text{eq}} = 2{,}0029\text{ k}\Omega$ |
| **C7** | Escalera resistiva $n = 20$ (misma celda unitaria) | $R_{\text{eq}} = 2{,}0000\text{ k}\Omega$; $I = 5{,}0000\text{ mA}$ (mide escalado en $n^2$) |
| **C8** | Malla $5 \times 5$ uniforme ($10\text{ V}$ izquierda, $0\text{ V}$ derecha) | Columnas $8{,}3333; 6{,}6667; 5{,}0; 3{,}3333; 1{,}6667\text{ V}$; $R_{\text{eq}} = 1{,}2 R$ |

Los siete criterios fijados *a priori* para aprobar el Nivel 2 son: error relativo máximo $\le 1\%$ en tensiones nodales (`A1`), corrientes de rama (`A2`), resistencia equivalente (`A3`) y balance de fronteras en los últimos 100 ticks (`A5`); invariancia entera de $Q_{\text{tot}}$ al $100\%$ (`A4`); convergencia dentro de $T_{\max}$ (`A6`); y reproducibilidad de hash entre corridas y niveles de optimización `-O0` frente a `-O3` (`A7`).

### 2.3 Isomorfismo Termodinámico: Gas Real $\text{CO}_2$ (Van der Waals en $\mathcal{O}(1)$)

Como puente directo entre las leyes circuitales y la termodinámica de gases reales, el Sub-módulo 5A incluye la cámara interactiva de **Dióxido de Carbono ($\text{CO}_2$)** documentada en `(2)_unificacion-bloque-1-matriz-108b.md` y `LUCT_Parte_3_Consolidado.md`. Al despejar el volumen molar $V_m$, la ecuación clásica de Van der Waals produce una ecuación cúbica, pero al formularse para presión $P$ mediante el Triángulo de Ohm y la Ley de Mallas de Kirchhoff (KVL) se evalúa en tiempo constante $\mathcal{O}(1)$ sin iteraciones numéricas.

Para $n = 1\text{ mol}$ de $\text{CO}_2$ en $V = 0{,}001\text{ m}^3$ ($1\text{ litro}$) a $T = 300{,}0\text{ K}$, empleando las constantes oficiales NIST ($R = 8{,}314462\text{ J/(mol}\cdot\text{K)}$, $a = 0{,}3640\text{ Pa}\cdot\text{m}^6/\text{mol}^2$, $b = 4{,}267 \times 10^{-5}\text{ m}^3/\text{mol}$):

1. **Energía de la fuente (trabajo térmico):** $W = nRT = 2494{,}3386\text{ J}$.
2. **Espacio libre conductor (descontando covolumen):** $V_{\text{libre}} = V - nb = 0{,}00095733\text{ m}^3$.
3. **Tensión total impulsora (Triángulo de Ohm):** $P_{\text{total}} = W / V_{\text{libre}} = 2.605.515{,}97\text{ Pa}$ ($26{,}0552\text{ bar}$).
4. **Caída de tensión interna (atracción molecular):** $P_{\text{int}} = a \cdot n^2 / V^2 = 364.000{,}00\text{ Pa}$ ($3{,}6400\text{ bar}$).
5. **Tensión útil en bornes (presión manométrica):** $P = P_{\text{total}} - P_{\text{int}} = \mathbf{2.241.515{,}97\text{ Pa}}$ ($\mathbf{22{,}4152\text{ bar}}$), arrojando un desfase exacto de **$0{,}00\text{ Pa}$** frente a la ecuación tradicional.

---

## 3. Sub-módulo 5B (Nivel 3): Oscilador Tanque L-C y Fase Modular (`420` Ticks)

El Sub-módulo 5B traslada al laboratorio el modelo de **Célula como Resonador Tanque L-C** de `(3)_unificacion-bloque-2-matriz-108b.md`, acoplado con la **Métrica de Respiro (`54 → 55 → 56`)** y el **Teorema A.1 / Corolario A.2** de sincronización temporal del Anexo Matemático Complementario. A diferencia del Sub-módulo 5A, este bloque se mantiene clasificado en **Nivel 3 (`▲ En prueba`)** porque la analogía entre la partición del contenedor y un circuito oscilante $L\text{-}C$ —así como su propuesta de sustituir integradores numéricos como Runge-Kutta o Verlet en tiempo $\mathcal{O}(1)$— constituye una arquitectura de modelado discreto que no cuenta aún con contraste frente a un oscilador armónico físico continuo con parámetros calibrados.

### 3.1 Desacoplamiento $L/C$ en la Grilla de 108 Bytes y Respiro `54 → 55 → 56`

Dentro del contenedor canónico de $12 \times 9 = 108$ bytes, el almacenamiento energético se reparte en dos regiones complementarias:

* **Inductancia ($L$):** Localizada en las filas portantes externas (`F1–F5` y `F8–F12`), donde el acarreo elástico almacena inercia de flujo y se opone a cambios bruscos de corriente de bits.
* **Capacitancia ($C$):** Localizada en el **Canal Neutro ecuatorial** (`F6` y `F7`, $18$ bytes totales = $2 \times 9\text{ B}$), donde se almacena potencial por compresión volumétrica.

Para evitar la fuga catastrófica de masa registrada en el **Negativo N8** ($-96{,}8\%$ en 100 ticks cuando el canal neutro operaba como sumidero sin rotación de salida), la transferencia entre hemisferios se ejecuta mediante intercambio conservativo **`SWAP` ($\Delta = 0$)** con retardo de 1 tick en modo de respiro temporal:

1. Todo paquete que cruza entra por la fila de tránsito activo **`F6`** en el tick $t$ (estado `55`, incrementando el contador de sombra en eje $Z$ sin alterar la suma total de carga).
2. La fila **`F7`** (desplazamientos decimales `054` a `062`, hexadecimales `0x36` a `0x3E`) opera como **guarda aislante estricta (`0x00`)** durante la totalidad de los ciclos, garantizando suma de bytes igual a `0x00`.
3. En el tick $t + 1$, el paquete se libera al hemisferio opuesto cerrando el piso en `56` (con redistribución `56 + 1` dentro del mismo hemisferio en caso de exceder el techo).

### 3.2 Sincronía de Fase Modular: $\frac{60}{63} = \frac{20}{21}$ y Ventana `420`

El oscilador acopla dos relojes coprimos definidos en el **Teorema A.1** y el **Corolario A.2** del Anexo Matemático Complementario: el ciclo sexagesimal de tiempo ($T_{\text{ciclo}} = 60 = 3 \times 20$) y el volumen del toro gnomónico tridimensional ($V_{\text{toro}} = 63 = 9 \times 7 = 3 \times 21$). Su razón adimensional es exactamente:

$$\frac{T_{\text{ciclo}}}{V_{\text{toro}}} = \frac{60}{63} = \frac{20}{21} = 1 - \frac{1}{21}$$

Al ser $\gcd(20, 21) = 1$, ambos contadores alcanzan coincidencia simultánea de fase cerrada exactamente cada mínimo común múltiplo:

$$\tau_{\text{sinc}} = \operatorname{lcm}(20, 21) = 20 \times 21 = \mathbf{420\text{ ticks}}$$

Con una carga inicial por contenedor de $2 \times 54 + 8 \times 36 = 396$ unidades, tanto la escala base **`1A`** ($4\text{ cuadrantes} \times 108\text{ B} = 432\text{ B}$, con $72\text{ B}$ de Celda 0 divididos en $36\text{ B}$ de tránsito `F6` y $36\text{ B}$ de guarda `F7`, y carga total de $4 \times 396 = 1584$ unidades) como la escala **`1B`** ($36\text{ contenedores}$, carga total $36 \times 396 = 14\,256$ unidades) verifican en corridas de `420` y `4200` ticks que $\max|\Delta| = 0$, cierre simultáneo `(clock20, clock21) = (0, 0)` en los múltiplos de `420`, y `maxF7Bytes = 0`.

---

## 4. Especificación de la Interfaz Interactiva y Controles Negativos

Para integrarse como quinta pestaña del Menú de Laboratorios (**LAB-05**), la interfaz debe presentar un selector superior claro entre **Sub-módulo 5A (Nivel 2 · Verificación DC / $\text{CO}_2$)** y **Sub-módulo 5B (Nivel 3 · Oscilador Tanque L-C)**, mostrando en todo momento la insignia epistémica correspondiente para que el usuario y cualquier auditor distingan qué parte está verificada contra soluciones analíticas y qué parte corre como hipótesis estructural.

### 4.1 Controles Negativos Obligatorios (`NC1–NC4`, `T-C9`, `T-Cel0` y `CN1–CN5`)

Siguiendo el principio de falsación activa del proyecto, ambos sub-módulos deben incluir interruptores de sabotaje controlado para comprobar en vivo que las pruebas detectan cualquier violación de las reglas:

* **Controles de Sub-módulo 5A (Nivel 2):**
  * **`NC1` (Rotura de `SWAP`):** Aplica el flujo en un solo extremo de la rama; el invariante $Q_{\text{tot}}$ deriva y **A4 falla** de inmediato.
  * **`NC2` (Singularidad de resistencia):** Inyecta $R = 0$ ($g > 65535$) o $R = \infty$ ($g = 0$); el inicializador debe rechazar con `RANGO_INSUFICIENTE`.
  * **`NC3` (Perturbación $+5\%$ en $R_2$):** Altera $R_2$ en `C1` y `C5`; el error frente al valor analítico nominal debe superar el $2\%$ en $V_{\text{medio}}$, demostrando sensibilidad real del test.
  * **`NC4` (Sin holgura perezosa):** Duplica $g$ ($\sum g = 1$); debe exhibir oscilación o fallo de convergencia en `A6`.
  * **`T-C9` y `T-Cel0` (Invarianza de aislamiento):** Congela el contador `C9` o escribe valores arbitrarios en Celda 0; el estado final del circuito debe permanecer **idéntico bit a bit**.
* **Controles de Sub-módulo 5B (Nivel 3):**
  * **`CN1` (Sabotaje de `SWAP`):** Rompe la resta en origen; detecta deriva inmediata ($\Delta = -10$).
  * **`CN2` (Prueba *Zero-Carry*):** Contrasta la convolución sin acarreo $8 \times 9$ (máximo por columna $= 1$) frente al control con acarreo $3 \times 3$ (máximo $= 2$).
  * **`CN3` (Desfase pre-cierre):** Compara el estado en el tick `419` —donde `(clock20, clock21) = (19, 20)`— frente al cierre exacto `(0, 0)` en el tick `420`.
  * **`CN4` y `CN5` (Guarda y bit extra):** Escribe sobre la fila protegida `F7` (`CN4`, suma de bytes $= 86 \neq 0$) o inyecta un bit espurio (`CN5`, $\Delta = +1$ rechazado).

### 4.2 Ficha de Puente de 5 Campos

La pestaña debe exponer la Ficha de Puente unificada con botón de descarga en CSV (`lab05_kirchhoff_tanque_lc.csv`), diferenciando explícitamente los campos de Nivel 2 y Nivel 3:

| Campo de la Ficha | Sub-módulo 5A (Nivel 2 — DC / $\text{CO}_2$) | Sub-módulo 5B (Nivel 3 — Tanque L-C) |
| :--- | :--- | :--- |
| **1. Magnitudes y Escala** | $R$ ($\text{k}\Omega$), $V$ ($\text{V}$), $I$ ($\text{mA}$); para $\text{CO}_2$: $P$ ($\text{Pa}$), $V$ ($\text{m}^3$), $T$ ($\text{K}$). | Carga entera por celda ($0\dots 63$), ticks discretos, escalas `1A` ($432\text{ B}$) y `1B` ($3888\text{ B}$). |
| **2. Regla de Mapeo** | `V` en `int32 Q20`, `g` en `uint16 Q16`, flujo antisimétrico `SWAP`; $\text{CO}_2$ por Triángulo de Ohm $P^* = W / V^*$. | Filas `1–5/8–12` como $L$, Canal Neutro `F6–F7` como $C$, transición `54 → 55 → 56` y cierre $\text{lcm}(20, 21) = 420$. |
| **3. Hipótesis Nula / Límites** | No reclama nueva física ni ventaja de memoria (usa $50/108\text{ B}$); convergencia global $\mathcal{O}(n^2)$; `C9` y Celda 0 son inertes. | La equivalencia entre partición $108\text{ B}$ y resonancia $L\text{-}C$ es un modelo discreto sin contraste físico contra oscilador continuo. |
| **4. Criterios de Fallo** | Fallo si error $> 1\%$ en `A1–A3/A5`, si $Q_{\text{tot}}$ deriva en cualquier tick (`A4`), si no converge en `T_max` o si `I2 != I3`. | Fallo si $\max|\Delta| \neq 0$, si `F7 != 0x00`, si `(clock20, clock21) != (0,0)` en múltiplo de `420` o si fallan `CN1–CN5`. |
| **5. Peso Epistémico** | **Nivel 2 (Verificación numérica cerrada)** contra solución LU exacta y ecuación cúbica NIST. | **Nivel 3 (Hipótesis abierta)** de arquitectura discreta y conservación $\Delta = 0$. |

---

## 5. Contrato de Verificación en Silicio (C99) y Trazabilidad

El respaldo en silicio del módulo debe compilar sin advertencias bajo `-std=c99 -O3 -Wall -Wextra -Werror -ffp-contract=off` y mantener separados los dos binarios de auditoría para evitar dependencias cruzadas:

1. **Verificador de Nivel 2 (Sub-módulo 5A):** Implementa `Q_tot` en `int64` con aserción de igualdad entera en cada tick, corre la batería `C1–C8` frente a `I0..I3`, valida `memcmp` bit a bit entre la estructura compacta (`I2`) y el contenedor de 108 bytes (`I3`), y verifica el error de $0{,}00\text{ Pa}$ en el punto de prueba de $\text{CO}_2$.
2. **Verificador de Nivel 3 (Sub-módulo 5B):** Corresponde al kernel ya auditado `motor_posicional_108b.c`, con aserciones de compilación `sizeof(Celula9B) == 9`, `sizeof(BloqueL1_64B) == 64` y `sizeof(Contenedor108B) == 108`, verificación `objdump -d` de cero saltos condicionales en `<luct_step_branchless>`, paridad `-O0` frente a `-O3` y ejecución de la suite `420`/`4200` ticks con controles negativos `CN1–CN5`.

Con esta estructura dual, **LAB-05** puede mostrarse en el Menú de Laboratorios con total rigor académico: **5A** entrega una verificación numérica reproducible en Nivel 2 y **5B** preserva el laboratorio exploratorio del Tanque L-C y la conservación $\Delta = 0$ en Nivel 3 sin mezclar niveles de evidencia.
