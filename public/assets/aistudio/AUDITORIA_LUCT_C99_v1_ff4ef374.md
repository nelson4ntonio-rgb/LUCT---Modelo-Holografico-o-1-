# Auditoría independiente — `luct-c99` v1.0.0

Entorno: gcc 13.3, Ubuntu 24.04, `-std=c99 -O3 -Wall -Wextra -Werror -pedantic`. Todo lo de abajo se ejecutó aquí, salvo lo marcado "no verificable".

## 1. Veredicto
Es un salto de calidad claro respecto al repo anterior: un solo fuente, `-pedantic`, sanitizadores limpios, paridad `-O3`/`-O0`, manifiesto SHA-256 y la conservación por construcción (`swap_carga`). **La parte sólida es la conservación de masa entera; la parte débil es que varias pruebas no pueden fallar y varias afirmaciones de tamaño/sincronía no describen lo que el motor ejecuta.**

## 2. Reproducido (el informe acierta)
| Afirmación | Resultado |
|---|---|
| `reproducir.sh` termina con exit 0, 5/5 PASS, SHA-256 OK | ✔ |
| `luct_step_branchless` sin saltos condicionales | ✔ (símbolo presente, 33 instrucciones, 0 `jcc`, 1 `cmov`) |
| `out=124, disp=4, A=4155, B=41`; 4155+41=4196; 480−124=356 | ✔ |
| Δ = 0 | ✔ **Más fuerte de lo que el informe prueba:** fuzz con 747 000 ticks de red (hasta 64 nodos, autolazos, enlaces duplicados, umbrales arbitrarios) bajo ASan+UBSan: 0 violaciones, 0 errores |
| Colisión FHP: conserva masa | ✔ y además es una **biyección** y conserva **momento** (64/64), cosa que `luct_audit.c` no comprobaba |
| `luct_verificar_zero_carry` | ✔ coincide con la identidad decimal `bin(a)₁₀·bin(b)₁₀ = bin(ab)₁₀` en 2 096 128 pares (a,b < 2048): cierra empíricamente el "si y solo si" del Teorema 5.1 en ese rango |

## 3. Hallazgos
| # | Hallazgo | Gravedad |
|---|---|---|
| H1 | **El contador de saltos de `reproducir.sh` es vacuo.** Con `mawk`, `\b` no marca fin de palabra: informa 0 incluso sobre una función con un `jne` real (probado). Además solo mira `-O3`, donde el compilador convierte un `if` en `cmov`. El "0 saltos" es cierto, pero el chequeo no lo comprueba. | Alta |
| H2 | **Bug de API:** `luct_red_inyectar` suma `q` a `masa_total_inyectada` aunque `luct_contenedor_inyectar_c5` descarte la inyección (fila ≥ 12). Rompe Δ = 0 por contabilidad, no por física. | Media |
| H3 | **La "sincronía 60/63" (bloque [4]) no mide el motor.** `t % 20` y `t % 21` se calculan sobre la variable del bucle: es aritmética (420 = 20·21). El ciclo límite real del contenedor tiene **período 2** (10 en un caso) tras un transitorio de ~50–80 ticks. | Alta |
| H4 | **Los 4200 pasos no aportan información** más allá de ~80: `out` ya vale 124 en el tick 100 y solo hay un ciclo de período 2. | Media |
| H5 | **Los controles negativos CN1 y CN3 son aritmética con enteros sueltos**, sin tocar el motor; CN4 comprueba que una escritura manual es distinta de cero. No son controles negativos reales. | Media |
| H6 | **"9 B / 64 B / 108 B" no describe el motor que corre.** `LuctContenedor` ocupa **992 B** (matriz `uint64_t[12][9]` = 864 B + metadatos) y `LuctRed` 2 080 B. `Celula9B`, `BloqueL1_64B` y `Contenedor108B` solo se declaran y se comprueba su `sizeof`; `luct_contenedor_step` no los usa y `luct_step_branchless` solo se llama una vez, desde el test. "Red4Q = 432 B" es una etiqueta nominal (4 × 992 B en RAM). | Alta |
| H7 | **`out/inyectada = 31/120` no tiene valor propio:** varía de 0 a 0,60 según calendario de inyección y umbrales (6×80 → 0,246; 24×20 → 0,333; 12×80 → 0,603; 3×40 → 0). | Media |
| H8 | La suite original mata 5 de 11 mutantes. Sobreviven: techo F6 54→55, colisión que conserva masa pero rompe momento, válvula C5 al doble, y las reintroducciones de los bugs 3 del borrador (disparo leyendo solo F6.C5) y de orden de drenaje. | Media |
| H9 | Licencia: el repo anterior era MIT (`nelson4ntonio-rgb`); este paquete es Apache-2.0 en LICENSE, cabeceras y `.zenodo.json`. Confirma que es intencional. | Baja |
| — | No verificable: el borrador `luct_automata_master.c` (411 líneas) y las máscaras `0x6A030`; no se subieron. | — |

## 4. Qué entrego (`luct_c99_auditoria_ext.zip`)
- `parche_red_inyectar.patch` (H2, 3 líneas) y el fuente parcheado.
- `luct_audit_ext.c`: E1 FHP (biyección+masa+momento), E2a/E2b fuzz de conservación, E3 período del ciclo, E4 zero-carry vs identidad decimal, E5 regresión dorada. **Falla contra el motor original (E2b, H2) y pasa 6/6 con el parche**, y los 5 bloques originales siguen pasando.
- `reproducir_v2.sh`: contador de saltos corregido en `-O3` y `-O0`, con **autoprueba del contador** (debe detectar un salto en una función de control) y comprobación de que el símbolo existe.
- `mutacion.py`: 11 mutantes. Con la suite extendida detecta **8/11**; el `if` explícito (M9) lo caza `reproducir_v2.sh` en `-O0`. Siguen sobreviviendo dos cambios de dinámica (disparo leyendo solo F6.C5; orden de drenaje): requieren un escenario que mantenga carga en las alas laterales.
- La regresión dorada (E5) fija el comportamiento **actual**, no una verdad física; si cambias umbrales a propósito, hay que actualizarla.

## 5. Recomendaciones de redacción para el informe
1. Sustituir "[4] Sincronía" por la medición del período, o retirarlo.
2. Cambiar "108 B" por "layout nominal de 108 B; estado en RAM 992 B" salvo que se implemente la matriz en `uint8_t`.
3. Presentar `31/120` como resultado de la configuración por defecto, no como constante.
4. Añadir al informe el fuzz y el resultado de mutación como evidencia de Δ = 0.
