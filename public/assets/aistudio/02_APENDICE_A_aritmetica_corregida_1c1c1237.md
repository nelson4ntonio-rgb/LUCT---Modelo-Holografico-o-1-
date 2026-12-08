# Apéndice A — Aritmética del núcleo LUCT: enunciados y demostraciones corregidos

**Complemento del informe técnico LUCT-núcleo v0.1.** Sustituye al Bloque A v1.1 y al Anexo Matemático. Todo enunciado está acompañado de su demostración o de la indicación de comprobación exhaustiva. Se señalan las correcciones respecto a las versiones previas. Nivel 1 (demostrado).

**Notación.** ℕ₀ = {0,1,2,…}; ρ(n) es la raíz digital (ρ(n) ≡ n mod 9, 1 ≤ ρ(n) ≤ 9 para n ≥ 1).

---

## A.1 Criba módulo 6

**Teorema 1.1.** Todo primo p > 3 cumple p ≡ 1 o 5 (mod 6).
*Demostración.* Si p mod 6 ∈ {0, 2, 4}, p es par; si p mod 6 = 3, 3 | p. Como p > 3, ninguna de esas clases contiene primos. ∎
*Observación.* La condición es necesaria, no suficiente (25 ≡ 1 mod 6 es compuesto).

**Corolario 1.2.** Si p > 3 es primo, ρ(p) ∉ {3, 6, 9}.
*Demostración.* ρ(n) ≡ n (mod 9), luego 3 | ρ(n) ⇔ 3 | n, y 3 ∤ p. ∎

**Corolario 1.3.** Si (p, p+2) son primos gemelos con p > 3, entonces p ≡ 5 (mod 6), de modo que 6 | p+1.
*Demostración.* Si p ≡ 1 (mod 6), p+2 ≡ 3 (mod 6) y 3 | p+2 con p+2 > 3, compuesto. Por el Teorema 1.1, p ≡ 5. ∎

## A.2 El ciclo decimal de 1/7 y la duplicación

**Teorema 2.1.** El orden multiplicativo de 10 módulo 7 es 6, y 1/7 = 0,‾142857.
*Demostración.* 10ᵏ mod 7 para k = 1,…,6 vale 3, 2, 6, 4, 5, 1. Los divisores propios de 6 (1, 2, 3) no dan 1. Como 7 ∤ 10, la expansión es puramente periódica de periodo 6; 10⁶ − 1 = 999999 = 7·142857. ∎

**Teorema 2.2.** Para k = 1,…,6, k/7 = 0,‾R_k con R_k = k·142857, un entero de seis dígitos que es una rotación cíclica de 142857.
*Demostración.* k/7 = k·142857/999999 y 142857 ≤ R_k ≤ 857142 < 10⁶; como mcd(k,7) = 1, el denominador reducido es 7 y el periodo mínimo es 6. ∎

**Corolario 2.3.** R_k + R_{7−k} = 999999.
*Demostración.* k/7 + (7−k)/7 = 1 equivale a (R_k + R_{7−k})/999999 = 1. ∎
*Corrección de nombre:* esto **no** es el teorema de Midy (que trata de partir el repetend en mitades, 142 + 857 = 999); es la identidad trivial k/7 + (7−k)/7 = 1.

**Teorema 2.4.** Sea D(x) = 2x mod 999999. Entonces D(R_k) = R_{2k mod 7}, y los seis repetends se reparten en dos órbitas de longitud 3: O_A = {R₁, R₂, R₄} y O_B = {R₃, R₆, R₅}.
*Demostración.* Escribamos 2k = 7q + r con r ∈ {1,…,6}. Como 7·142857 = 999999, 2R_k = 2k·142857 = q·999999 + r·142857 ≡ R_r (mod 999999), y R_r < 999999. El orden de 2 en ℤ₇* es 3 (2, 4, 1), así que ⟨2⟩ = {1, 2, 4} y su clase lateral es 3·{1,2,4} = {3, 6, 5}. ∎
*Nota:* en la reinyección del acarreo la razón es 10⁶ ≡ 1 (mod 999999), no mod 7.

**Proposición A.5.** Sea R'_k = k·76923 para k = 1,…,12 (76923 = 999999/13). La duplicación módulo 999999 actúa como k ↦ 2k mod 13 y forma una **única órbita de longitud 12**.
*Demostración.* Como 13·76923 = 999999, el mismo argumento que en 2.4 da D(R'_k) = R'_{2k mod 13}. El orden de 2 en ℤ₁₃* es 12: 2⁶ = 64 ≡ −1 y 2⁴ ≡ 3, y ningún divisor propio de 12 da 1. ∎
*Nota estructural:* −1 ∉ ⟨2⟩ en ℤ₇* (el complemento cambia de órbita), pero −1 = 2⁶ ∈ ⟨2⟩ en ℤ₁₃* (el complemento está en la misma órbita).

## A.3 Sumas gnomónicas

Sea k ≥ 2 entero. Definimos, por eje, los conjuntos disjuntos

I₀ = { n/k : 1 ≤ n ≤ k−1 }, I₁ = { (k+m)/k : 1 ≤ m ≤ k−1 }.

**Teorema 3.1.** Σ_{I₀} x = S₀ = (k−1)/2 y Σ_{I₁} x = S₁ = 3(k−1)/2 = 3S₀.
*Demostración.* Σ n/k = (k−1)k/(2k) = (k−1)/2. Σ (k+m)/k = (k−1) + (k−1)/2. ∎

**Teorema 3.4 (corregido).** Sea Ω = (I₀ ∪ I₁)ᵈ y Ω₀ = I₀ᵈ. Definimos la suma de un conjunto A de puntos como Σ_{x ∈ A} x₁x₂⋯x_d. Entonces
Σ(Ω) = (S₀+S₁)ᵈ = (4S₀)ᵈ, Σ(Ω₀) = S₀ᵈ, y para la envolvente Ω_env = Ω \ Ω₀ (unión de 2ᵈ − 1 bloques disjuntos)
**Σ(Ω_env) = (4ᵈ − 1)·S₀ᵈ**, es decir, Σ(Ω₀) : Σ(Ω_env) = 1 : (4ᵈ − 1) para todo k ≥ 2.
*Demostración.* Para un producto cartesiano de conjuntos finitos, la suma del producto de coordenadas factoriza: Σ_{A₁×⋯×A_d} ∏xᵢ = ∏ Σ_{Aᵢ}. Como I₀ y I₁ son disjuntos, la suma sobre cada eje es S₀+S₁ = 4S₀. Restar el núcleo da la envolvente. ∎
*Corrección respecto a v1.1:* el enunciado anterior decía "(0,2)ᵈ", región que contiene puntos con alguna coordenada igual a 1, ausentes de la suma. Con d = 1 la suma real sobre (0,2) es 2k−1, no 2(k−1). La región correcta es ((0,1) ∪ (1,2))ᵈ en la retícula (k⁻¹ℤ)ᵈ. Además, en el desglose para d = 3 las contribuciones son 9·S₀³ (caras), 27·S₀³ (aristas) y 27·S₀³ (vértice), de suma 63·S₀³.
*Nota:* para k = 5, S₀ = 2 y Σ(Ω_env) = 63·8 = 504. El valor 504 es consecuencia de elegir k = 5; no es universal.

**Proposición 4.1.** 504 = 7·8·9 = mcm(56, 63, 72), con mcd(56,63) = 7, mcd(56,72) = 8, mcd(63,72) = 9.
*Demostración.* 56 = 2³·7, 63 = 3²·7, 72 = 2³·3²; el mcm toma 2³·3²·7. ∎

## A.4 Lema de la terminación decimal

**Lema A.1 (corregido).** Sean n ≥ 1 entero con 10 ∤ n, k ≥ 0, x = n/10ᵏ e y = x/8, con y ∉ ℤ. Entonces el último dígito decimal significativo de y es 5 **si y solo si 8 ∤ n**.
*Demostración.* y = 125n/10ᵏ⁺³. Sea N = 125n. Como 10 ∤ n, al menos uno de v₂(n), v₅(n) es 0; escribimos a = v₂(n) y n = 2ᵃ·5ᵇ·m con mcd(m,10) = 1.
- Si a = 0: N = 5^{3+b}·m es impar y múltiplo de 5, sin ceros finales; su último dígito es 5.
- Si a ∈ {1, 2} (y b = 0): N = 10ᵃ·5^{3−a}·m; el factor significativo M = 5^{3−a}·m es impar y múltiplo de 5 (3−a ≥ 1); su último dígito es 5.
- Si a ≥ 3 (y b = 0): N = 10³·2^{a−3}·m, y M = 2^{a−3}·m no es múltiplo de 5; su último dígito es par (a > 3) o pertenece a {1,3,7,9} (a = 3): nunca 5. ∎
*Comprobación exhaustiva:* 21 000 casos (n < 6000, k = 0,…,3), coincidencia 21 000/21 000.
*Observaciones:* (i) El enunciado de la versión anterior (con hipótesis mcd(p,10) = 1 en x = p/(2ᵃ5ᵇ)) es correcto en su dominio, pero ese dominio excluye x = 0,8; 2,5; 46; 2…, que sí cumplen la regla, y la frase "todos los enteros no divisibles por 8" no se sigue de él. (ii) El resultado **no es específico de la base 8**: para toda potencia 2ʲ vale el análogo con 2ʲ ∤ n. Con valores medidos aleatorios, "terminar en 5" se cumple en el 87,5 % de los casos, por lo que no sirve como prueba discriminante.

## A.5 Densidad del semigrupo

**Teorema 5.1 (corregido).** Sean α = ln(3/2) > 0 y β = ln(10/7) > 0. Entonces Λ = { aα − bβ : a, b ∈ ℕ₀ } es denso en ℝ; por tanto G⁺ = { (3/2)ᵃ (7/10)ᵇ : a, b ∈ ℕ₀ } es denso en ℝ⁺.
*Demostración.*
1. *Irracionalidad.* Si α/β = p/q con p, q ∈ ℕ, entonces (3/2)^q = (10/7)^p, es decir 3^q·7^p = 2^{p+q}·5^p, imposible por factorización única (conjuntos de primos disjuntos). Luego θ = α/β ∉ ℚ.
2. *Densidad de la órbita.* Como θ es irracional, {aθ mod 1 : a ∈ ℕ₀} es denso en ℝ/ℤ y cada arco abierto se visita infinitas veces (rotación irracional).
3. *Paso a ℕ₀.* Dados y ∈ ℝ y ε > 0, sea u = y/β. Por el paso 2 existen infinitos a ∈ ℕ₀ con dist(aθ − u, ℤ) < ε/β. Para uno de ellos con aθ − u > 0 (posible porque aθ → ∞) sea b el entero más cercano a aθ − u; entonces b ≥ 0 y |aθ − b − u| < ε/β. Multiplicando por β: |aα − bβ − y| < ε. Se aplica exp. ∎
*Corrección respecto al borrador previo:* el uso del suelo ⌊(aα − y)/β⌋ solo asegura una aproximación por un lado; se necesita el entero más cercano y distancia circular.
*Advertencia.* El resultado implica que cualquier número positivo F se aproxima por productos (3/2)ᵃ(7/10)ᵇ con exponentes suficientemente grandes. Un acierto con estas constantes solo es informativo si la cota de a y b se fija antes del dato.

## A.6 El reloj interno del kernel

**Proposición P-R.** Con id_clase = 0 (sin colisiones), el subsistema (t, m) de `luct_step` tiene periodo exacto 7·256 = 1792 ticks.
*Demostración.* La fase t recorre 0→1→…→6→0 con periodo 7. Los incrementos de m por tick son tape[t] = (0, 1, 4, 2, 8, 5, 7) con suma 27 por ciclo. Se vuelve al estado inicial cuando t retorna (n múltiplo de 7) y 27·(n/7) ≡ 0 (mod 256). Como mcd(27, 256) = 1, n/7 debe ser múltiplo de 256. Comprobado por simulación: 1792. ∎
*Consecuencia:* `m_div8` es un registro de fase que rota en ℤ/256; no se conserva y no es una masa.

## A.7 Etiquetado de las direcciones hexagonales por ℤ₇*

**Proposición 7.1.** Sea ε(k) = 3ᵏ mod 7 (k = 0,…,5), una biyección de las seis direcciones de la retícula hexagonal (a 60°·k) sobre ℤ₇* = {1,…,6}. Entonces: rotar 60° es multiplicar por 3; invertir una dirección es a ↦ −a = 7−a; las direcciones {0,2,4} corresponden a {1,2,4} y {1,3,5} a {3,6,5}.
*Demostración.* 3 es raíz primitiva mod 7 (3,2,6,4,5,1); 3³ = 27 ≡ 6 ≡ −1; ε(0)=1, ε(2)=2, ε(4)=4; ε(1)=3, ε(3)=6, ε(5)=5. ∎

**Proposición 7.2.** La regla de colisión: (i) {a, 7−a} ↦ {3a, 7−3a} (o {5a, 7−5a}); (ii) {1,2,4} ↔ {3,5,6}; (iii) identidad en los demás estados, define una función sobre subconjuntos de ℤ₇* que **conserva el número de partículas y el momento**, y su tabla de 64 entradas coincide con la regla FHP-I (rotación de pares frontales por ±60° y permutación de los dos tripletes simétricos).
*Demostración.* Las configuraciones sustituidas tienen momento cero (c(−a) = −c(a); tres vectores a 120° suman 0) y la sustitución conserva el tamaño del conjunto. La coincidencia con FHP-I se verifica por comprobación exhaustiva de las 64 entradas en las dos quiralidades. ∎
*Nota:* cualquier grupo cíclico de orden 6 (por ejemplo ℤ₉*) permite una formulación equivalente; el 7 no es esencial.

## A.8 Enunciados retirados o reclasificados

| Enunciado previo | Estado |
|---|---|
| "Teorema A.8": g = 10·53/54 m/s² | Retirado: depende de las unidades, no incluye M ni R, y el valor de referencia cambia el error (0,083 % frente a 9,80665) |
| Teorema C.1 (S = (A+B)^G/[E]) y "recuperación de Joule" | Definición, no teorema; con G libre es una reescritura |
| Teorema C.2 (10ᵏ − 1 = (5ᵏ − 1)2ᵏ + (2ᵏ − 1)) | Identidad trivial (ab − 1 = (a − 1)b + (b − 1)); no prueba isomorfismo alguno |
| Lema B.2 (x·1001 ≡ 0 mod 7) | Cierto para cualquier múltiplo de 7; no singulariza el 1001 |
| Operador espejo 3/7 ↔ 7/3 | Identidad trivial |
| Peaje 3/1001 como "corrección física" | Postulado sin derivación; depende de 10³+1 y del 60 sexagesimal |
