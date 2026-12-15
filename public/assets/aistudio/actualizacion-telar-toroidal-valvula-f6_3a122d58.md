# Actualización de Arquitectura: Telar Toroidal `12 × 9`, Pedaleo `F5 ↔ F7` y Válvula Adaptativa `F6`

## 1. Propósito de la actualización

Esta especificación actualiza la mecánica de tránsito dentro del contenedor canónico de **`108 bytes` (`12 filas × 9 columnas`)** para incorporar el **telar toroidal con pedaleo real en `Z-` (`F5 ↔ F7`)**, el **canal de escape adaptativo en `F6`**, la **salida única de acople en `(F6, C5)`** y el **`IF` de orden automático por presión (`F4 + F5 > UMBRAL_REPOSO`)**.

El cambio resuelve dos límites del esquema anterior:
1. **Evita bloqueos en el eje `Z-`:** en lugar de mantener `F7` como guarda estática en `0x00` y forzar todo el tránsito por `F6`, `F5` y `F7` operan como un conmutador directo de intercambio (**pedaleo**), mientras `F6` permanece limpia en `0` durante el régimen normal.
2. **Gestiona la sobrepresión sin detener el flujo ni perder masa (`Δ = 0`):** cuando un hemisferio empuja más carga que el otro, `F6` absorbe únicamente el excedente por encima del umbral del polo (`36`), retiene la carga mientras el sistema sigue bajo presión (**Modo A**) y la devuelve elásticamente a `F5` apenas cae el empuje superior (**Modo B**).

---

## 2. Mapa geométrico del Telar Toroidal `12 × 9`

```text
          C1   C2  C3  C4   C5   C6  C7  C8   C9
         [║]                                 [║]  ← Límites casi sólidos (C1, C9)
  Z+ ──►  F1  ◄══════════ Bucle desde F12 ═══════════╗
          F2  (esq) ────►  ──►       ◄──  ◄──── (esq)║  ← Inicio plano X,Y superior (Q1 | Q2)
          F3   │            │         │           │  ║
          F4   ▼            ▼         ▼           ▼  ║  ← Empuje hacia F5 (mide presión F4 + F5)
  Z- ──►  F5  ◄═══════ PEDALEO (F5 ↔ F7) ════════╗   ║  ← Conmutación directa en polo Z-
  TUBO ─► F6   │    C2 ───► (C5) ◄─── C8          │   ║  ← Válvula de escape y salida única (F6, C5)
  Z- ──►  F7  ◄═══════ PEDALEO (F5 ↔ F7) ════════╝   ║  ← Conmutación directa en polo Z-
          F8   │            │         │           │  ║  ← Inicio plano X,Y inferior (Q3 | Q4)
          F9   ▼            ▼         ▼           ▼  ║
          F10  │            │         │           │  ║
          F11 (esq) ────►  ──►       ◄──  ◄──── (esq)║  ← Fin plano X,Y inferior
  Z+ ──►  F12 ═══════════════════════════════════════╝  ← Cierre toroidal por polo Z+ hacia F1
```

### Roles por zona
* **Paredes laterales (`C1` y `C9`):** Actúan como límites casi sólidos que confinan el flujo activo dentro de las **`7` columnas interiores (`C2..C8`)**.
* **Bucle vertical rotatorio (`F1 → F12 → F1`):** El flujo desciende fila por fila (`F1 → F2 → F3 → F4 → F5`), salta por el pedaleo `F5 ↔ F7` en `Z-`, continúa `F7 → F8 → F9 → F10 → F11 → F12` y retorna desde `F12` hacia `F1` por el polo `Z+`.
* **Ola horizontal convergente (`C2 → C5 ← C8`):** Dentro del plano `X,Y`, las alas izquierda (`C2..C4`, `3` bits) y derecha (`C6..C8`, `3` bits) convergen hacia el eje central **`C5`**, produciendo la secuencia binaria de ocupación:
  * Bordes (`C2, C8`): `1000001₂` = **`65`**
  * Avance (`C3, C7`): `1100011₂` = **`99`**
  * Alas llenas sin centro (`C4, C6`): `1110111₂` = **`119`** (`6` bits = **`63`**, Toro `R₆`)
  * Tubo saturado con centro (`C5`): `1111111₂` = **`127`** (dispara la captura en `(F6, C5)`)
* **Cuadrantes programables (`42` bits frontales):**
  * **Superiores (`Q1, Q2`):** `F2..F4 × C2..C4` y `F2..F4 × C6..C8` (`3 × 3 = 9` bits cada uno).
  * **Inferiores (`Q3, Q4`):** `F8..F11 × C2..C4` y `F8..F11 × C6..C8` (`4 × 3 = 12` bits cada uno).
* **Salida / Acople único `(F6, C5)`:** Punto de captura de máscara binaria y transferencia inter-hemisférica o entre contenedores acoplados.

---

## 3. Reglas de operación y `IF` de orden automático en `F6`

### Parámetros canónicos del contenedor
* `UMBRAL_POLO = 36` (`6²`, capacidad máxima antes de desbordar hacia `F6`)
* `TECHO_F6 = 54` (umbral de disparo de la válvula `F6 → OUT (F6, C5)`)
* `NUCLEO_F6 = 27` (remanente base tras disparo en `(F6, C5)`)
* `UMBRAL_REPOSO = 60` (referencia del ciclo `60/63` para distinguir presión activa vs. calma)
* `PASO_RETORNO = 6` (tasa máxima de devolución por tick en Modo B)

### Secuencia exacta por tick (`Δ = 0` en todo instante)
1. **Avance rotatorio del bucle (`F1..F5, F7..F12`):** Cada fila del bucle envía `⌊x / 2⌋` a la fila siguiente (`F12` envía a `F1` por `Z+`).
2. **Pedaleo real (`F5 ↔ F7`):** `F5` y `F7` intercambian sus cargas directamente en `Z-` sin cruzar `F6`.
3. **Absorción conservativa de sobrepresión (`SWAP` hacia `F6`):**
   * Si `F5 > 36` o `F7 > 36`, el excedente (`carga - 36`) se resta del polo saturado y se suma a `F6`.
   * Si ambos polos están en `≤ 36`, el excedente es `0` y `F6` no recibe carga.
4. **Disparo por salida única `(F6, C5)`:**
   * Si `F6 >= 54`, libera `disparo = F6 - 27` hacia `OUT (F6, C5)` (`F6` queda en `27`).
5. **`IF` de orden automático por estado físico (`F4 + F5 > UMBRAL_REPOSO`):**
   * **Si `F4 + F5 > 60` → Modo A (Condensador / Retiene):** `F4` sigue empujando desde arriba; `F6` **retiene** su carga para no devolverla contra un polo saturado, acumulando hasta disparar en `54`.
   * **Si `F4 + F5 <= 60` → Modo B (Retorno Elástico):** el empuje superior cayó por debajo del umbral de reposo; `F6` **devuelve** hacia `F5` respetando el espacio libre del polo (`36 - F5`), hasta vaciarse en `0` si la calma se mantiene.

### Implementación *branchless* (C99 / TypeScript)

```c
/* Selector automático de 1 bit sin saltos condicionales en ruta caliente */
uint32_t presion_sup = (uint32_t)F4 + (uint32_t)F5;
uint32_t habilitar_retorno = (presion_sup <= UMBRAL_REPOSO); /* 0 = Modo A, 1 = Modo B */

uint32_t espacio_f5 = (F5 < UMBRAL_POLO) ? (UMBRAL_POLO - F5) : 0u;
uint32_t cand = (F6 < espacio_f5) ? F6 : espacio_f5;
uint32_t paso = (cand < PASO_RETORNO) ? cand : PASO_RETORNO;
uint32_t transferencia = habilitar_retorno * paso;

F6 -= transferencia;
F5 += transferencia; /* Conservación estricta: Δ = 0 */
```

---

## 4. Traza numérica verificada (Ticks `0` a `20`)

**Condiciones iniciales:** `F1 = 63, F2 = 63, F3 = 63, F4 = 48, F5 = 24`, `F6 = 0`, `F7..F12 = 24`, `OUT (F6, C5) = 0` (**Masa total constante = `405`**).

| Tick | `F4` | `F5` | `F7` | `F8` | `F4 + F5` | Régimen (`IF`) | `F6` (tras tick) | `OUT (F6, C5)` | `Δ` total |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- | :---: | :---: | :---: |
| **`0`** | `48` | `24` | `24` | `24` | `72` | Inicio | **`0`** | `0` | **`0`** |
| **`1`** | `55` | `24` | `36` | `24` | `79` | `A` (Retiene) | **`0`** | `0` | **`0`** |
| **`2`** | `59` | `30` | `36` | `30` | `89` | `A` (Retiene) | `3` | `0` | **`0`** |
| **`3`** | `61` | `33` | `36` | `33` | `94` | `A` (Retiene) | `11` | `0` | **`0`** |
| **`4`** | `60` | `34` | `36` | `35` | `94` | `A` (Retiene) | `22` | `0` | **`0`** |
| **`5`** | `56` | `35` | `36` | `36` | `91` | `A` (Retiene) | `33` | `0` | **`0`** |
| **`6`** | `50` | `35` | `36` | `36` | `85` | `A` (Retiene) | `43` | `0` | **`0`** |
| **`7`** | `43` | `35` | `36` | `36` | `78` | `A` (Retiene) | `50` | `0` | **`0`** |
| **`8`** | `38` | `35` | `36` | `36` | `73` | `A` (Retiene) | `53` | `0` | **`0`** |
| **`9`** | `34` | `35` | `36` | `36` | `69` | `A` (Retiene — **Dispara**) | **`27`** | **`27`** | **`0`** |
| **`10`** | `31` | `35` | `35` | `36` | `66` | `A` (Retiene) | `27` | `27` | **`0`** |
| **`11`** | `29` | `35` | `33` | `35` | `64` | `A` (Retiene) | `27` | `27` | **`0`** |
| **`12`** | `28` | `34` | `32` | `34` | `62` | `A` (Retiene) | `27` | `27` | **`0`** |
| **`13`** | `27` | `36` | `31` | `33` | `63` | **`B` (Retorna `-3`)** | **`24`** | `27` | **`0`** |
| **`14`** | `27` | `34` | `31` | `32` | `61` | `A` (Retiene) | `24` | `27` | **`0`** |
| **`15`** | `27` | `36` | `30` | `31` | `63` | **`B` (Retorna `-3`)** | **`21`** | `27` | **`0`** |
| **`16`** | `28` | `33` | `31` | `31` | `61` | `A` (Retiene) | `21` | `27` | **`0`** |
| **`17`** | `29` | `32` | `31` | `31` | `61` | `A` (Retiene) | `21` | `27` | **`0`** |
| **`18`** | `30` | `32` | `30` | `31` | `62` | `A` (Retiene) | `21` | `27` | **`0`** |
| **`19`** | `31` | `31` | `31` | `31` | `62` | `A` (Retiene) | `21` | `27` | **`0`** |
| **`20`** | `33` | `31` | `31` | `31` | `64` | `A` (Retiene) | `21` | `27` | **`0`** |

### Lectura de verificación sobre la traza
1. **Tick `1` (régimen limpio):** Con `F5` y `F7` en `≤ 36`, `F6` permanece en **`0` exacto**.
2. **Ticks `2–8` (absorción bajo presión):** `F4 + F5 > 60` mantiene activo el **Modo A**; `F6` absorbe la sobrepresión (`3 → 53`) sin bloquear el paso hacia `F8` (`24 → 36`).
3. **Tick `9` (disparo en `(F6, C5)`):** Al superar `TECHO_F6 = 54`, `F6` libera **`27`** unidades por `(F6, C5)` y cae a su núcleo `27`.
4. **Ticks `13` y `15` (transición automática a Modo B):** Al caer la presión de entrada (`F4 + F5 <= 60` antes de sumar el retorno), el selector activa el **Modo B** y devuelve `3` unidades por tick hacia `F5` (`27 → 24 → 21`) sin generar exceso ni pérdida (`Δ = 0`).

---

## 5. Pruebas de validación requeridas al integrar en el motor

Al incorporar esta actualización en los modelos (C99 y TypeScript) y en el visualizador de flujo:
1. **`T_TELAR_CONSERVACION`:** `sum(F1..F12) + OUT(F6, C5) == M_inicial` (`Δ = 0`) en el 100 % de los ticks.
2. **`T_TELAR_F6_LIMPIA`:** Para cargas uniformes `<= 36`, `F6 == 0` en todos los ticks.
3. **`T_TELAR_DISPARO_C5`:** En saturación (`F5` o `F7 > 36` sostenido), `F6` alcanza `54` y libera por `(F6, C5)` sin bloqueo de `F8`.
4. **`T_TELAR_RETORNO_B`:** Al caer `F4 + F5 <= UMBRAL_REPOSO`, `F6` drena de regreso a `F5` respetando el techo `36`.
5. **`T_TELAR_PARIDAD`:** Ejecución determinista idéntica (`memcmp == 0`) entre C99 (`-O0` y `-O3`) y TypeScript, con `0` saltos condicionales en la función de paso *branchless*.
