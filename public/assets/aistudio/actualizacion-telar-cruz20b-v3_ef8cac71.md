# Actualización v3 ("Final"): Cruz ADN de 20 Bytes `(C5, F6)` como Gobernante Inicial, Ductos `C3/C6` y Partición `4/3`

## 1. Motivo de esta actualización (qué corrige respecto a la v2)

Al probar el kernel v2 en la visualización 3D, se detectó que **la columna `C6` (junto con `C3`) quedaba subutilizada** y que la secuencia de arranque colocaba la lógica de control como algo que «se llena al final», cuando en realidad la arquitectura nace gobernada desde su cruz central.

Esta actualización **v3** fija **tres cambios estructurales** para alinear el motor C99/TypeScript y la visualización con el modelo real:

1. **La Cruz ADN `(C5, F6)` de `20 bytes` es el núcleo gobernante inicial (`t = 0`):**
   * En lugar de ser una frontera pasiva o un residuo final, los **`20` bytes** que forman la columna **`C5`** (`12` bytes) y la fila **`F6`** (`9` bytes, compartiendo la intersección `(F6, C5)`) son el **estado inicial desde donde todo nace y se reinicia** (`12 + 9 - 1 = 20`).
   * Coincide con la invarianza de arranque en factor **`2`** sobre los tres módulos del sistema (`14 / 7 = 2`, `16 / 8 = 2`, `18 / 9 = 2`), haciendo de `20` (`2.0`) el punto de origen que gobierna la lectura de los cuatro cuadrantes.
2. **Roles simétricos reales en las `9` columnas (`C3` y `C6` como ductos activos):**
   * **`C1` y `C9`:** Límites casi sólidos (contención externa).
   * **`C2, C4` (ala izquierda) y `C7, C8` (ala derecha):** Columnas de almacenamiento de datos (`2` columnas por lado, simetría exacta).
   * **`C3` y `C6`:** Ductos libres (surcos de menor resistencia) por donde desciende la inyección repartida hacia las esquinas y los pisos inferiores.
   * **`C5`:** Válvula antirretorno, inyector central y única salida/acople junto con **`F6`**.
3. **Partición geométrica `4/3` explícita:**
   * **`9` columnas ÷ `3` = bloques de ancho `3`** (`[C1, C2 | C3]`, `[C4, C5 | C6]`, `[C7, C8 | C9]`).
   * **`12` filas ÷ `3` = `3` pisos de altura `4`** (`F1–F4`, `F5–F8`, `F9–F12`), con filas perimetrales de pliegue que mantienen la proporción **`4/3`** sin romper los registros vecinos.

---

## 2. Mapa de la Grilla `12 × 9` con Cruz ADN (`20 B`) y Ductos `C3/C6`

```text
          C1      C2     [C3]     C4     (C5)    [C6]     C7      C8      C9
        [Lím]   Almac   Ducto   Almac   VÁLV.   Ducto   Almac   Almac   [Lím]
  Z+ ──► F1  │    .       ▼       .      ║       ▼       .       .    │ ◄── Bucle F12→F1
         F2  │  (esq) ◄───┴───    .      ║       ┴───► (esq)     .    │     Piso Sup (4)
         F3  │    .       ▼       .      ║       ▼       .       .    │
         F4  │    .       ▼       .      ║       ▼       .       .    │     (Empuje F4+F5)
  Z- ──► F5  │  ◄═══════ PEDALEO F5 ↔ F7 sobre eje C5 (en Z-) ══════► │
  ADN ─► F6  ╬═══════════════════[ CRUZ 20 B ]════════════════════════╬     Válvula F6 + Salida (F6,C5)
  Z- ──► F7  │  ◄═══════ PEDALEO F5 ↔ F7 sobre eje C5 (en Z-) ══════► │
         F8  │    .       ▼       .      ║       ▼       .       .    │     Piso Med/Inf (4)
         F9  │    .       ▼       .      ║       ▼       .       .    │
         F10 │    .       ▼       .      ║       ▼       .       .    │
         F11 │  (esq) ◄───┴───    .      ║       ┴───► (esq)     .    │ ◄── F11: Control mod 9
  Z+ ──► F12 │    .       ▼       .      ║       ▼       .       .    │ ──► Retorno Z+ a F1
```

### Lectura rápida del «ADN» (`20 bytes` frente a `108 bytes`)
* **Identidad sin recorrer la grilla:** Leyendo únicamente los **`20` bytes de `(C5 ∪ F6)`**, el motor conoce en `O(1)`:
  1. Balance izquierda vs. derecha (`F6[C2,C4]` vs. `F6[C7,C8]`).
  2. Presión vertical superior vs. inferior (`C5[F1..F5]` vs. `C5[F7..F12]`).
  3. Saturación del punto único de disparo **`(F6, C5)`**.

---

## 3. Reglas de flujo y conservación (`Δ = 0` obligatorio)

1. **Inyección y antirretorno en `C5`:**
   * La entrada principal de carga entra por **`C5`** y se distribuye simétricamente hacia los ductos **`C3`** (izquierda) y **`C6`** (derecha) mediante `SWAP` conservativo (`C5 - q`, `C3 + q/2`, `C6 + q/2`).
   * **Antirretorno:** `C2, C4` y `C7, C8` no devuelven flujo directo hacia `C5`; solo liberan presión circulando hacia `F5 ↔ F7` o descargando hacia `F6` cuando se supera `UMBRAL_POLO = 36`.
2. **Ductos `C3` y `C6` siempre transitables (nunca sumideros):**
   * En el mismo tick en que `C3` y `C6` reciben carga desde `C5`, la empujan hacia las columnas de almacenamiento vecinas (`C3 → {C2, C4}` y `C6 → {C7, C8}`) y hacia las esquinas (`F2, F11`), volviendo a quedar libres para el ciclo siguiente.
3. **Pedaleo `F5 ↔ F7`, crecimiento elástico y válvula `F6` (Modos `A/B`):**
   * Se conservan íntegros los mecanismos ya validados en v2:
     * **Crecimiento por saturación:** Arranque con la Cruz ADN (`20 B`) + pulmón `F11` (`mod 9`), despertando pares `+(F5, F7) → +(F1, F12) → +(F2, F10) → +(F3, F9) → +(F4, F8)` al superar `54`.
     * **Válvula `F6` (`IF` de presión `F4 + F5 > 60`):** **Modo A** (retiene y dispara por `(F6, C5)` al llegar a `54`) bajo presión; **Modo B** (retorno elástico hacia `F5`) al entrar en calma.
   * **Candado único:** Toda transferencia entre `C5`, `C3/C6`, `{C2, C4, C7, C8}` y `F6` debe realizarse por `SWAP` entero (`Δ = 0`, sin creación ni destrucción de masa; evitar Negativos **N7** y **N8**).

---

## 4. Criterios de validación para el motor (C99 y TypeScript)

Al actualizar `step` en el kernel unificado, verificar:
1. **`T_CRUZ_20B_INICIAL`:** En `t = 0`, los `20` bytes de `(C5 ∪ F6)` están activos antes de despertar los cuadrantes exteriores.
2. **`T_DUCTOS_C3_C6_ACTIVOS`:** El flujo acumulado que atraviesa `C3` y `C6` es `> 0` y simétrico (`|flujo_C3 - flujo_C6| <= 1` bajo carga simétrica), sin estancamiento permanente en los ductos (`C3, C6` drenan en cada ciclo).
3. **`T_ANTIRRETORNO_C5`:** No existe flujo inverso desde `{C2, C4, C7, C8}` hacia `C5` fuera del retorno controlado por la válvula `F6` en Modo `B`.
4. **`T_CONSERVACION_DELTA0`:** `sum(108 bytes) + OUT(F6, C5) == Masa_total` (`Δ = 0`) en el 100 % de los ticks.
5. **`T_PARIDAD_C99_TS`:** Cero saltos condicionales en la ruta caliente (`objdump -d`) y `memcmp == 0` entre C99 (`-O0/-O3`) y TypeScript.
