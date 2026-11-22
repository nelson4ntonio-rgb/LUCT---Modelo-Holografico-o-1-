--!strict
--[[
  ARCHIVO 01: 01_CatalogoCelulas_Module.luau
  UBICACIÓN EN ROBLOX STUDIO: ReplicatedStorage -> LUCT_CatalogoCelulas (ModuleScript)
  
  ARQUITECTURA CELULAR DESACOPLADA (1 CÉLULA = 1 FICHA DE DATOS):
  Aquí puedes agregar nuevos bloques, nuevos colores del mercado, nuevas células de poder
  para los 3 Sockets o nuevos tipos de NPC sin tocar el motor del juego.
]]

local CatalogoCelulas = {}

-- 1. LAS 6 CÉLULAS ÚTERO DEL CUERPO (Compatible automáticamente con avatares R6 y R15)
CatalogoCelulas.CelulasUtero = {
	CABEZA = {
		Nombre = "Cabeza (Casco / Visor)",
		R15Part = "Head",
		R6Part = "Head",
		EscalaVoxel = 0.32,
		RadioBase = 0.75,
	},
	TORSO = {
		Nombre = "Torso (Pechera / Núcleo)",
		R15Part = "UpperTorso",
		R6Part = "Torso",
		EscalaVoxel = 0.38,
		RadioBase = 1.05,
	},
	BRAZO_IZQ = {
		Nombre = "Brazo Izquierdo (Hombrera / Guante)",
		R15Part = "LeftUpperArm",
		R6Part = "Left Arm",
		EscalaVoxel = 0.30,
		RadioBase = 0.65,
	},
	BRAZO_DER = {
		Nombre = "Brazo Derecho (Hombrera / Cañón)",
		R15Part = "RightUpperArm",
		R6Part = "Right Arm",
		EscalaVoxel = 0.30,
		RadioBase = 0.65,
	},
	PIERNA_IZQ = {
		Nombre = "Pierna Izquierda (Greba)",
		R15Part = "LeftUpperLeg",
		R6Part = "Left Leg",
		EscalaVoxel = 0.30,
		RadioBase = 0.65,
	},
	PIERNA_DER = {
		Nombre = "Pierna Derecha (Propulsor)",
		R15Part = "RightUpperLeg",
		R6Part = "Right Leg",
		EscalaVoxel = 0.30,
		RadioBase = 0.65,
	},
}

-- 2. CATÁLOGO DE CÉLULAS DE PODER PARA LOS 3 SOCKETS DE CADA ARMADURA
CatalogoCelulas.SocketsDePoder = {
	CEL_CRIT_2X1 = {
		Id = "CEL_CRIT_2X1",
		Nombre = "Crítico 2 Sub-Bloques x 1 Golpe",
		Descripcion = "Después del 1er impacto que subdivide el cubo en 4, cada disparo arranca 2 sub-bloques a la vez.",
		DesbloqueadoInicial = true,
		SubBloquesPorGolpe = 2,
	},
	CEL_DASH_FAST = {
		Id = "CEL_DASH_FAST",
		Nombre = "Impulso Cinético (-35% Recarga Dash)",
		Descripcion = "Reduce el tiempo de espera del Dash Evasivo de 2.0s a 1.3s.",
		DesbloqueadoInicial = true,
		MultiplicadorCooldownDash = 0.65,
	},
	CEL_SHADOW_FAR = {
		Id = "CEL_SHADOW_FAR",
		Nombre = "Sombra Cuántica (+45% Alcance Teletransporte)",
		Descripcion = "Aumenta el alcance máximo de la Sombra Holográfica de 45 studs a 65 studs.",
		DesbloqueadoInicial = true,
		MultiplicadorRangoSombra = 1.45,
	},
	CEL_TETRIS_L = {
		Id = "CEL_TETRIS_L",
		Nombre = "Lanzador Tetris en L (3 Bloques en Vuelo)",
		Descripcion = "En Modo Creativo dispara una pieza Tetris en forma de L (3 bloques) que viaja por el aire y se encaja.",
		DesbloqueadoInicial = true,
		FormaTetris = "PIEZA_L",
	},
	CEL_TETRIS_BARRA = {
		Id = "CEL_TETRIS_BARRA",
		Nombre = "Lanzador Tetris Puente (Barra de 3 Bloques)",
		Descripcion = "En Modo Creativo lanza una barra de 3 bloques ideal para crear puentes entre islas.",
		DesbloqueadoInicial = true,
		FormaTetris = "PIEZA_BARRA",
	},
	CEL_MINE_X2 = {
		Id = "CEL_MINE_X2",
		Nombre = "Cosecha Fractal (Doble Célula al 5° Impacto)",
		Descripcion = "Al dar el 5° golpe que rompe el último sub-cubo, recibes +2 Células en tu inventario en vez de +1.",
		DesbloqueadoInicial = true,
		MultiplicadorMinado = 2,
	},
}

-- 3. MERCADO COSMÉTICO SIMULADO (MODO PRUEBA GRATIS ACTIVO PARA DESBLOQUEAR SIN ROBUX)
CatalogoCelulas.ModoMercadoPruebaGratis = true

CatalogoCelulas.ColoresYMateriales = {
	-- Básicos Naturales (Gratuitos)
	{ Id = "PIEDRA", Nombre = "Piedra Mate (Gratis)", Color = Color3.fromRGB(100, 116, 139), Material = Enum.Material.Slate, PrecioRobux = 0 },
	{ Id = "MADERA", Nombre = "Madera Roble (Gratis)", Color = Color3.fromRGB(120, 53, 15), Material = Enum.Material.Wood, PrecioRobux = 0 },
	{ Id = "MUSGO", Nombre = "Verde Vegetal (Gratis)", Color = Color3.fromRGB(21, 128, 61), Material = Enum.Material.Grass, PrecioRobux = 0 },
	{ Id = "ACERO", Nombre = "Acero Neutro (Gratis)", Color = Color3.fromRGB(203, 213, 225), Material = Enum.Material.Metal, PrecioRobux = 0 },
	-- Metálicos, Vibrantes y Texturas Especiales (Mercado Simulado)
	{ Id = "CALIPSO", Nombre = "Neón Calipso LUCT", Color = Color3.fromRGB(34, 211, 238), Material = Enum.Material.Neon, PrecioRobux = 25 },
	{ Id = "ORO_CROMO", Nombre = "Oro Imperial Reflectante", Color = Color3.fromRGB(250, 204, 21), Material = Enum.Material.Metal, PrecioRobux = 35 },
	{ Id = "PLASMA_MAG", Nombre = "Plasma Magenta Fluido", Color = Color3.fromRGB(232, 121, 249), Material = Enum.Material.ForceField, PrecioRobux = 45 },
	{ Id = "CRISTAL_RUBI", Nombre = "Cristal Tallado Rubí", Color = Color3.fromRGB(244, 63, 94), Material = Enum.Material.Glass, PrecioRobux = 40 },
	{ Id = "ESMERALDA", Nombre = "Esmeralda Cuántica", Color = Color3.fromRGB(52, 211, 153), Material = Enum.Material.Neon, PrecioRobux = 35 },
	{ Id = "OBSIDIANA", Nombre = "Carbono Obsidiana", Color = Color3.fromRGB(15, 23, 42), Material = Enum.Material.Granite, PrecioRobux = 30 },
}

CatalogoCelulas.AurasLuminosas = {
	NINGUNA = { Nombre = "Sin Aura", Activa = false },
	ELECTRICA = { Nombre = "Aura Eléctrica", Activa = true, Color = Color3.fromRGB(250, 204, 21), Rate = 18 },
	FUEGO_FATUO = { Nombre = "Aura Fuego Fatuo", Activa = true, Color = Color3.fromRGB(232, 121, 249), Rate = 22 },
	CUANTICA = { Nombre = "Aura Cuántica Calipso", Activa = true, Color = Color3.fromRGB(34, 211, 238), Rate = 25 },
}

-- 4. REGLAS DEL MUNDO Y BLOQUES DE 5 IMPACTOS (SUBDIVISIÓN EN 4 SUB-CUBOS)
CatalogoCelulas.ReglasMundo = {
	TamanoBloqueEntero = Vector3.new(4, 4, 4),
	DuracionCupulaInhibidorSegundos = 90, -- Cúpula cae a los 90 segundos para activar evento de invasión
	RadioAggroBotsEnjambreStuds = 38,     -- Si atacas a 1 bot en la Ciudad Central, los bots a 38 studs te atacan en grupo
	VelocidadProyectilDestructivo = 135,  -- Studs por segundo (viaje visible)
	VelocidadBloqueTetrisEnVuelo = 95,    -- Studs por segundo (viaje visible tipo Tetris)
	EscudoAntiSpawncampSegundos = 5,
}

return CatalogoCelulas
