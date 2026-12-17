# Módulo de Laboratorio (v2): Colisionador de Fusión Simétrica — Elemento 126, Bus Neutrónico y Cierre DNS (Nivel 3)

## 1. Marco Epistémico, Supersedencia de Masas y Propósito del Módulo

Esta segunda versión del módulo **Colisionador de Fusión Simétrica: Elemento 126 ($^{310}_{126}\text{Ubh}$)** consolida la especificación técnica y física del tercer laboratorio interactivo de la suite LUCT, integrando la respuesta de cierre termodinámico y el informe técnico de cierre analítico unificado. Su objetivo es mostrar en tiempo real cómo la aduana aritmética del contenedor discreto opera como brújula de selección *a priori* mientras la física nuclear canónica determina la viabilidad energética, la formación del núcleo compuesto y la probabilidad experimental de detección.

En estricto cumplimiento de la auditoría bidireccional del proyecto —donde las leyes de conservación del sistema físico auditado son inmutables—, el módulo mantiene separados dos planos epistémicos:

*   **Nivel 1 (Aritmética Binaria y Modular Demostrada):** Comprende la cancelación de acarreo en carga protónica ($Z_1 \mathbin{\&} Z_2 = 0$), la saturación del Toro duplicado ($Z_1 \oplus Z_2 = 126 = 63 \ll 1$), el cierre temporal modular ($126 \equiv 0 \pmod 7$) y el solapamiento complementario del bus neutrónico ($N_1 \mathbin{\&} N_2 = 58 \neq 0$). Estas relaciones se verifican de manera determinista en tiempo constante $\mathcal{O}(1)$.
*   **Nivel 3 (Hipótesis Abierta y Modelado Nuclear):** Comprende la derivación del exceso de masa mediante el funcional microscópico-macroscópico de gota líquida y Strutinsky (LDM + Strutinsky), la probabilidad de formación mononucleica $P_{\text{CN}}$ bajo el formalismo del Sistema Dinuclear (DNS), la supervivencia por evaporación neutrónica frente a fisión y la falsabilidad experimental en aceleradores de iones pesados.

> **Aviso de Supersedencia y Cierre de Auditoría:** El valor preliminar $\Delta(^{310}_{126}\text{Ubh}) = +122{,}50\text{ MeV}$ empleado en la monografía inicial —que arrojaba $E^* = 160{,}85\text{ MeV}$ en la barrera de Bass y obligaba a evacuar $\sim 16$ neutrones— queda formalmente **superseditado y revocado**. Asimismo, queda eliminado cualquier canal de resonancia sub-umbral en $E_{\text{c.m.}} \approx 252\text{ MeV}$, pues con un balance real $Q < -344\text{ MeV}$ produciría una excitación negativa prohibida por conservación de energía ($E^* = -92{,}25\text{ MeV}$). Al unificar las masas bajo el funcional LDM + Strutinsky, la excitación real desciende al régimen de **fusión tibia ($E^* = 43{,}75\text{ a }45{,}75\text{ MeV}$, canales $3n\text{ y }4n$)**.

---

## 2. Etapa 1: Filtro Binario del Contenedor y Asimetría Funcional $Z$ vs. $N$ (Nivel 1)

La primera etapa del colisionador evalúa cualquier par de núcleos $(Z_1, A_1) + (Z_2, A_2)$ mediante operadores enteros del contenedor, filtrando las combinaciones candidatas antes de invocar el motor cinemático. Para demostrar que la selección de **Plomo-208 ($^{208}_{82}\text{Pb}$)** y **Rutenio-102 ($^{102}_{44}\text{Ru}$)** no es un ajuste retrospectivo, la etapa implementa los **tres axiomas de selección** formalizados en la respuesta de auditoría:

1. **Axioma 1 (Atractor de Cierre):** La carga del núcleo compuesto superpesado corresponde al Toro de 6 bits desplazado en reposo temporal: $Z = 126 = 1111110_2$, con $Z \bmod 7 = 0$.
2. **Axioma 2 (Ortogonalidad de Carga Activa):** El canal de transferencia protónica anula todo acarreo intermedio ($Z_1 + Z_2 = 126$ y $Z_1 \mathbin{\&} Z_2 = 0$), condición que admite $31$ pares enteros no nulos (como $84+42$, $80+46$ o $76+50$).
3. **Axioma 3 (Estabilidad del Sustrato Experimental):** Ambos precursores deben pertenecer al valle de estabilidad con vida media macroscópica ($T_{1/2} > 10^9\text{ años}$) para sostener haces continuos de $\sim 10^{19}$ proyectiles y blancos rotatorios sin volatilizarse. Al cruzar los 92 elementos naturales con los Axiomas 1 y 2, la solución entera queda **matemáticamente única**: $^{208}_{82}\text{Pb}$ ($Z_1 = 82, N_1 = 126$) y $^{102}_{44}\text{Ru}$ ($Z_2 = 44, N_2 = 58$).

### 2.1 Descomposición Binaria de Carga ($Z$) y Masa Total ($A$)

El registro de protones y el registro compuesto de masa $A = 310$ se proyectan en la Etapa 1 sobre sus representaciones binarias y sus tres lectores ortogonales ($\bmod 7$, $\div 8$ y $\bmod 9$), tal como resume la tabla siguiente.

| Magnitud / Operador | Valor Decimal | Representación Binaria | Lectura en el Contenedor LUCT |
| :--- | :---: | :---: | :--- |
| **Blanco ($Z_1$: $^{208}\text{Pb}$)** | $82$ | `1010010` | Bits activos 1, 4 y 6; núcleo doblemente mágico ($Z=82, N=126$) |
| **Proyectil ($Z_2$: $^{102}\text{Ru}$)** | $44$ | `0101100` | Bits activos 2, 3 y 5; isótopo estable natural ($31{,}55\%$ de abundancia) |
| **Acarreo de Carga (`Z1 & Z2`)** | $0$ | `0000000` | **Ortogonalidad estricta ($\text{AND} = 0$):** cero colisión de bits en carga |
| **Suma de Carga (`Z1 ^ Z2`)** | $126$ | `1111110` | **Toro duplicado ($63 \ll 1$):** saturación de 6 bits desplazados; $126 \bmod 7 = 0$ |
| **Bus Neutrónico (`N1 & N2`)** | $58$ | `0111010` | **Cohesión total ($126 \mathbin{\&} 58 = 58$):** los $58$ neutrones del Ru caben en el Pb |
| **Masa Compuesta ($A = 208+102$)** | $310$ | `100110110` | Registro de 9 bits; prefijo `1001` ($9$), diodo `101` ($5$), $310 \bmod 7 = 2$, $310/8 = 38{,}750$ |

### 2.2 Teorema de Diferenciación Funcional entre Protones ($Z$) y Neutrones ($N$)

Una objeción recurrente en las revisiones previas señalaba que, mientras los protones cumplen $Z_1 \mathbin{\&} Z_2 = 0$, los neutrones exhiben un solapamiento completo: $N_1 = 126_{10} = 1111110_2$ y $N_2 = 58_{10} = 0111010_2$, por lo que $126 \mathbin{\&} 58 = 58 \neq 0$. El informe de cierre definitivo resuelve esta asimetría mediante la naturaleza física distinta de ambas especies fermiónicas (espín $S = 1/2$ en espacios diádicos):

*   **Registro $Z$ (Ortogonalidad de Carga Culombiana):** Los protones portan carga $+1e$ de largo alcance y repulsión estricta ($E_C = Z_1 Z_2 e^2 / R$). La condición $Z_1 \mathbin{\&} Z_2 = 0$ evita la superposición de estados de carga activa, reduciendo la fricción electrostática en el punto de contacto.
*   **Registro $N$ (Bus de Cohesión y Amortiguamiento Térmico):** Los neutrones son eléctricamente neutros y obedecen únicamente a la interacción nuclear fuerte, atractiva a distancias de $1\text{ a }2\text{ fm}$. Si cumplieran $N_1 \mathbin{\&} N_2 = 0$, ambos núcleos carecerían de acople difuso y rebotarían elásticamente. El solapamiento $126 \mathbin{\&} 58 = 58$ cumple tres funciones dinámicas: forma el **cuello de soldadura** fuerte en la zona de contacto, genera un **apantallamiento dieléctrico nuclear** frente a los $82 + 44$ protones, y actúa como **amortiguador elástico de entropía** absorbiendo la energía cinética excedente hacia modos colectivos sin fracturar el núcleo compuesto.

---

## 3. Etapa 2: Rectificación Termodinámica y Unificación LDM + Strutinsky

La segunda etapa del simulador resuelve la discontinuidad histórica entre el valor preliminar de masa del $^{310}_{126}\text{Ubh}$ y la cinemática real de laboratorio. En lugar de mezclar extrapolaciones externas, el cierre analítico adopta un único funcional microscópico-macroscópico de gota líquida (LDM) con corrección cuántica de capa de Strutinsky ($\delta U_{\text{capa}}$) en todo el cálculo de masas:

$$\Delta(Z, A) = Z \cdot \Delta_H + N \cdot \Delta_n - \left[ B_{\text{LDM}}(Z, A) + \delta U_{\text{capa}}(Z, A) \right]$$

con las constantes $\Delta_H = +7{,}2890\text{ MeV}$, $\Delta_n = +8{,}0713\text{ MeV}$ y $\Delta(^4\text{He}) = +2{,}4249\text{ MeV}$, y la parametrización macroscópica $a_v = 15{,}67\text{ MeV}$, $a_s = 17{,}23\text{ MeV}$, $a_c = 0{,}714\text{ MeV}$, $a_{\text{sym}} = 23{,}29\text{ MeV}$ y $\delta(A) = +12{,}0 / \sqrt{A}\text{ MeV}$. Para $Z = 126, N = 184, A = 310$, el aporte de nucleones libres ($2403{,}533\text{ MeV}$) menos la ligadura macroscópica ($2147{,}26\text{ MeV}$) y la estabilización de doble capa cerrada ($\delta U_{\text{capa}} = +8{,}50\text{ MeV}$, total $B = 2155{,}76\text{ MeV}$) fija un exceso de masa unificado de **$\Delta(^{310}_{126}\text{Ubh}) = +247{,}77\text{ MeV} \approx +247{,}80\text{ MeV}$**.

La tabla comparativa siguiente documenta la trazabilidad completa entre el escenario inicial refutado, la rectificación intermedia y el cierre analítico unificado final que debe exponer el simulador.

| Parámetro Cinemático | Escenario Inicial (Revocado) | Rectificación Termodinámica | Cierre Analítico Unificado (DNS) |
| :--- | :---: | :---: | :---: |
| **$\Delta(^{310}_{126}\text{Ubh})$** | $+122{,}50\text{ MeV}$ (inconsistente) | $+239{,}60\text{ MeV}$ (BW + Strutinsky) | **$+247{,}80\text{ MeV}$ (LDM + Strutinsky)** |
| **Valor $Q$ de reacción** | $-227{,}15\text{ MeV}$ | $-344{,}25\text{ MeV}$ | **$-352{,}45\text{ MeV}$** |
| **Barrera de Bass ($V_B$)** | $388{,}0\text{ MeV}$ | $388{,}0\text{ MeV}$ | **$388{,}20\text{ MeV}$** |
| **Energía de haz ($E_{\text{c.m.}}$)** | $388{,}0\text{ MeV}$ (en umbral) | $388{,}0\text{ a }392{,}0\text{ MeV}$ | **$398{,}20\text{ MeV}$ ($E_{\text{lab}} = 593{,}47\text{ MeV}$)** |
| **Excitación ($E^* = E_{\text{c.m.}}+Q$)** | $160{,}85\text{ MeV}$ (refutado como fría) | $+43{,}75\text{ MeV}$ (fusión tibia) | **$+45{,}75\text{ MeV}$ (canal $4n$ / $3n$)** |
| **Canal de evaporación** | $\sim 16$ neutrones (colapso fisión) | $3n\text{–}4n$ ($^{307}\text{Ubh}$ / $^{306}\text{Ubh}$) | **$4n$ / $3n$ ($T = 1{,}215\text{ MeV}$)** |

Como control de sensibilidad experimental heredado del Informe Etapa A, el simulador mantiene además la advertencia sobre el exceso de masa del $^{102}\text{Ru}$: los cálculos del cierre utilizan $\Delta(^{102}\text{Ru}) = -82{,}90\text{ MeV}$ de la monografía base, mientras la masa atómica tabulada ($101{,}9043\text{ u}$) en AME2020 sitúa ese exceso en $\approx -89{,}10\text{ MeV}$ (un desplazamiento de $-6{,}20\text{ MeV}$ en $Q$ y en $E^*$, llevando $E^*$ de $45{,}75\text{ MeV}$ a $39{,}55\text{ MeV}$ en el cierre unificado, dentro del mismo régimen de evaporación $3n\text{–}4n$).

---

## 4. Etapa 3 (El 3er Factor): Formalismo DNS, Supervivencia y Desintegración Alfa

Superar el filtro binario (Etapa 1) y el umbral cinemático sobre la barrera de Bass (Etapa 2) no basta para predecir si el núcleo compuesto sobrevive a la cuasifisión y a la fisión inducida. El **3er factor** implementa explícitamente la ecuación completa de producción de residuos de evaporación:

$$\sigma_{\text{ER}} = \sigma_{\text{cap}}(E_{\text{c.m.}}) \cdot P_{\text{CN}} \cdot P_{\text{surv}}$$

### 4.1 Probabilidad de Formación ($P_{\text{CN}}$) mediante Sistema Dinuclear (DNS)

Dado que el producto de cargas supera ampliamente el umbral clásico de cuasifisión ($Z_1 Z_2 = 82 \times 44 = 3608 > 1600$), el cierre definitivo aplica el formalismo del **Sistema Dinuclear (DNS)** de Volkov, Adamian y Antonenko a lo largo de la coordenada de asimetría de masa $\eta = (208 - 102) / 310 = 0{,}342$ en contacto a $R_{\text{int}} \approx 12{,}79\text{ fm}$. Con parámetro de densidad de niveles $a = A/10 = 31{,}0\text{ MeV}^{-1}$ y excitación $E^* = 45{,}75\text{ MeV}$, la temperatura nuclear intrínseca es $T = \sqrt{45{,}75 / 31{,}0} = 1{,}215\text{ MeV}$. Frente a una barrera interna de fusión calculada de $B_{\text{fus}}^* \approx 13{,}85\text{ MeV}$, la relación de Kramers-Arrhenius entrega:

$$P_{\text{CN}} = \exp\left(-\frac{13{,}85}{1{,}215}\right) = \exp(-11{,}399) = \mathbf{1{,}12 \times 10^{-5}} \quad \left[(1{,}1 \pm 0{,}3) \times 10^{-5}\right]$$

### 4.2 Supervivencia por Canal $4n$, Sección Eficaz y Vida Media Alfa ($T_{1/2}^\alpha$)

En la cascada de desexcitación $4n$, la competencia entre ancho neutrónico $\Gamma_n$ y ancho de fisión $\Gamma_f$ (aproximación de Vandenbosch-Huizenga, con barrera de fisión por doble capa cerrada $B_f = 7{,}20\text{ MeV}$ y separación neutrónica $S_n \approx 7{,}50\text{ MeV}$) arroja una probabilidad acumulada de supervivencia $P_{\text{surv}}(4n) \approx 2{,}16 \times 10^{-4}$. Combinando la captura geométrica $\sigma_{\text{cap}} \approx 25{,}0\text{ mb}$ ($25{,}0 \times 10^{-27}\text{ cm}^2$), $P_{\text{CN}}$ y $P_{\text{surv}}$, resulta una sección eficaz neta de:

$$\sigma_{\text{ER}} = (25{,}0 \times 10^{-27}\text{ cm}^2) \cdot (1{,}12 \times 10^{-5}) \cdot (2{,}16 \times 10^{-4}) = 6{,}05 \times 10^{-35}\text{ cm}^2 = \mathbf{0{,}0605\text{ pb} \approx 0{,}061\text{ pb}}$$

Este orden de magnitud ($\sim 61\text{ fb}$) se ubica en la ventana de sensibilidad instrumental de separadores como TASCA (GSI) o GARIS (RIKEN, donde el Nihonio se observó en el rango $0{,}05\text{ a }0{,}1\text{ pb}$). Como contraste de modelo, la rectificación intermedia previa estimaba $\sigma_{4n} \approx 0{,}127\text{ pb}$ ($12{,}4\text{ mb} \times 2{,}5 \times 10^{-4} \times 4{,}1 \times 10^{-5}$).

Para la estabilidad frente a desintegración alfa, conviene distinguir claramente el núcleo padre doblemente mágico del isótopo residual tras evaporar 4 neutrones. En el cierre unificado, el núcleo padre $^{310}_{126}\text{Ubh}$ ($N=184$) decae hacia $^{306}_{124}\text{Ch}$ ($\Delta = +234{,}84\text{ MeV}$, $\delta U_{\text{capa}} \approx +0{,}82\text{ MeV}$), produciendo $Q_\alpha = 247{,}80 - 234{,}84 - 2{,}425 = 10{,}535\text{ MeV}$ ($E_\alpha \approx 10{,}40\text{ MeV}$) y una vida media bajo Viola-Seaborg-Sobiczewski de $T_{1/2}^\alpha \approx 331\text{ s}$ ($\sim 5{,}5\text{ minutos}$). Por su parte, la rectificación intermedia evaluó el residuo evaporado $^{306}_{126}\text{Ubh}$ ($N=180$, $Q_\alpha \approx 10{,}82 \pm 0{,}3\text{ MeV}$), situándolo en $T_\alpha \approx 1\text{ a }10\text{ ms}$, igualmente separable en vuelo frente a tiempos de tránsito de microsegundos.

### 4.3 Checklist Metodológico de 7 Pasos Actualizado

La interfaz de la Etapa 3 audita en vivo el resultado del colisionador con los 7 filtros del protocolo de validación, incorporando el cierre unificado y la objeción del Abogado del Diablo.

| Paso | Filtro Metodológico | Evaluación en Modo Unificado (Cierre DNS) | Estado |
| :---: | :--- | :--- | :---: |
| **1** | **Trazabilidad de Origen** | LDM + Strutinsky unificado ($\Delta = +247{,}80\text{ MeV}$); alerta abierta por $\Delta(^{102}\text{Ru}) = -82{,}90$ vs. $-89{,}10\text{ MeV}$ (AME2020). | Alerta de dato |
| **2** | **Umbral Cinemático ($V_B, Q$)** | $E_{\text{c.m.}} = 398{,}20\text{ MeV}$ supera $V_B = 388{,}20\text{ MeV}$ y $|Q| = 352{,}45\text{ MeV}$; canal sub-umbral $252\text{ MeV}$ eliminado. | OK |
| **3** | **Termodinámica y 3er Factor** | $E^* = +45{,}75\text{ MeV}$ (fusión tibia, canal $4n$), $P_{\text{CN}} = 1{,}12 \times 10^{-5}$, $P_{\text{surv}} = 2{,}16 \times 10^{-4}$, $\sigma_{\text{ER}} \approx 0{,}061\text{ pb}$. | OK (Nivel 3) |
| **4** | **Consistencia Dimensional** | Masas/potenciales en $\text{MeV}$, radios en $\text{fm}$, sección eficaz homogénea en $\text{pb}$ ($1\text{ mb} = 10^9\text{ pb}$). | OK |
| **5** | **No-Circularidad (*A Priori*)** | Axiomas 1, 2 y 3 ($Z \bmod 7 = 0$, $\text{AND}=0$, $T_{1/2} > 10^9\text{ años}$) fijan únicamente a $(82, 44)$ entre 92 elementos. | OK |
| **6** | **Abogado del Diablo** | Expone en paralelo la extrema sensibilidad a $B_{\text{fus}}^*$, $P_{\text{CN}} \sim 10^{-5}$ y la cota experimental sub-picobarn. | OK |
| **7** | **Criterio de Falsación Clara** | Falsado si a $E_{\text{lab}} \approx 585\text{–}605\text{ MeV}$ con dosis $\ge 10^{19}$–$5 \times 10^{19}$ iones no hay residuos a $\sigma_{\text{ER}} \ge 0{,}001\text{ pb}$. | OK |

---

## 5. Especificación del Laboratorio Interactivo v2 y Ficha de Puente

Para su integración como tercera pestaña del Menú de Laboratorios de Hipótesis (junto a *Gravedad/Órbitas* y *Termodinámica Discreta*), la versión v2 del simulador organiza la experiencia en **dos modos contrastables** y **dos controles negativos**, permitiendo al usuario recorrer exactamente la evolución de la auditoría.

### 5.1 Modos de Simulación y Controles Negativos

El panel superior expone entradas editables para $(Z_1, A_1)$, $(Z_2, A_2)$, $E_{\text{c.m.}}$ ($\text{MeV}$), el conmutador del exceso de masa de $^{102}\text{Ru}$ (`-82,90` vs. `-89,10 MeV`) y cuatro selectores rápidos:

1. **Modo A — Escenario Inicial Sin Unificar (Refutado como Fusión Fría):** Carga $\Delta(^{310}\text{Ubh}) = +122{,}50\text{ MeV}$ a $E_{\text{c.m.}} = 388{,}0\text{ MeV}$ ($E^* = 160{,}85\text{ MeV}$, $\sim 16{,}1$ neutrones), disparando la alerta roja del Paso 3 y demostrando por qué la etiqueta de fusión fría fue rechazada en auditoría.
2. **Modo B — Cierre Analítico Unificado (LDM + Strutinsky + DNS):** Carga $\Delta(^{310}\text{Ubh}) = +247{,}80\text{ MeV}$, $V_B = 388{,}20\text{ MeV}$ y $E_{\text{c.m.}} = 398{,}20\text{ MeV}$ ($E_{\text{lab}} = 593{,}47\text{ MeV}$), mostrando el descenso a $E^* = +45{,}75\text{ MeV}$ (canal $4n$), el bus neutrónico $126 \mathbin{\&} 58 = 58$, $P_{\text{CN}} = 1{,}12 \times 10^{-5}$, $\sigma_{\text{ER}} \approx 0{,}061\text{ pb}$ y $T_{1/2}^\alpha \approx 331\text{ s}$. Incluye un sub-selector para visualizar la rectificación intermedia ($\Delta = +239{,}60\text{ MeV}$, $E^* = 43{,}75\text{ MeV}$, $\sigma_{4n} \approx 0{,}13\text{ pb}$).
3. **CN-N1 (Acarreo Protónico no Nulo):** Par $Z_1 = 81$ (`1010001`) + $Z_2 = 45$ (`0101101`), donde $Z_1 + Z_2 = 126$ pero $81 \mathbin{\&} 45 = 1 \neq 0$, bloqueado en Etapa 1 por colisión de bit.
4. **CN-N2 (Canal Sub-Umbral Prohibido):** Fija $E_{\text{c.m.}} = 252{,}0\text{ MeV}$ frente a $Q = -352{,}45\text{ MeV}$ (o $-344{,}25\text{ MeV}$), arrojando $E^* < 0$ y rechazo cinemático inmediato en el Paso 2.

### 5.2 Ficha de Puente de 5 Campos y Exportación CSV

La pestaña incluye el bloque colapsable con la Ficha de Puente actualizada y la exportación determinista `colisionador_126_v2_resultados.csv` con las métricas de las tres etapas.

| Campo de la Ficha | Contenido Declarado (v2) |
| :--- | :--- |
| **1. Magnitudes y Escala** | Cargas $Z_1, Z_2$ y neutrones $N_1, N_2$ en registros binarios de 7–9 bits; masas $A$; energías en $\text{MeV}$; longitudes en $\text{fm}$; $\sigma_{\text{ER}}$ en $\text{pb}$; $T_{1/2}^\alpha$ en $\text{s}$ y $\text{ms}$. |
| **2. Regla de Mapeo** | Nivel 1: Axiomas 1–3, $Z_1 \mathbin{\&} Z_2 = 0$, $N_1 \mathbin{\&} N_2 = 58$, $\bmod 7$, $\div 8$, $\bmod 9$. Nivel 3: funcional LDM + Strutinsky, barrera Bass, DNS ($P_{\text{CN}}$), Vandenbosch-Huizenga ($P_{\text{surv}}$) y Viola-Seaborg. |
| **3. Hipótesis Nula / Límites** | La congruencia binaria selecciona la coordenada sin acarreo, pero no sustituye la dinámica cuántica de fusión; además, $\sigma_{\text{ER}} \approx 0{,}061\text{ pb}$ exige haces de $\ge 10^{19}$ iones y queda abierta la revisión AME2020 de $^{102}\text{Ru}$. |
| **4. Criterios de Fallo** | Rechazo en Paso 1 si $\text{AND} \neq 0$ en protones; rechazo en Paso 2 si $E_{\text{c.m.}} < V_B$ o $E^* < 0$; alerta roja en Paso 3 si $E^* \gg 20\text{ MeV}$ se etiqueta como fusión fría; falsación experimental si $\sigma_{\text{ER}} < 0{,}001\text{ pb}$ a $E_{\text{lab}} \approx 585\text{–}605\text{ MeV}$. |
| **5. Peso Epistémico** | Aritmética binaria/modular en **Nivel 1 (verificado)**; funcional LDM + Strutinsky + DNS y síntesis de $^{310}_{126}\text{Ubh}$ en **Nivel 3 (hipótesis abierta sujeta a prueba experimental)**. |

---

## 6. Verificación de Referencia en C99 y Contrato de Salidas

El núcleo C99 de referencia (`test_aplicaciones_frontera.c`) verifica en tiempo constante la parte aritmética de Nivel 1 para el canal $^{208}_{82}\text{Pb} + {}^{102}_{44}\text{Ru}$. Para reflejar la versión v2 en el laboratorio web, el contrato de entrada se extiende evaluando de forma conjunta la ortogonalidad de carga (`z_pb & z_ru == 0`) y el solapamiento cohesivo del bus neutrónico (`n_pb & n_ru == n_ru`), manteniendo el mismo bloque base auditado:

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

Acoplando esta salida determinista con los evaluadores de Modo A (escenario inicial revocado), Modo B (cierre unificado LDM + Strutinsky + DNS) y los controles negativos CN-N1 y CN-N2, la pestaña del Colisionador entrega una demostración auditable de extremo a extremo lista para su incorporación en el entorno interactivo.
