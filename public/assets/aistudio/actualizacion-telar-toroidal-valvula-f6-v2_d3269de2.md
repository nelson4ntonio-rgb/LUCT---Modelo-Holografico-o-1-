# Actualización v2: Crecimiento Elástico por Saturación (`18 B → 108 B`), Control `F11` y Telar Toroidal `F6`

## 1. Motivo explícito de esta actualización

Esta versión (`v2`) actualiza la especificación anterior (`actualizacion-telar-toroidal-valvula-f6.md`), que asumía la grilla completa de **`12` filas (`108 bytes`)** instanciada desde el arranque.

**Por qué se actualiza:**
1. **Eliminar el sobrecosto en cargas pequeñas o dispersas:** En problemas donde no se ocupan los `108 B` completos (como redes resistivas de la Ficha 05 que usan ~`50 B` útiles), reservar siempre las `12` filas dejaba bytes en cero sin uso. Al arrancar con una grilla mínima de **`2` filas (`18 B`)** y crecer **por pares simétricos solo bajo saturación de información**, cada nodo usa exactamente el espacio que necesita (`18 B, 36 B, 54 B, 72 B, 90 B` o `108 B`) sin perder la lectura invariante por columnas (`C1..C9`).
2. **Formalizar el rol de `F11` como control de existencia (`mod 9`) y pulmón de compensación:** Cuando la grilla está a medio construir (`2` a `10` filas), los hemisferios aún no tienen todas sus rutas de retorno cerradas. Dejar `F11` sin carga propia inicial permite que actúe como amortiguador conservativo (`SWAP`, `Δ = 0`) y registro de anillos despiertos hasta completar las `12` filas.
3. **Unificar en un solo flujo el crecimiento elástico y el telar toroidal:** Conectar el **`IF` de saturación de entrada** (que despierta pares nuevos al llenarse `F6` o `F11`) con el **`IF` de operación en régimen completo** (pedaleo `F5 ↔ F7` y válvula adaptativa `F6` Modos `A/B`).

---

## 2. Bloque de Crecimiento Elástico por Saturación (`18 B → 108 B`)

### Secuencia canónica por pares simétricos

La grilla nace mínima con **`F6`** (núcleo primario activo) y **`F11`** (pulmón de compensación y control de existencia `mod 9`). Cada evento de saturación despierta exactamente **`2` filas espejo (`+18 B`)** y transfiere el excedente por `SWAP` (`Δ = 0`):

| Paso | Filas que entran | Filas activas | Bytes | Rol en la arquitectura |
| :---: | :--- | :---: | :---: | :--- |
| **1** | **`F6`** (primaria) + **`F11`** (control/vacía) | `2` | **`18 B`** | Núcleo activo + registro de existencia (`mod 9`) y compensación |
| **2** | **`+ (F5, F7)`** | `4` | **`36 B`** | Nace el **pedaleo** en `Z-` rodeando a `F6` (cabe en 1 línea L1 de `64 B`) |
| **3** | **`+ (F1, F12)`** | `6` | **`54 B`** | Cierre del **bucle `Z+`** — medio contenedor exacto (cabe en 1 línea L1 de `64 B`) |
| **4** | **`+ (F2, F10)`** | `8` | **`72 B`** | Primer anillo exterior del plano frontal `X,Y` |
| **5** | **`+ (F3, F9)`** | `10` | **`90 B`** | Segundo anillo intermedio (`F3` arriba, `F9` abajo) |
| **6** | **`+ (F4, F8)`** | `12` | **`108 B`** | **Grilla completa**: `F11` queda fijada como límite inferior frontal |

### Reglas de implementación (sin degradar rendimiento)
1. **Reserva plana + máscara de activación (cero `malloc`):** El contenedor se asigna en memoria plana contigua y `F11` mantiene la **máscara de nivel activo (`1..6`)**. El bucle solo procesa las `2 × nivel` filas despiertas, evitando asignaciones dinámicas y saltos de punteros.
2. **Disparo por saturación (`IF` de entrada):** Cuando `F6 >= UMBRAL_SAT (54)` o `F11 >= UMBRAL_SAT (54)` y `nivel < 6`, se incrementa `nivel` y se transfiere el excedente de inmediato en partes iguales hacia las `2` filas nuevas (`exceso // 2` y `exceso - exceso // 2`, conservando `Δ = 0`).
3. **Trinquete con histéresis:** Una vez que un par de filas se despierta por saturación, permanece activo (no se apaga si la carga oscila un punto por debajo del umbral en el tick siguiente).

---

## 3. Traza numérica del crecimiento por saturación (Ticks `1` a `12`)

**Condiciones:** Inicio mínimo (`2` filas: `F6 = 0, F11 = 0`, `nivel = 1`), inyección sostenida hasta completar `108 B`, `UMBRAL_SAT = 54`, núcleo de retención `27` tras expansión y amortiguación hacia `F11` hasta `9` unidades por tick cuando `F6 > 36` en niveles incompletos.

| Tick | Inyección | Nivel | Filas | Bytes | Evento `IF` de saturación | `F6` | `F11` (comp.) | Otras filas | Masa total | `Δ` |
| :---: | :---: | :---: | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **`1`** | `+18` | `1` | `2` | `18 B` | Sin expansión | `18` | `0` | `0` | `18` | **`0`** |
| **`2`** | `+20` | `1` | `2` | `18 B` | Sin expansión | `36` | `2` | `0` | `38` | **`0`** |
| **`3`** | `+20` | **`2`** | `4` | **`36 B`** | **Despierta `F5, F7`** (`14 + 15`) | `27` | `2` | `29` | `58` | **`0`** |
| **`4`** | `+20` | `2` | `4` | `36 B` | Sin expansión | `38` | `11` | `29` | `78` | **`0`** |
| **`5`** | `+20` | **`3`** | `6` | **`54 B`** | **Despierta `F1, F12`** (`15 + 16`) | `27` | `11` | `60` | `98` | **`0`** |
| **`6`** | `+20` | `3` | `6` | `54 B` | Sin expansión | `38` | `20` | `60` | `118` | **`0`** |
| **`7`** | `+20` | **`4`** | `8` | **`72 B`** | **Despierta `F2, F10`** (`15 + 16`) | `27` | `20` | `91` | `138` | **`0`** |
| **`8`** | `+20` | `4` | `8` | `72 B` | Sin expansión | `38` | `29` | `91` | `158` | **`0`** |
| **`9`** | `+20` | **`5`** | `10` | **`90 B`** | **Despierta `F3, F9`** (`15 + 16`) | `27` | `29` | `122` | `178` | **`0`** |
| **`10`** | `+20` | `5` | `10` | `90 B` | Sin expansión | `38` | `38` | `122` | `198` | **`0`** |
| **`11`** | `+20` | **`6`** | `12` | **`108 B`** | **Despierta `F4, F8`** (`15 + 16`) | `27` | `38` | `153` | `218` | **`0`** |
| **`12`** | `+12` | `6` | `12` | `108 B` | **Grilla completa (`108 B`)** | `39` | `38` | `153` | `230` | **`0`** |

---

## 4. Flujo interno en grilla completa: Telar Toroidal `12 × 9` y Válvula `F6`

Una vez alcanzado el **Paso 6 (`108 B`)**, el flujo interno opera con las reglas del telar toroidal:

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
          F11 (esq) ────►  ──►       ◄──  ◄──── (esq)║  ← Límite inferior frontal / Control mod 9
  Z+ ──►  F12 ═══════════════════════════════════════╝  ← Cierre toroidal por polo Z+ hacia F1
```

### Lectura binaria por zonas y salida única `(F6, C5)`
* **Ola horizontal (`C2 → C5 ← C8`):** `65` (bordes `C2, C8`) → `99` (`C3, C7`) → `119` (`C4, C6`, alas en `63`) → **`127`** (satura `C5` y dispara captura en `(F6, C5)`).
* **Cuadrantes programables (`42` bits frontales):** `Q1, Q2` (`3 × 3 = 9` bits cada uno) y `Q3, Q4` (`4 × 3 = 12` bits cada uno).

### Válvula adaptativa `F6` (`IF` automático en régimen completo)
* **Parámetros:** `UMBRAL_POLO = 36`, `TECHO_F6 = 54`, `NUCLEO_F6 = 27`, `UMBRAL_REPOSO = 60`, `PASO_RETORNO = 6`.
* **Absorción limpia:** Mientras `F5 <= 36` y `F7 <= 36`, `F6` no absorbe nada (`0`). Si alguno supera `36`, el excedente pasa a `F6` por `SWAP` (`Δ = 0`).
* **Disparo:** Si `F6 >= 54`, libera `F6 - 27` por **`(F6, C5)`** hacia `OUT`.
* **`IF` de estado (`F4 + F5 > UMBRAL_REPOSO`):**
  * **Si `F4 + F5 > 60` → Modo A (Retiene):** `F6` acumula el desborde para no devolver carga contra un polo saturado.
  * **Si `F4 + F5 <= 60` → Modo B (Retorno Elástico):** `F6` devuelve carga hacia `F5` respetando el espacio libre (`36 - F5`), manteniendo `Δ = 0`.

```c
/* Selector automático de 1 bit en ruta caliente (sin saltos condicionales) */
uint32_t presion_sup = (uint32_t)F4 + (uint32_t)F5;
uint32_t habilitar_retorno = (presion_sup <= UMBRAL_REPOSO); /* 0 = Modo A, 1 = Modo B */

uint32_t espacio_f5 = (F5 < UMBRAL_POLO) ? (UMBRAL_POLO - F5) : 0u;
uint32_t cand = (F6 < espacio_f5) ? F6 : espacio_f5;
uint32_t paso = (cand < PASO_RETORNO) ? cand : PASO_RETORNO;
uint32_t transferencia = habilitar_retorno * paso;

F6 -= transferencia;
F5 += transferencia; /* Δ = 0 */
```

---

## 5. Criterios de validación para el motor

1. **`T_CRECIMIENTO_CONSERVACION`:** En cada expansión (`18 B → 36 B → 54 B → 72 B → 90 B → 108 B`), la suma de todas las filas activas coincide exactamente con la masa inyectada (`Δ = 0`).
2. **`T_CRECIMIENTO_HISTERESIS`:** El nivel activo (`1..6`) solo crece monotónicamente bajo saturación y no oscila al variar `±1` unidad en el borde de `54`.
3. **`T_TELAR_F6_LIMPIA`:** En grilla completa con polos `<= 36`, `F6` permanece en `0`.
4. **`T_TELAR_DISPARO_Y_RETORNO`:** Bajo asimetría (`F4` empujando), `F6` retiene en Modo `A`, dispara en `54` por `(F6, C5)` y conmuta automáticamente a Modo `B` al caer `F4 + F5 <= 60`.
5. **`T_PARIDAD_C99_TS`:** `memcmp == 0` entre C99 (`-O0` / `-O3`) y TypeScript en las trazas de crecimiento y telar completo.
