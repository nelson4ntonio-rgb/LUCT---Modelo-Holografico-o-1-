# LUCT-núcleo: un kernel entero determinista de 9 bytes y un gas reticular quiral formulado en ℤ₇*

**Informe técnico v0.1 — no revisado por pares**

> **Estado del documento.** Este informe contiene únicamente afirmaciones de **Nivel 1** (demostradas o verificables por comprobación exhaustiva) y **Nivel 2** (medidas, con protocolo reproducible y error declarado). Las aplicaciones a otras disciplinas **no forman parte de este informe**; se tratan como hipótesis sin validar en un registro separado (Anexo, Nivel 3). Toda cifra de este texto se reproduce con el paquete adjunto (`reproducir.sh`).

**Autor:** _[nombre, ORCID]_ · **Fecha:** _[AAAA-MM-DD]_ · **Licencia sugerida:** texto CC BY 4.0, código MIT o Apache-2.0 · **Versión:** 0.1

---

## Resumen

Presentamos un núcleo computacional compuesto por tres piezas verificadas. (1) Un conjunto de resultados de aritmética modular elemental sobre ℤ₇*, el ciclo decimal de 1/7 y sumas gnomónicas en retículas racionales, con demostraciones completas (Apéndice A). (2) Un kernel de célula de **9 bytes**, determinista, sin ramas condicionales, con una actualización medida de ≈ 4,2 ns por célula y tick, y un autotest que verifica determinismo, isotropía y el periodo exacto de su reloj interno (1792 ticks). (3) Una **reformulación en ℤ₇*** del gas reticular FHP-I —las seis direcciones de la retícula hexagonal se etiquetan con 3ᵏ mod 7— cuya tabla de colisión es idéntica bit a bit a la clásica, y una caracterización de su variante de **quiralidad fija**: el valor propio de cizalla del operador de colisión linealizado es complejo, la viscosidad medida es ≈ 0,70 veces la de la variante estocástica (predicho 0,704), y aparece una variación transversal de densidad compatible con viscosidad impar. Una suite reproducible (T0–T4) verifica conservación exacta de partículas, perfil de Poiseuille, viscosidad por decaimiento de modos y una predicción **sin parámetros ajustados** de la caída de presión en un estrechamiento (acuerdo dentro del 5 % tras estimar la altura efectiva del canal). Se publican, además, los resultados negativos y las afirmaciones previas retiradas. El método no sustituye a la hidrodinámica establecida: reproduce un esquema conocido (Frisch–Hasslacher–Pomeau, 1986) con una formulación y una implementación entera, compacta y determinista.

**Abstract (EN).** We report a computational core with three verified components: (1) elementary modular-arithmetic results on ℤ₇*, the decimal cycle of 1/7 and gnomonic sums on rational lattices, with full proofs; (2) a 9-byte deterministic, branch-free cell kernel (≈4.2 ns per cell update on a 2.1 GHz Xeon) with a self-test covering determinism, isotropy and the exact period (1792 ticks) of its internal clock; (3) a reformulation of the FHP-I lattice gas in ℤ₇* (hexagonal directions labelled by 3ᵏ mod 7) whose collision table is bit-identical to the classical one, together with a characterization of the fixed-chirality variant (complex shear eigenvalue of the linearized collision operator, viscosity ratio ≈0.70 versus the stochastic rule, and a transverse density signature consistent with odd viscosity). A reproducible suite (T0–T4) checks exact particle conservation, Poiseuille profiles, viscosity from mode decay, and a parameter-free prediction of the pressure drop across a constriction. Negative results and withdrawn claims are reported. This is a technical report, not peer reviewed; it claims no new physics.

---

## 1. Alcance, postura y niveles de evidencia

**Postura (instrumentalismo posicional, definición operativa).** Se evalúa el sistema como un *instrumento de cómputo*: se juzga por exactitud frente a medidas o soluciones analíticas, por costo y por reproducibilidad, no por una afirmación ontológica sobre la naturaleza. Cuando una sección interpreta, lo declara (Nivel 3) y no sostiene conclusiones.

| Nivel | Significado | Admitido en este informe |
|---|---|---|
| **1** | Demostrado o verificado por comprobación exhaustiva | Sí |
| **2** | Medido, con protocolo reproducible y error declarado | Sí |
| **3** | Interpretación o hipótesis sin validar | No (solo en Anexo, marcado) |

**Lo que este informe NO afirma:** que el sistema resuelva Navier–Stokes en general, que explique curvas de rotación galácticas, que sea criptográficamente seguro o resistente a ataques cuánticos, ni que optimice redes. Ninguna de esas afirmaciones tiene hoy evidencia (ver §7 y Anexo).

## 2. Contribuciones

- **C1 (Nivel 1).** Formulación en ℤ₇* de la regla de colisión FHP-I con identidad exhaustiva de tablas (64 entradas × 2 quiralidades).
- **C2 (Nivel 2).** Caracterización de la variante de quiralidad fija: valor propio complejo, viscosidad predicha y medida, firma de viscosidad impar. *Novedad pendiente de revisión bibliográfica.*
- **C3 (Nivel 1/2).** Kernel de 9 bytes con autotest: determinismo, isotropía, reloj de periodo 1792, ≈ 4,2 ns por actualización.
- **C4 (Nivel 2).** Suite T0–T4 reproducible, incluida una predicción de ΔP sin parámetros ajustados.
- **C5.** Registro transparente de negativos y de afirmaciones retiradas (§6).
- **C6.** Protocolo de preregistro para la hipótesis astrofísica (§7), sin resultados.

## 3. Núcleo aritmético (Nivel 1)

Los enunciados y demostraciones completas están en el **Apéndice A**. Resumen:

| ID | Resultado | Nota |
|---|---|---|
| T1.1–1.3 | Todo primo p > 3 cumple p ≡ ±1 (mod 6); gemelos (p, p+2) con p > 3 cumplen 6 \| p+1 | Condición necesaria, no suficiente |
| T2.1–2.4 | 10 tiene orden 6 mod 7; 1/7 = 0,‾142857; k/7 son rotaciones de 142857; la duplicación mod 999999 parte los seis repetends en dos órbitas de 3 ({R₁,R₂,R₄}, {R₃,R₆,R₅}) | Órbitas = clases de ⟨2⟩ en ℤ₇* |
| A.5 | La duplicación sobre los repetends k/13 forma una única órbita de 12 | 2 es raíz primitiva mod 13 |
| T3.1–3.4 | Sumas gnomónicas: S₀ = (k−1)/2, S₁ = 3S₀; núcleo : envolvente = 1 : (4ᵈ − 1) exactamente | **Enunciado corregido** respecto a v1.1: región ((0,1)∪(1,2))ᵈ |
| P4.1 | mcm(56,63,72) = 504 = 7·8·9 | El valor 504 resulta de elegir k = 5 (S₀ = 2) |
| A.1 | **Corregido:** para x = n/10ᵏ con 10 ∤ n, si x/8 no es entero, su último dígito decimal significativo es 5 **si y solo si 8 ∤ n** | Verificado en 21 000 casos. *No discrimina*: vale para cualquier división por 2ʲ |
| T5.1 | (3/2)ᵃ(7/10)ᵇ, a,b ∈ ℕ₀, es denso en ℝ⁺ | **Demostración corregida** (distancia circular y entero más cercano) |
| P-R | El subsistema (t, m) del kernel tiene periodo exacto 7·256 = 1792 | mcd(27, 256) = 1 |

**Advertencia de alcance.** Estos resultados son aritmética elemental, en gran parte clásica (criba 6k±1, números cíclicos, sumas de progresiones, densidad de órbitas irracionales). Por sí solos no implican nada sobre magnitudes físicas. El Corolario de densidad implica además que *cualquier* número positivo se aproxima con exponentes suficientemente grandes: un acierto con estas constantes solo cuenta como evidencia si la cota de exponentes y la fórmula se fijan antes de ver el dato.

## 4. Kernel de 9 bytes (Nivel 1/2)

**Estructura.** `luct_cell_t`: nueve `uint8_t` (posición x,y,z en (ℤ/256)³; fase t mod 7; registro de fase `m_div8`; raíz digital derivada; firma `id_clase`; `densidad` derivada; contador `enlace_c0`). Tablas de solo lectura: **1494 bytes**.

**Verificado con `luct_kernel_v12.c` (compilado con `-std=c99 -Wall -Wextra -O3`, sin avisos):**

| Control | Resultado |
|---|---|
| `sizeof(luct_cell_t)` | 9 |
| Determinismo (memoria previa 0x00 / 0xA5 / 0xFF) | checksums idénticos |
| Isotropía: deriva media por célula y tick | (+0,00006, −0,00011, −0,00000) |
| Periodo del reloj (t, m) sin colisiones | 1792 ticks (= 7·256) |
| Ensamblador de `luct_step` | 65 instrucciones, **0 saltos condicionales**, 1 `cmov` |
| Costo por actualización (1 millón de celdas × 10 ticks, mejor de 5 tras calentamiento) | **mínimo 4,17 ns, mediana 4,23 ns** (Xeon 2,1 GHz, gcc 13.3) |

**Qué es y qué no es.**
- Cada celda evoluciona **de forma independiente**: no hay acoplamiento entre celdas. Por eso el kernel *no* simula fluidos ni campos; el costo de 4 ns no se compara con el de un autómata de vecindad (otra computación).
- `m_div8` es un **registro de fase** (rotación en ℤ/256, +27 por ciclo de 7 ticks), **no una masa**: no se conserva.
- La versión v1.1 contenía cuatro defectos corregidos en v1.2: lectura de campos sin inicializar (no determinista), octante tomado de `s_root9 & 7` (sesgo: el octante 1 pesaba 22,2 % frente a 11,1 %, con deriva neta), comentario erróneo de "conservación de masa", y tamaño de tablas declarado como 888 B.

## 5. Gas reticular en ℤ₇*: la suite T0–T4 (Nivel 2)

**Antecedentes.** El gas reticular HPP (Hardy–de Pazzis–Pomeau, 1973), el FHP (Frisch–Hasslacher–Pomeau, 1986) y los métodos de Boltzmann en retícula derivan hidrodinámica macroscópica de reglas locales discretas. Este trabajo **no** propone el principio; propone una formulación, una caracterización de una variante y una implementación entera compacta.

**Formulación en ℤ₇*.** Las seis direcciones k = 0…5 de la retícula hexagonal se etiquetan con 3ᵏ mod 7 (3 es raíz primitiva). Rotar 60° es multiplicar por 3; invertir una dirección es a ↔ 7−a. Choque frontal: {a, 7−a} → {3a, 7−3a} (o {5a, 7−5a} con la otra quiralidad). Choque triple: {1,2,4} ↔ {3,5,6} (las dos órbitas de duplicación del T2.4). La tabla de 64 entradas resultante es **idéntica bit a bit** a FHP-I (comprobación exhaustiva, ambas quiralidades). Conserva masa y momento por estructura: los pares {a, −a} tienen momento cero y {1,2,4} también (tres vectores a 120°). La elección de ℤ₇* no es esencial: cualquier grupo cíclico de orden 6 (por ejemplo ℤ₉*) sirve.

**Resultados.** Dominio periódico con muros por rebote, fuerza solo en una zona de bomba, retícula 320×64 (T0–T2) y 640×64 (T4).

| Test | Resultado |
|---|---|
| **T0** conservación de partículas | Exacta en todas las corridas |
| **T1** continuidad (flujo garganta/ancho) | 1,003 – 1,005 (4 semillas) |
| **T1** razón de velocidades garganta/ancho | 2,232 – 2,240, frente a la geométrica 2,067; la diferencia (8 %) la explica la compresibilidad: razón de densidades 1,076 – 1,080 |
| **T2** perfil de Poiseuille (estocástica) | R² parabólico 0,988 – 0,994; u_máx/u_medio 1,435 – 1,469 (teoría entre placas: 1,5) |
| **T2** quiralidad fija (1 semilla) | R² 0,996; u_máx/u_medio 1,431 |

**Ablación de la regla (1 semilla).** Solo choques triples: conserva masa y momento pero R² = 0,687 (no hay hidrodinámica). Solo choques frontales: R² = 0,695. Se necesitan ambos. El "complemento de bits" aplicado a los choques frontales **viola T0**: +245 % de partículas. Un "sumidero" que absorbe los pares frontales destruye el 96,8 %. Ambos se registran como negativos (§6).

**T3: viscosidad por decaimiento de modos** (dominio periódico 96×112, ensemble de 128–256 realizaciones, error por *bootstrap* sobre realizaciones). A d = 0,30, ν en unidades de retícula:

| Modo | Estocástica | Determinista | Razón |
|---|---|---|---|
| Cizalla u_x(y) | 0,698 ± 0,007 | 0,487 ± 0,005 | 0,70 |
| Cizalla u_y(x) | 0,709 ± 0,008 | 0,499 ± 0,005 | 0,70 |
| Taylor–Green | 0,702 ± 0,010 | 0,496 ± 0,006 | 0,71 |

Barrido de densidad (media de ambas orientaciones, error típico ≈ 0,01): d = 0,20 / 0,25 / 0,30 → estocástica 0,738 / 0,687 / 0,710; determinista 0,527 / 0,498 / 0,495.

**Explicación cuantitativa.** El operador de colisión linealizado (aproximación de Boltzmann) tiene, para el modo de cizalla, λ₂ = −3d(1−d)³ en la regla estocástica (real; reproduce ν = 1/(12d(1−d)³) − 1/8 = 0,685 a d = 0,30). En la regla determinista λ₂ = −3d(1−d)³ **− 0,178 i** (a d = 0,30): la misma parte real, pero una parte imaginaria que no existe en la estocástica. Aplicando la misma fórmula a la parte par se predice ν_det = 0,482 y una razón det/est de **0,704**; la razón medida es **0,707 ± 0,006** (σ por razón estimada en ≈ 0,015). Los valores absolutos medidos quedan entre 2,6 % y 8,5 % por encima de la predicción de Boltzmann en ambas reglas, diferencia compatible con que esa teoría sea una aproximación. *La extensión de la fórmula al caso complejo es heurística; su respaldo es el acuerdo con la medición.* Una hipótesis alternativa (razón 2/3) queda a 6,6σ.

**T4: caída de presión sin parámetros ajustados.** Predicción de lubricación, ΔP = ∫ 12 ν Q / h(x)³ dx, con ν(d) **medida en T3** y el flujo Q medido como dato de entrada, entre dos secciones anchas de un canal con estrechamiento suave (640×64, estrechamiento de 62 a 30 filas en 160 columnas, 5 bloques de 12 000 ticks, T0 exacta):

| Regla | d medio | ΔP pred/med (h efectiva) | ΔP pred/med (h nominal) | Gradiente en garganta pred/med |
|---|---|---|---|---|
| Estocástica | 0,245 | 1,012 ± 0,014 | 1,146 | 0,947 ± 0,043 |
| Determinista | 0,245 | 0,948 ± 0,007 | 1,132 | 0,983 ± 0,029 |
| Estocástica | 0,195 | 1,000 ± 0,011 | 1,181 | 1,047 ± 0,052 |
| Determinista | 0,195 | 1,045 ± 0,007 | 1,199 | 1,010 ± 0,037 |

Criterios fijados antes de correr: ΔP dentro del 10 % (cumplido 4/4), gradiente local dentro del 15 % (4/4), segunda densidad (cumplido). **Salvedad:** el criterio primario usa una altura efectiva del canal inferida del perfil de Poiseuille; con la altura nominal las cuatro predicciones fallan (13–20 %). Como ΔP ∝ h⁻³, ±1 fila de incertidumbre en la posición de la pared equivale a ≈ ±5 %, sistemática que supera los errores estadísticos de la tabla.

**Señal de viscosidad impar (hallazgo preliminar).** Solo la regla determinista muestra una variación lineal de densidad *a través* del canal: −0,0022 y −0,0024 (relativa), frente a +0,0001 en la estocástica. Es el orden de magnitud esperado para un fluido con simetría de reflexión rota (viscosidad impar), según una estimación aproximada de normalización incierta. **No está verificado cuantitativamente.** La regla determinista no es un fluido "con menos fricción", sino un fluido **quiral**.

**Costo.** El arnés (sin optimizar) tarda ≈ 10 ns por nodo y paso; un canal de 640×64 ocupa ≈ 123 KB (1 byte por nodo, dos búferes y una máscara). No se ha medido en hardware antiguo.

## 6. Negativos y afirmaciones retiradas

Criterios declarados donde existen. "Sin estadístico" marca criterios que deben cuantificarse antes de la versión 1.0.

| ID | Hipótesis | Criterio | Resultado | Estado |
|---|---|---|---|---|
| N1 | Densidad de {(3/2)ᵃ(10/7)ᵇ}, a,b ∈ ℕ₀, en ℝ⁺ | inf ≥ 1 ⇒ no cubre (0,1) | Refutado; corregido con el generador 7/10 | Matemático |
| N2 | Predicción lineal de Z por saltos ÷7 | Sin estadístico | Descartado por argumento (llenado por capas) | Pendiente de cuantificar |
| N3 | Sincronía lunar 2π | Umbral por fijar (0,10 % o 3 ‰ en documentos previos) | Discrepancia 0,70 %, supera ambos | Umbral a unificar |
| N4 | Resonancia obligatoria en el canal 37 de isótopos | Sin estadístico | Sin anomalía en Z = 37 ni N = 37 | Pendiente de cuantificar |
| N5 | 0,026 × 8 = 0,208 → Pb-208 | Discrepancia > 10⁻³ | 0,0263 × 8 = 0,2104 | Refutado |
| N6 | Sustitución del contenedor 56 por 57 | 57 no es múltiplo de 7 (57 ≡ 1 mod 7) | **Corrección:** la justificación previa "57 no divide a 10ᵏ−1" era falsa (57 \| 10¹⁸−1) | Reformulado |
| N7 | Complemento de bits en el choque frontal | T0 exacta | +245 % de partículas | Refutado |
| N8 | "Sumidero" en Celda 0 | T0 exacta | −96,8 % | Refutado |
| N9 | Razón det/est = 2/3 (razón gnomónica 3/2) | 0,667 vs medida | 0,707 ± 0,006 (6,6σ) | Refutado |
| N10 | `luct_step` v1.1 conserva masa | Suma estable | +27 por ciclo | Falso; reclasificado a "registro de fase" |
| N11 | v(r) de NGC 6503 por ×1,5·998/1001 válida en otros radios | Comparar con curva plana (~115 km/s) | A r = 19,5 kpc la cadena da ≈ 66 km/s (−42 %) | La cadena solo coincide en un radio |

**Retiradas explícitas:** g = 10·53/54 como "teorema" (dependiente de unidades y del valor de referencia); "post-cuántico" en criptografía; "0,00 % de error" en Navier–Stokes (era un punto calibrado); "6,05×" frente a Moore (la línea base era ingenua); el "operador espejo" 3/7 ↔ 7/3 (identidad trivial, sin contenido).

## 7. Hipótesis astrofísica: protocolo de preregistro (sin resultados)

El único caso numérico astrofísico del proyecto (NGC 6503) **no es evidencia**:
1. la masa visible usada (8,9 × 10⁹ M☉) no tiene fuente, y v ∝ √M (con 6 × 10⁹ M☉ la cadena da 93,5 km/s);
2. la cadena solo coincide en r = 6,6 kpc, mientras que la curva observada es plana (~115–117 km/s) hasta ≈ 19–20 kpc;
3. con las 18 razones que ya usa el corpus, combinadas de 1 a 3 factores sobre tres bases (18 522 combinaciones), **un 26 % de objetivos aleatorios** entre 80 y 150 km/s tiene al menos un acierto a ≤ 0,011 %;
4. la distancia adoptada en la literatura varía (5,2–6 Mpc), ≈ 7 % en v_kep.

**Antes de ejecutar cualquier contraste, se depositarán (versión congelada, con fecha y hash) los siguientes elementos:** (a) la fórmula v(r) completa a partir de las columnas V_gas, V_disk, V_bul de SPARC; (b) el cociente masa-luminosidad Υ* y las distancias/inclinaciones tal como las da SPARC; (c) la regla de redondeo y la regla radial de escalones; (d) el estadístico por galaxia (χ² reducido con suelo de error sistemático) y el criterio global; (e) las líneas base (MOND con a₀ fijo; halo NFW ajustado); (f) las constantes congeladas. Los resultados, sean cuales sean, se publicarán en una versión posterior.

## 8. Limitaciones y amenazas a la validez

- Un solo valor de ν por densidad y tamaño de dominio; no se verificó independencia del número de onda.
- Las variantes de la ablación tienen una sola semilla; la determinista necesita más semillas y geometrías.
- El criterio primario de T4 depende de una altura efectiva inferida (±5 %).
- La referencia teórica de ν es una aproximación (Boltzmann); la extensión al caso complejo es heurística.
- La novedad de C1–C2 no se ha contrastado con una revisión bibliográfica sistemática.
- Todas las mediciones se hicieron en un único procesador (Xeon 2,1 GHz, gcc 13.3). No hay datos de hardware antiguo ni de otras arquitecturas.
- El kernel de 9 bytes no está acoplado al gas reticular: la suite T0–T4 usa nodos de 6 bits, no `luct_step`.

## 9. Reproducibilidad

Paquete adjunto: `luct_kernel_v12.c`, `test_canal_gas_reticular.c`, `test_canal_luct_variantes.c`, `test_T3_viscosidad.c`, `test_T4_presion.c`, `reproducir.sh` y `SHA256SUMS.txt`. Requisitos: `gcc` con C99 y libm; ≈ 5–6 min en un núcleo a 2,1 GHz. Compilación: `-std=c99 -Wall -Wextra -O3 -D_POSIX_C_SOURCE=199309L`. Cada programa imprime sus controles; las cifras de las tablas de este informe se obtienen con las semillas y parámetros indicados en cada arnés. Las diferencias de tiempo entre máquinas son esperables; las magnitudes físicas y los ratios no deberían diferir.

## 10. Uso de herramientas de IA

_[Declaración a adaptar por el autor]_ Se utilizó un asistente de IA (Claude, Anthropic) para auditar demostraciones, escribir y ejecutar los arneses de prueba y redactar partes del texto. El autor es responsable del contenido, revisó los resultados y puede reproducirlos con el paquete adjunto.

## 11. Referencias _(verificar datos bibliográficos antes de publicar)_

- Hardy, J., de Pazzis, O., Pomeau, Y. (1973). Molecular dynamics of a classical lattice gas. *Physical Review A*.
- Frisch, U., Hasslacher, B., Pomeau, Y. (1986). Lattice-gas automata for the Navier–Stokes equation. *Physical Review Letters*.
- Wolf-Gladrow, D. A. (2000). *Lattice-Gas Cellular Automata and Lattice Boltzmann Models*. Springer.
- Avron, J. E. (1998). Odd viscosity. *Journal of Statistical Physics*.
- Lelli, F., McGaugh, S. S., Schombert, J. M. (2016). SPARC: Mass models for 175 disk galaxies. *The Astronomical Journal*.
- Begeman, K. G. (1987). *HI rotation curves of spiral galaxies* (tesis doctoral, Groningen).
- Greisen, E. W., Spekkens, K., van Moorsel, G. A. (2009). Aperture synthesis observations of the nearby spiral NGC 6503. *The Astronomical Journal*.
- Milgrom, M. (1983). A modification of the Newtonian dynamics. *The Astrophysical Journal*.
