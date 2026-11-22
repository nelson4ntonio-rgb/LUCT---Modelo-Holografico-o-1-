# Documento de Especificación Técnica de Game Design: Sandbox Celular PvPvE

## 1. Visión General del Proyecto y Arquitectura Modular por Células

El juego se define como un Sandbox Creativo de Batalla por Equipos en entorno 3D (PvPvE), donde cada elemento del mundo, interfaz, equipamiento y terreno está construido mediante bloques atómicos aislados denominados **Células**. 

La arquitectura del diseño se basa en la independencia funcional de cada módulo: las celdas de construcción, las habilidades del personaje, las piezas de la Forja y las reglas del mapa operan como componentes autónomos que se comunican por eventos limpios, evitando lógica de programación pesada o dependencias acopladas. Esto permite a la Inteligencia Artificial de desarrollo y a los programadores implementar, expandir y depurar sistemas individuales sin alterar el resto del juego.

| Pilar de Diseño | Descripción Funcional | Principio de Arquitectura Celular |
| :--- | :--- | :--- |
| **Bucle Principal** | Minado de recursos → Creación en Forja → Dominio de la Isla Central → Destrucción del Inhibidor | Cada fase se resuelve mediante adición o remoción de Células de inventario |
| **Modularidad Absoluta** | Componentes aislados sin scripts monolíticos ni bucles pesados | Cada celda posee su estado independiente y se transforma por eventos directos |
| **Escalabilidad Dinámica** | Expansión ilimitada de ítems, habilidades y biomas | Las nuevas piezas se instancian como nuevas recetas celulares en el catálogo |

---

## 2. Mecánicas Core de Movilidad y Control del Jugador

El sistema de movimiento combina agilidad táctica y maniobrabilidad vertical para facilitar el combate en entornos tridimensionales de varias islas flotantes.

### Habilidades de Desplazamiento

*   **Doble Salto de Energía**: Permite ejecutar un segundo impulso vertical en el aire. Diseñado para salvar las brechas espaciales entre las islas flotantes y alcanzar posiciones elevadas de construcción.
*   **Dash Evasivo**: Impulso horizontal de alta velocidad que desplaza al personaje en la dirección del movimiento, permitiendo esquivar ráfagas de proyectiles o reubicarse en coberturas instantáneas.
*   **Teletransportación con Sombra de Previsualización (Preview)**:
    1.  *Fase de Proyección*: Al mantener presionada la tecla o botón de habilidad, se proyecta un holograma semitransparente (sombra) en la posición de destino deseada.
    2.  *Fase de Relocalización*: Al soltar la tecla, el personaje se desplaza de inmediato a la coordenada exacta donde se encontraba la sombra.

### Sistema de Reaparición e Inmunidad Táctica

Para evitar partidas infinitas y proteger la experiencia de juego en las bases de equipo, el sistema de respawn implementa dos reglas automatizadas:

1.  **Tiempo de Respawn Escalonado**: El tiempo de espera tras morir aumenta proporcionalmente según la duración acumulada de la partida, forzando un ritmo de juego decisivo en fases avanzadas.
2.  **Escudo de Inmunidad Anti-Spawncamp**: Al reaparecer en la base, el jugador recibe un escudo de invulnerabilidad temporal. Esto obliga a los enemigos invasores a retirarse de la zona de aparición antes de poder reanudar el ataque.

---

## 3. Sistema de Armamento Dual, Minería y Recolección

El armamento del jugador opera bajo una interfaz de doble modo que alterna instantáneamente entre la edificación táctica y la destrucción de terreno.

### Modos de Disparo

*   **Modo Disparo Creativo**: Permite instanciar y colocar bloques del inventario directamente en el mundo en tiempo real, levantando muros, rampas, coberturas o puentes de forma inmediata.
*   **Modo Disparo Destructivo (Ráfaga por Fases)**: Dispara proyectiles que reducen los bloques impactados de forma progresiva en 4 estados de integridad física:
    *   *Fase 1/4*: Grieta inicial en la estructura del bloque.
    *   *Fase 2/4*: Fragmentación media y pérdida de volumen.
    *   *Fase 3/4*: Desintegración severa.
    *   *Fase 4/4*: Borrado completo del bloque e instanciación del recurso.

### Recolección Automática y Munición

Cada bloque destruido en el mapa (terreno natural, construcciones enemigas o estructuras neutras) se transfiere automáticamente como materia prima al inventario del jugador que infligió el último impacto. Las armas cuentan con munición de energía ilimitada para el disparo destructivo base, reservando el límite de construcción a la cantidad de celdas acumuladas en el inventario.

---

## 4. La Forja Celular Tridimensional y Gestión de Armaduras

La Forja es el núcleo creativo del juego, estructurada como un entorno 3D donde las piezas de equipo no se compran preconstruidas, sino que se esculpen sobre la anatomía del personaje.

### Anidamiento por Células Útero

1.  **Selección de Extremidad**: El jugador selecciona la parte del cuerpo a modificar (Cabeza, Torso, Brazo Izquierdo, Brazo Derecho, Pierna Izquierda, Pierna Derecha). La parte elegida actúa como la **Célula Útero** (ancla de referencia espacial).
2.  **Cubo de Edición de 3 Capas**: Alrededor del Núcleo seleccionado se despliega una grilla tridimensional compuesta por 6 Caras externas y 3 Capas de profundidad de vóxeles.
3.  **Rotación Cardinal 3D**: La Forja permite rotar libremente el cubo de edición en los ejes cardinales (Norte, Sur, Este, Oeste) para dar dirección y orientación precisa a cascos, hombreras, pecheras o accesorios de armas.

### Ventana de Inventario y Equipamiento Primario

El jugador dispone de una ventana de gestión de equipo donde puede visualizar sus ítems guardados. Desde esta interfaz se asigna cuál ítem o pieza de armadura queda marcada como **Equipo Primario**, haciendo que se cargue automáticamente en la Forja al abrir la ventana de edición.

---

## 5. Arquitectura del Mapa, Enjambres y Evento del Inhibidor

El mapa de juego se compone de un entorno cerrado equilibrado para el combate táctico entre dos equipos.

### Distribución de las 3 Islas Flotantes

*   **Base A y Base B (Islas de Equipo)**: Albergan el punto de reaparición de cada equipo y su respectivo Inhibidor. Cuentan con recursos básicos de construcción.
*   **Isla Central (Zona Neutra)**: Plataforma elevada que interconecta ambas bases. Contiene la mayor concentración de bloques de alto valor y es el punto de aparición de los bots enjambre.
*   **Límite de Bloques Finitos**: El mapa cuenta con una cantidad fija y calculada de bloques destructibles, asegurando que la recolección sea un recurso estratégico escaso por el que competir.

### El Evento del Inhibidor y Degradación Física

*   **Cúpula de Fuerza Protectora**: Durante los primeros minutos de la partida, el Inhibidor de cada base permanece protegido por una cúpula impenetrable que evita victorias prematuras.
*   **Activación del Evento**: En momentos clave de la partida, las cúpulas se desactivan, desencadenando la fase de invasión.
*   **Destrucción por Vóxeles**: El Inhibidor no utiliza una barra de salud convencional; está construido por una matriz de vóxeles especiales que se van desmoronando y rompiendo físicamente a medida que recibe disparos destructivos. La destrucción total de sus celdas otorga la victoria al equipo atacante.

### Sistema de Bots Enjambre (IA Neutra/Hostil)

Los bots enjambre patrullan la Isla Central sirviendo como desafío ambiental y fuente de experiencia. Operan bajo una regla de **Alerta por Rango (Aggro)**: si un jugador ataca a un bot individual, todos los bots enjambre dentro de un radio determinado cambian su objetivo de inmediato y avanzan en grupo contra el atacante.

---

## 6. Tienda y Monetización Directa: Texturas, Colores Vibrantes y Auras

El sistema económico del juego se enfoca en cosméticos visuales de venta directa por Robux, garantizando que todos los jugadores tengan acceso a los materiales funcionales básicos sin ventajas de pago (no Pay-to-Win).

### Categorización de Colores y Texturas

*   **Colores Naturales (Básicos - Gratuitos)**: Paleta de pigmentos mate y terrosos (piedra, madera, verde vegetal, gris metalizado neutro) disponibles desde el inicio para todos los jugadores.
*   **Colores Metálicos y Vibrantes (Venta Directa)**: Pigmentos cromados, dorados, reflectantes, neones hiper-saturados y tonos pastel especiales disponibles a un precio promedio accesible de Robux.
*   **Texturas Especiales (Venta Directa)**: Acabados de cristal tallado, carbono trenzado, plasma fluido y obsidiana con efectos ópticos de profundidad.

### Auras Luminosas para Creaciones

Los jugadores pueden adquirir **Auras Visuales** aplicables a los ítems y armaduras diseñados en la Forja. Las auras generan partículas, destellos o campos de energía flotantes alrededor de la pieza (ejemplo: Aura Eléctrica, Aura de Fuego Fatuo, Aura Cuántica), otorgando un aspecto distintivo en el campo de batalla.

---

## 7. Progresión, Pasivas de Equipo y Sistema Competitivo

El juego recompensa el desempeño táctico y la creatividad en el ensamblaje de piezas a través de mecánicas de progresión y competencia.

### Pasivas por Piezas de Forja

Crear y equipar armaduras pesadas o estilizadas en la Forja otorga ajustes pasivos a las estadísticas del personaje, equilibrando peso y movilidad:

*   **Hombreras o Pecheras Pesadas**: Otorgan reducción de daño recibido, pero incrementan levemente el tiempo de recarga del Dash.
*   **Cascos Aerodinámicos**: Aumentan la distancia máxima de proyección de la Sombra de Teletransporte.
*   **Calzado Ligero**: Añade velocidad de desplazamiento vertical durante el Doble Salto.

### Sistema de XP, Niveles y Torneos

*   **Puntos de Experiencia (XP)**: Se obtienen al minar bloques en la Isla Central, eliminar bots enjambre, derribar jugadores enemigos e infligir daño al Inhibidor.
*   **Niveles y Ranking Competitivo**: Acumular XP permite subir de nivel de perfil y clasificar en un sistema de **Ranking ELO / MMR** para torneos periódicos por equipos. La estructura de datos deja las tablas de niveles listas para la adición de futuras recompensas cosméticas.
