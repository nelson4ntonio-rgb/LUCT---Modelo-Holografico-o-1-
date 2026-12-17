# Módulo de Laboratorio: Colisionador de Fusión Simétrica — Elemento 126 y el 3er Factor (Nivel 3)

## 1. Marco Epistémico y Propósito del Módulo

Este documento especifica la arquitectura técnica, matemática y de interfaz para incorporar el módulo **Colisionador de Fusión Simétrica: Elemento 126 ($^{310}_{126}\text{Ubh}$)** como laboratorio interactivo de tres etapas dentro del entorno modular LUCT. Su propósito es contrastar en vivo el filtrado posicional del contenedor discreto frente a las ecuaciones canónicas de física nuclear y exponer de manera explícita las correcciones aplicadas durante la auditoría interna del proyecto.

En estricto cumplimiento de la gobernanza metodológica establecida en el Bloque C y el Capítulo 6 del corpus, el módulo separa sin ambigüedad dos planos de evidencia distintos:

*   **Nivel 1 (Aritmética Binaria y Modular Demostrada):** Comprende las identidades exactas de bits sin acarreo ($\text{AND} = 0$), la suma disyuntiva ($\text{XOR} = 126$), la duplicación del Toro de 6 bits ($63 \ll 1$) y el cierre temporal en módulo 7 ($126 \equiv 0 \pmod 7$). Estas relaciones son propiedades matemáticas verificables de forma determinista en tiempo constante $\mathcal{O}(1)$.
*   **Nivel 3 (Hipótesis Abierta y Modelado Fenomenológico):** Comprende la proyección de esas congruencias hacia la estabilidad física de un núcleo compuesto superpesado, la competencia entre evaporación neutrónica y fisión inducida, y la estimación de secciones eficaces de supervivencia frente a tablas de masas nucleares (AME2020) y modelos cuánticos de capa.

> **Aviso de Corrección de Auditoría:** Las versiones iniciales del proyecto calificaron la colisión $^{208}_{82}\text{Pb} + {}^{102}_{44}\text{Ru}$ como *"fusión fría"* y afirmaron que una barrera cuántica $B_f > 7\text{ MeV}$ *"garantizaba"* estabilidad nuclear prolongada. Las auditorías posteriores (Capítulo 6, Nota `06_auditoria_aplicaciones_industriales` e Informe Etapa A) retiraron ambas etiquetas: con una energía de excitación $E^* \approx 160{,}85\text{ MeV}$, el núcleo compuesto se ubica muy por encima del régimen experimental de fusión fría ($10\text{–}20\text{ MeV}$), donde domina la competencia de fisión y la supervivencia depende obligatoriamente de un **3er factor termodinámico**.

---

## 2. Etapa 1: Filtro Binario del Contenedor (Nivel 1 — Verificado)

La primera etapa del colisionador evalúa cualquier par de núcleos entrantes $(Z_1, A_1) + (Z_2, A_2)$ exclusivamente mediante operadores enteros de la grilla de 108 bytes, sin recurrir a potenciales continuos ni tablas empíricas. Para el canal canónico seleccionado en la monografía nuclear —blanco de **Plomo-208** ($Z_1 = 82$, $N_1 = 126$) y proyectil de **Rutenio-102** ($Z_2 = 44$, $N_2 = 58$)—, la descomposición en base binaria muestra un emparejamiento complementario exacto bit a bit.

| Núcleo / Operador | Valor Decimal | Representación Binaria (7 bits) | Lectura en el Contenedor LUCT |
| :--- | :---: | :---: | :--- |
| **Blanco ($^{208}_{82}\text{Pb}$)** | $82$ | `1010010` | Bits activos en posiciones 1, 4 y 6; doblemente mágico en $Z=82, N=126$ ($52{,}4\%$ del Pb natural) |
| **Proyectil ($^{102}_{44}\text{Ru}$)** | $44$ | `0101100` | Bits activos en posiciones 2, 3 y 5; isótopo estable ($31{,}55\%$ del Ru natural) |
| **Acarreo (`Z1 & Z2`)** | $0$ | `0000000` | **Cancelación absoluta ($\text{AND} = 0$):** cero colisión de bit en suma |
| **Suma (`Z1 ^ Z2`)** | $126$ | `1111110` | **Toro duplicado ($63 \ll 1$):** llena los 6 bits activos desplazados |
| **Reloj (`Z % 7`)** | $0$ | `0000000` | **Cierre modular ($126 = 18 \times 7$):** reposo temporal en $\mathbb{Z}_7^*$ |

Además de la suma de cargas $Z = 126$, la combinación nucleónica total produce el número de masa compuesto $A = 208 + 102 = 310$, que fija una población neutrónica de $N = 310 - 126 = 184$ neutrones (número mágico esférico predicho en modelos superpesados) y una razón $N/Z = 184 / 126 \approx 1{,}4603$. En el registro binario del contenedor, el número de masa $310_{10} = 100110110_2$ ocupa exactamente 9 bits (equivalentes a las 9 columnas de una fila del contenedor de 108 bytes), exhibe el prefijo de peaje $1001_2$ ($9_{10}$), un diodo central $101_2$ ($5_{10}$) y un peso de Hamming de 5 bits encendidos.

Al someter $A = 310$ a los tres lectores ortogonales de la arquitectura posicional se obtienen tres invariantes discretas simultáneas:

1. **Lector de Tiempo ($\bmod 7$):** $310 \bmod 7 = 2$, lo que ubica la masa total en la fracción $2/7 = 0{,}285714\dots$ (estación 28 del collar cíclico $142857$), mientras la carga protónica $Z = 126$ permanece anclada en reposo $0 \bmod 7$.
2. **Lector de Formas ($\div 8$):** $310 / 8 = 38{,}750$, cuya parte fraccionaria exacta de $.750$ ($6/8$, tres cuartos de octante) señala un estado de tensión elástica previa a la saturación completa.
3. **Lector de Espacio ($\bmod 9$ / Raíz Digital):** $3 + 1 + 0 = 4$ (signatura tetragonal), mientras la carga $126$ reduce a $1 + 2 + 6 = 9$ (elemento neutro espacial), de modo que $4 + 9 = 13 \to 1 + 3 = 4$, conservando inalterada la signatura espacial del núcleo compuesto.

Una vez superada esta aduana aritmética de Nivel 1, el flujo del simulador pasa a evaluar la viabilidad energética del canal mediante las ecuaciones nucleares estándar.

---

## 3. Etapa 2: Ecuaciones Nucleares Canónicas y Correcciones de Auditoría

La segunda etapa del simulador somete el canal admitido por el filtro binario a las ecuaciones estándar de la física nuclear de iones pesados: la barrera de fusión de Bass, el balance energético $Q$ y de excitación $E^*$, y la energía de ligadura macroscópica-microscópica de Bethe-Weizsäcker con corrección de Strutinsky. En el panel interactivo, estas ecuaciones se calculan en vivo sobre los parámetros del par $(Z_1, A_1) + (Z_2, A_2)$ para mostrar tanto las convergencias estructurales como las discrepancias detectadas durante la auditoría.

Para la barrera culombiana de Bass ($V_B$), los radios nucleares efectivos se calculan mediante $R_i = 1{,}16 \cdot A_i^{1/3}$, lo que entrega $R_1 \approx 6{,}87\text{ fm}$ para el $^{208}\text{Pb}$ y $R_2 \approx 5{,}42\text{ fm}$ para el $^{102}\text{Ru}$, con un radio de interacción en contacto $R_{\text{int}} = R_1 + R_2 + 0{,}50\text{ fm} \approx 12{,}79\text{ fm}$. De ahí resulta un potencial culombiano puro:

$$V_C = \frac{1{,}44 \cdot Z_1 \cdot Z_2}{R_{\text{int}}} = \frac{1{,}44 \cdot 82 \cdot 44}{12{,}79} \approx 406{,}0\text{ MeV}$$

Al descontar el potencial de proximidad nuclear atractivo ($\Delta V_P \approx 18{,}0\text{ MeV}$), la barrera neta de fusión se sitúa en $V_B \approx 388{,}0\text{ MeV}$.

El balance energético de la reacción ($Q$) utiliza en la monografía original los excesos de masa $\Delta(^{208}\text{Pb}) = -21{,}75\text{ MeV}$, $\Delta(^{102}\text{Ru}) = -82{,}90\text{ MeV}$ y el valor teórico de capa cerrada $\Delta(^{310}\text{Ubh}) \approx +122{,}50\text{ MeV}$, lo que arroja $Q = -21{,}75 - 82{,}90 - 122{,}50 = -227{,}15\text{ MeV}$. Aquí interviene la **primera corrección numérica** documentada en el Informe Etapa A (`INFORME_ETAPA_A.md`): cuando el haz en centro de masas se fija exactamente en la barrera de Bass ($E_{\text{c.m.}} = V_B = 388{,}0\text{ MeV}$), la energía de excitación es:

$$E^* = E_{\text{c.m.}} + Q = 388{,}0 - 227{,}15 = 160{,}85\text{ MeV}$$

Este valor corrige el cálculo previo de $162{,}85\text{ MeV}$ (que asumía un exceso sobre barrera de $E_{\text{c.m.}} = 390{,}0\text{ MeV}$). Adicionalmente, el Informe Etapa A dejó registrado un **punto de revisión abierto frente a AME2020**: dado que la masa atómica experimental del $^{102}\text{Ru}$ es $101{,}9043\text{ u}$, su exceso de masa real se aproxima a $\approx -89{,}1\text{ MeV}$ y no a $-82{,}90\text{ MeV}$, una diferencia de $\sim 6{,}2\text{ MeV}$ que desplaza $Q$ hacia $-233{,}35\text{ MeV}$ y sitúa la excitación en $E^* \approx 154{,}65\text{ MeV}$ a $E_{\text{c.m.}} = 388{,}0\text{ MeV}$. El simulador debe incluir un conmutador explícito entre ambos valores de exceso de masa para mostrar la sensibilidad del cálculo a los datos experimentales de entrada.

Para la estabilidad en estado fundamental, la fórmula semiempírica de Bethe-Weizsäcker con parámetros canónicos ($a_v = 15{,}8\text{ MeV}$, $a_s = 18{,}3\text{ MeV}$, $a_c = 0{,}714\text{ MeV}$, $a_a = 23{,}2\text{ MeV}$ y apareamiento $\delta = +12/\sqrt{A}\text{ MeV}$) suma para $Z = 126, A = 310$ un total macroscópico de $B_{\text{macro}} = 2147{,}28\text{ MeV}$ ($6{,}926\text{ MeV/nucleón}$), desglosado en volumen ($+4898{,}00\text{ MeV}$), superficie ($-838{,}00\text{ MeV}$), término culombiano ($-1661{,}64\text{ MeV}$), asimetría ($-251{,}76\text{ MeV}$) y apareamiento ($+0{,}68\text{ MeV}$). Con una barrera de fisión macroscópica casi nula, la corrección cuántica de capa de Strutinsky ($\Delta E_{\text{capa}} \approx -7{,}5\text{ a }-9{,}0\text{ MeV}$) eleva la barrera efectiva a $B_f > 7{,}0\text{ MeV}$. Sin embargo, este pozo de capa en reposo no resuelve por sí solo la supervivencia dinámica durante la colisión, lo que exige incorporar el tercer filtro.

---

## 4. Etapa 3 (El 3er Factor): Supervivencia Termodinámica y Evaporación Neutrónica

El **3er factor** nace directamente de las auditorías críticas sobre las Etapas 1 y 2. Incluso si un núcleo compuesto satisface $\text{AND} = 0$, $Z \bmod 7 = 0$ y posee una barrera cuántica en estado fundamental $B_f > 7{,}0\text{ MeV}$, esa condición **no garantiza la supervivencia** durante el proceso de formación.

En física nuclear experimental, la fusión fría ocurre con energías de excitación bajas ($E^* \approx 10\text{–}20\text{ MeV}$, típicas de reacciones con evaporación de 1 o 2 neutrones). En contraste, una energía de excitación de $E^* = 160{,}85\text{ MeV}$ (o $154{,}65\text{ MeV}$ con $^{102}\text{Ru} \approx -89{,}1\text{ MeV}$) coloca al sistema $^{310}_{126}\text{Ubh}^*$ en un régimen térmico muy elevado: como cada neutrón evaporado disipa en promedio $\sim 10\text{ MeV}$, desexcitar completamente el núcleo compuesto requeriría una cascada masiva del orden de $15\text{ a }16$ neutrones. En cada paso de esa cascada, la probabilidad de supervivencia frente a la fisión inducida compite con la ruptura del núcleo compuesto, reduciendo la sección eficaz de residuo de evaporación calculada en las notas nucleares del proyecto al orden de $\sigma_{\text{ER}} \approx 0{,}061\text{ pb}$ (picobarns).

Por ello, las propiedades materiales y químicas proyectadas en la monografía para $^{310}_{126}\text{Ubh}$ —como la activación relativista de la subcapa $5g$ o la pasivación superficial cerámica— quedan estrictamente acotadas como hipótesis de **Nivel 3** condicionadas a superar esta barrera de supervivencia. Para evitar falsos positivos, la Etapa 3 somete cualquier reacción candidata al **Checklist Metodológico de 7 Pasos** consolidado en `LUCT_Parte_3_Consolidado.md`.

| Paso | Filtro Metodológico | Verificación en el Simulador | Criterio de Rechazo / Alerta |
| :---: | :--- | :--- | :--- |
| **1** | **Trazabilidad de Origen** | Verifica que masas y excesos $\Delta$ provengan de AME2020 o modelo declarado. | Rechazo si hay constantes asumidas *ad hoc* sin fuente. |
| **2** | **Umbral Cinemático ($Q$)** | Comprueba que $E_{\text{c.m.}} \ge V_B$ y $E_{\text{c.m.}} > |Q|$. | Rechazo si la colisión es sub-umbral y viola conservación energética. |
| **3** | **Termodinámica de Evaporación** | Estima neutrones a evaporar $n_{\text{evap}} \approx E^* / 10\text{ MeV}$ y competencia de fisión. | Alerta roja si $E^* \gg 20\text{ MeV}$ y se afirma fusión fría o supervivencia automática. |
| **4** | **Consistencia Dimensional** | Audita unidades homogéneas ($\text{MeV}$, $\text{fm}$, $\text{pb}$ frente a $\text{mb}$). | Rechazo ante desfases de órdenes de magnitud ($10^9$ entre mb y pb). |
| **5** | **No-Circularidad (*A Priori*)** | Evalúa otros pares $(Z_1, Z_2)$ con $\text{AND}=0$ sin reajustar reglas. | Rechazo si la regla solo funciona para $(82, 44)$ tras conocer el resultado. |
| **6** | **Abogado del Diablo** | Expone en pantalla la objeción de competencia de fisión dominante a $E^* > 160\text{ MeV}$. | Obligatorio mostrar la objeción severa junto al resultado positivo. |
| **7** | **Criterio de Falsación Clara** | Define umbral medible: detección o ausencia de residuo en $\sigma_{\text{ER}} \sim 0{,}061\text{ pb}$. | Rechazo si el modelo se reacomoda ante cualquier medición negativa. |

---

## 5. Especificación del Laboratorio Interactivo y Ficha de Puente

Para integrarse como tercera pestaña dentro del Menú de Laboratorios de Hipótesis (junto a *Gravedad/Órbitas* y *Termodinámica Discreta*), el módulo **Colisionador de Fusión Simétrica (Nivel 3)** debe exponer una interfaz determinista con entradas configurables, presets auditados, Ficha de Puente de 5 campos y exportación reproducible en CSV.

### 5.1 Controles de Entrada y Presets

El panel interactivo debe permitir al usuario ingresar libremente los números atómicos y másicos $(Z_1, A_1)$ y $(Z_2, A_2)$, ajustar la energía en el centro de masas $E_{\text{c.m.}}$ ($\text{MeV}$) y alternar entre casos de prueba preconfigurados:

1. **Canal Canónico $^{208}_{82}\text{Pb} + {}^{102}_{44}\text{Ru} \to {}^{310}_{126}\text{Ubh}$:** Preset principal con conmutador explícito del exceso de masa del $^{102}\text{Ru}$ entre el valor del informe inicial ($-82{,}90\text{ MeV}$, que da $E^* = 160{,}85\text{ MeV}$ a $388{,}0\text{ MeV}$) y la revisión de Etapa A ($\approx -89{,}10\text{ MeV}$, que da $E^* = 154{,}65\text{ MeV}$).
2. **Referencia de Ventana de Fusión Fría ($E^* \in [10, 20]\text{ MeV}$):** Indicador comparativo que muestra dónde cae la zona experimental de baja excitación frente al régimen de alta excitación del canal simétrico, destacando la diferencia frente a blancos tradicionales de actínidos como Berkelio-249 o Californio-249.
3. **Controles Negativos (Refutación Activa):**
   * **CN-N1 (Acarreo no nulo):** Par con $Z_1 + Z_2 = 126$ donde $\text{AND} \neq 0$, como $Z_1 = 81$ (`1010001`) y $Z_2 = 45$ (`0101101`), que arroja $81 \mathbin{\&} 45 = 1 \neq 0$, demostrando que la suma decimal $126$ no basta cuando existe colisión de bits.
   * **CN-N2 (Excitación Sub-umbral / Falsa Fusión Fría):** Evaluar $E_{\text{c.m.}} < V_B$ (por ejemplo $300{,}0\text{ MeV} < 388{,}0\text{ MeV}$, rechazo cinemático en Paso 2) o activar la verificación de régimen térmico sobre $E^* = 160{,}85\text{ MeV}$ (alerta de competencia dominante de fisión en Paso 3).

### 5.2 Ficha de Puente de 5 Campos

Siguiendo el estándar de trazabilidad de los laboratorios previos, la pestaña debe incluir el bloque colapsable con la Ficha de Puente y un botón de descarga de resultados en CSV (`colisionador_126_resultados.csv`) con las columnas de Etapa 1, Etapa 2, Etapa 3 y veredicto.

| Campo de la Ficha | Contenido Declarado del Módulo |
| :--- | :--- |
| **1. Magnitudes y Escala** | Cargas $Z_1, Z_2 \in \mathbb{N}$ en registro binario de 7–9 bits; masas $A_1, A_2$; energías en $\text{MeV}$; radios nucleares en $\text{fm}$; sección eficaz en $\text{pb}$. |
| **2. Regla de Mapeo** | Nivel 1: operaciones bitwise $\text{AND}$, $\text{XOR}$, $\bmod 7$, $\div 8$, $\bmod 9$. Nivel 2/3: barrera de Bass ($R_{\text{int}}, V_C, V_B$), balance $Q$, $E^* = E_{\text{c.m.}} + Q$ y cascada $E^* / 10\text{ MeV}$. |
| **3. Hipótesis Nula / Límites** | El filtro $\text{AND}=0$ y $Z \bmod 7 = 0$ selecciona canales aritméticamente simétricos, pero **no** sustituye la dinámica de fisión-evaporación ni demuestra estabilidad física por sí solo. |
| **4. Criterios de Fallo** | Falla Paso 2 si $E_{\text{c.m.}} < V_B$; falla Paso 3 si $E^* > 20\text{ MeV}$ se clasifica como fusión fría; falla Paso 4 ante inconsistencia $\text{mb}/\text{pb}$. |
| **5. Peso Epistémico** | Aritmética binaria en **Nivel 1**; ecuaciones de Bass/Bethe-Weizsäcker como cálculo estándar de referencia; estabilidad y síntesis de $^{310}_{126}\text{Ubh}$ en **Nivel 3 (Hipótesis Abierta)**. |

---

## 6. Verificación de Referencia en C99 y Contrato de Salidas

El núcleo C99 auditado del Capítulo 6 (`test_aplicaciones_frontera.c`) implementa la verificación determinista de Nivel 1 para el canal $^{208}_{82}\text{Pb} + {}^{102}_{44}\text{Ru} \to {}^{310}_{126}\text{Ubh}$ bajo compilación estricta `-std=c99 -O3 -Wall -Wextra -Werror`:

```c
    /* 2. Verificación aritmética (Nivel 1) del canal Pb-208 + Ru-102 -> Ubh-310 */
    uint32_t z_pb = 82u, z_ru = 44u, a_total = 310u;
    uint32_t and_val = z_pb & z_ru;
    uint32_t xor_val = z_pb ^ z_ru;
    uint32_t mod7_val = (z_pb + z_ru) % 7u;
    double forma_octal = (double)a_total / 8.0;
    printf("[NUCLEAR] Pb-208 (Z=82) + Ru-102 (Z=44) -> Ubh-310 (Z=126, A=310):\n");
    printf("          AND=%u (OK) | XOR=%u (63<<1) | mod7=%u | 310/8=%.3f\n",
           and_val, xor_val, mod7_val, forma_octal);
```

Para extender este verificador en el laboratorio web de tres etapas, el motor interactivo debe acoplar esa salida de Nivel 1 con el evaluador de Etapa 2 ($R_{\text{int}}$, $V_C$, $V_B$, $Q$, $E^*$) y Etapa 3 ($n_{\text{evap}} \approx E^* / 10\text{ MeV}$, régimen térmico y alerta de fisión dominante), garantizando que el usuario pueda auditar en un solo flujo tanto la congruencia entera como el filtro termodinámico completo.
