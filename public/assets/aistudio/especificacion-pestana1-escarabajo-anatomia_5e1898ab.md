# Especificación de Proyecto y Pestaña 1: Anatomía del Escarabajo (`InsectoContenedor`)

## 1. Idea general del proyecto

Este proyecto construye un **autómata autónomo tipo escarabajo** basado en **lectura posicional de formas, conservación de carga (`SWAP`, `Δ = 0`) y homeostasis por gradiente**, diseñado para correr en navegador (`TypeScript`) y silicio (`C99`) sin servidores, sin coma flotante y sin redes neuronales pesadas.

### Qué diferencia a este enfoque
En lugar de conectar un circuito estático a adaptadores externos que ya traen la lógica resuelta («si hay muro, gira»), el escarabajo opera bajo cuatro principios:

1. **Percepción ciega por geometría (sin etiquetas semánticas):**
   Las grillas sensoriales no saben qué es un «muro» ni qué es «comida». Copian puntos de luz (`1 bit = 1 celda`) y los hacen viajar hacia la **Cruz ADN `(C5, F6)` (`20 bytes`)**, generando una firma binaria (`ID`). Cualquier diccionario humano que traduzca ese `ID` a un nombre vive **fuera** del motor, únicamente para inspección visual.
2. **Necesidad pasiva por desequilibrio (Homeostasis):**
   No se programan órdenes ni temporizadores artificiales. Un desgaste basal constante vacía poco a poco la grilla de **Estómago**:
   * **En equilibrio (`gate = 0`):** el estómago no tiene hueco; aunque la vista detecte comida, la compuerta está cerrada y el agente la ignora.
   * **En desequilibrio (`gate = 1`):** el vacío abre un gradiente de menor resistencia que atrae formas compatibles hasta restaurar el equilibrio.
3. **Resolución por ruptura de armonía y ductos libres:**
   Los surcos **`C3` y `C6`** actúan como canales libres de conducción repartidos por **`C5`** (válvula antirretorno) en proporción `4/3`, mientras **`F6`** retiene sobrepresión (**Modo A**) o retorna elásticamente (**Modo B**). Si todas las salidas en el plano `X, Y` se bloquean, la saturación en `F6` dispara el salto al eje `Z` («permiso para volar»).
4. **Crecimiento elástico por saturación (`9 B / 18 B → 108 B`):**
   Cada órgano ocupa solo lo que necesita (`Nivel 1..6`), gobernado por **`F11` (`mod 9`)** mediante reserva plana por máscara (cero `malloc`).

### Hoja de ruta en 3 fases
* **Fase 1 (esta pestaña):** Anatomía del escarabajo, asignación de grillas replegables/configurables, cableado entre compuertas e inspector de memoria/funciones. *Sin simulación de movimiento.*
* **Fase 2:** Tablero espacial cartesiano pasivo, proyección visual `1:1` (`Vista → Cerebro`), lista de `IDs` captados y cruce ciego contra el diccionario externo.
* **Fase 3:** Dinámica completa de homeostasis (`Estómago ↔ Cerebro ↔ Patas`), olfato por células sueltas («gases» con vacío central) y válvula de vuelo en `Z`.

---

## 2. Objetivo estricto de la Pestaña 1 («Anatomía del Escarabajo»)

Esta pestaña funciona como el **editor estructural y visual** del organismo antes de ponerlo en marcha. Todo lo que el usuario configure aquí debe quedar guardado directamente en la estructura viva del **`InsectoContenedor`**, que luego consumirá el motor de simulación.

En esta pestaña **no se ejecutan ticks de movimiento ni IA**: su única responsabilidad es permitir **posicionar, agregar/quitar, replegar/desplegar, conectar e inspeccionar** las grillas dentro de la silueta del escarabajo.

---

## 3. Mapa anatómico y asignación de grillas

El escarabajo visto desde arriba aloja ranuras anatómicas configurables, conectadas entre sí mediante enlaces **`origen.(F6, C5) → destino.C5`** o directamente a los ductos laterales **`C3`** (izquierda) y **`C6`** (derecha):

```text
                    [Antena / Olfato*]  (opcional, Nivel 1..6)
              [Ojo Izq]           [Ojo Der]   (Vista: 18 B → 108 B)
                   \                 /
                    ▼               ▼
                  ┌───────────────────┐
  Pata I1 (9/18B)─┤                   ├─Pata D1 (9/18B)
  Pata I2 (9/18B)─┤  TÓRAX / CEREBRO  ├─Pata D2 (9/18B)
  Pata I3 (9/18B)─┤   Cruz ADN 20 B   ├─Pata D3 (9/18B)
                  └──┬─────────────┬──┘
           [Élitro Izq*]         [Élitro Der*] (Vuelo Z, opcional)
                     │             │
                     ▼             ▼
                  ┌───────────────────┐
                  │ ABDOMEN / ESTÓMAGO│  (Energía basal + F11 mod 9)
                  └───────────────────┘
```

### Tabla de piezas base y configurables

| Zona anatómica | ID sugerido | Rol / Función | Tamaño base → máx. | Crecimiento `F11` | Conexión principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Cabeza (Vista)** | `ojo_izq`, `ojo_der` (o `vista_central`) | Captura visual cruda (`1 bit = 1 celda`) | `18 B` (`N1`) → `108 B` (`N6`) | Opcional | `(F6, C5)` → `cerebro.C5` |
| **Cabeza (Olfato)** | `antena_olfato` *(agregable)* | Lectura de células sueltas con vacío central | `18 B` (`N1`) → `108 B` (`N6`) | Sí | `(F6, C5)` → `cerebro.C5` |
| **Tórax (Núcleo)** | `cerebro` | Integración por cuadrantes y Cruz ADN `20 B` | `108 B` (`N6`, fijo o elástico) | Sí | Recibe sensores/estómago; emite a patas y élitros |
| **Abdomen** | `estomago` | Energía basal, vacío homeostático (`gate`) | `18 B` (`N1`) → `108 B` (`N6`) | Sí | Bidireccional (`SWAP`) con `cerebro.C5` |
| **Élitros / Alas** | `elitro_izq`, `elitro_der` *(agregables)* | Escape en eje `Z` al bloquearse el plano `X,Y` | `18 B` (`N1`) → `54 B` (`N3`) | Opcional | Recibe disparo `(F6, C5)` de `cerebro` |
| **6 Patas (`3` pares)** | `pata_i1..i3`, `pata_d1..d3` | Tracción y giro por flancos | `9 B` (célula) o `18 B` (`N1`) | Fijo (`9 B`/`18 B`) | Izq. lee `cerebro.C3`; Der. lee `cerebro.C6` |

---

## 4. Requisitos de interfaz (UI / UX)

### A. Lienzo central: Silueta del Escarabajo con grillas replegables
* **Silueta geométrica limpia:** Vista dorsal del escarabajo con las zonas delimitadas (Cabeza, Tórax, Élitros, Abdomen y 6 Patas) y líneas dirigidas entre compuertas mostrando el sentido del flujo.
* **Botones de configuración rápida (`+` / `-`):** Permitir agregar o quitar ranuras opcionales (por ejemplo: alternar entre `1` ojo central o `2` ojos laterales, activar/desactivar la antena de olfato, o habilitar los `2` élitros de vuelo).
* **Alternancia Replegada ↔ Desplegada en cada grilla:**
  * **Estado Replegado (por defecto):** Muestra un nodo compacto con **Nombre**, **Rol**, **Nivel (`N1..N6`)** y **Bytes activos (`ej. 18 B`)**, manteniendo despejado el diagrama de conexiones.
  * **Estado Desplegado:** Expande la tarjeta mostrando la matriz interna (`N × 9` o `12 × 9`) con:
    * Filas activas iluminadas y filas inactivas atenuadas (según máscara de `F11`).
    * **Cruz ADN `(C5, F6)` (`20 B`)** resaltada en dorado.
    * **Ductos libres `C3, C6`** en cian y **límites `C1, C9`** en tono oscuro.

### B. Panel Inspector lateral (al seleccionar una grilla)
Al hacer clic sobre cualquier grilla del escarabajo, el inspector muestra y permite editar:
1. **Identidad y Función:** Nombre, zona anatómica, capa sensorial/motora (`Vista`, `Olfato`, `Integrador`, `Estómago`, `Motor`, `Escape Z`).
2. **Memoria y Crecimiento:**
   * Bytes asignados actualmente vs. capacidad máxima (`9 B`, `18 B`, `36 B`, `54 B`, `72 B`, `90 B`, `108 B`).
   * Selector de nivel inicial (`N1..N6`) o interruptor de **crecimiento automático por saturación (`F11`)**.
   * **Indicador global del organismo** en la cabecera (ej.: `Total Escarabajo: 10 grillas · 324 B / 756 B máx.`).
3. **Cableado de Compuertas:**
   * **Entradas (`IN → C5`):** qué grillas inyectan hacia ella.
   * **Salidas (`(F6, C5) → OUT` o `C3/C6`):** hacia qué grillas descarga, con opción de añadir, quitar o reasignar enlaces sin ciclos rotos.

---

## 5. Estructura de datos recomendada (`TypeScript` / `C99`)

Para mantener paridad directa con el kernel unificado v2/v3 (reserva plana y cero `malloc` en ejecución):

```ts
export type ZonaAnatomica =
  | 'CABEZA_VISTA'
  | 'CABEZA_OLFATO'
  | 'TORAX_CEREBRO'
  | 'ELITRO_Z'
  | 'ABDOMEN_ESTOMAGO'
  | 'PATA_IZQ'
  | 'PATA_DER';

export type PuertoGrilla = 'C5_IN' | 'F6_C5_OUT' | 'DUCTO_C3' | 'DUCTO_C6';

export interface EnlaceCompuerta {
  id: string;
  origenId: string;
  puertoOrigen: PuertoGrilla;
  destinoId: string;
  puertoDestino: PuertoGrilla;
}

export interface GrillaOrgano {
  id: string;
  nombre: string;
  zona: ZonaAnatomica;
  esCelulaUnitaria: boolean; // true = 9 B (patas); false = contenedor 18..108 B
  nivelInicial: 1 | 2 | 3 | 4 | 5 | 6; // N1=18 B .. N6=108 B
  crecimientoAutoF11: boolean;
  replegada: boolean;
  posCanvas: { x: number; y: number }; // Coordenada relativa sobre la silueta
  celdas: Uint8Array; // Reserva plana fija de 108 B (o 9 B en célula unitaria)
  mascaraFilasActivas: number; // Bitmask 12 bits controlada por F11 mod 9
}

export interface InsectoContenedor {
  nombre: string;
  grillas: GrillaOrgano[];
  enlaces: EnlaceCompuerta[];
  bytesActivosTotales: number;
}
```

---

## 6. Criterios de validación de la Pestaña 1

1. **`T_ANATOMIA_SUMA_BYTES`:** La suma de bytes activos mostrados en el marcador global coincide exactamente con la suma de `(nivelInicial * 18)` (o `9 B` en células unitarias) de todas las grillas colocadas.
2. **`T_REPLEGADO_SIN_PERDIDA`:** Replegar y desplegar cualquier grilla preserva intactos su nivel, sus enlaces y su configuración en `InsectoContenedor`.
3. **`T_ENLACES_VALIDOS_C5`:** Todo enlace creado entre grillas conecta una salida válida (`(F6, C5)`, `C3` o `C6`) con una entrada válida (`C5`), sin referencias huérfanas al eliminar una grilla opcional.
4. **`T_SIMETRIA_PATAS_C3_C6`:** Las `3` patas izquierdas quedan enlazadas al ducto `C3` y las `3` derechas al ducto `C6` del tórax por defecto.
5. **`T_SERIALIZACION_LISTA`:** El botón de exportar/guardar entrega el JSON del `InsectoContenedor` listo para inicializar la **Fase 2 (Simulación Visual `1:1`)**.
