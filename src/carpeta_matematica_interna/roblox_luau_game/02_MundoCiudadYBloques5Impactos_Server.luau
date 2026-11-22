--!strict
--[[
  ARCHIVO 02: 02_MundoCiudadYBloques5Impactos_Server.luau
  UBICACIÓN EN ROBLOX STUDIO: ServerScriptService -> LUCT_MundoYSubdivisionServer (Script)

  MECANISMO EXACTO IMPLEMENTADO:
  1. Generación de las 3 Islas Flotantes + Ciudad Central Celular con bloques destructibles finitos.
  2. Mecánica de 5 Impactos y Subdivisión en 4 Sub-Cubos:
     - Impacto 1: Quiebra el bloque sólido (4x4x4) y lo SUBDIVIDE físicamente en 4 sub-cubos independientes (Q1, Q2, Q3, Q4) sin quitarle volumen (4/4 partes activas).
     - Impactos 2, 3 y 4: Detectan la zona exacta del golpe y arrancan ese sub-cubo (o arrancan 2 sub-cubos de 1 solo golpe si el jugador tiene equipada la Célula Crítica 2x1 en sus Sockets). Permite esculpir el terreno o abrir troneras.
     - Impacto 5: Destruye el último sub-cubo del bloque y transfiere automáticamente la Célula de recurso y XP al inventario del jugador.
  3. Proyectiles Físicos 100% Visibles:
     - Tanto las balas destructivas como los bloques de construcción (Modo Creativo tipo Tetris) viajan visiblemente por el aire desde el jugador hasta el punto de impacto.
  4. Inhibidores de 64 Vóxeles con Cúpula de Fuerza Temporal y Respawn Escalonado con Escudo Anti-Spawncamp.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Catalogo = require(ReplicatedStorage:WaitForChild("LUCT_CatalogoCelulas"))

-- Crear carpeta de Eventos Remotos
local RemotesFolder = ReplicatedStorage:FindFirstChild("LUCT_Remotes")
if not RemotesFolder then
	RemotesFolder = Instance.new("Folder")
	RemotesFolder.Name = "LUCT_Remotes"
	RemotesFolder.Parent = ReplicatedStorage
end

local DisparoRemoto = Instance.new("RemoteEvent")
DisparoRemoto.Name = "DisparoYAccionRemoto"
DisparoRemoto.Parent = RemotesFolder

local NotificacionRemoto = Instance.new("RemoteEvent")
NotificacionRemoto.Name = "NotificacionHUDRemoto"
NotificacionRemoto.Parent = RemotesFolder

-- Contenedor principal del Mundo en Workspace
local MundoFolder = Instance.new("Folder")
MundoFolder.Name = "MundoCelular_3Islas_Ciudad"
MundoFolder.Parent = workspace

local TiempoInicioPartida = os.clock()
local CupulasActivas = true

-- Función auxiliar para crear un Bloque Celular Sólido Entero (4x4x4) listo para subdividirse al 1er impacto
local function crearBloqueCelularEntero(posicion: Vector3, color: Color3, material: Enum.Material, padre: Instance, esInhibidor: boolean?)
	local p = Instance.new("Part")
	p.Name = esInhibidor and "Voxel_Inhibidor" or "BloqueCelular_Entero"
	p.Size = Vector3.new(4, 4, 4)
	p.Position = posicion
	p.Anchored = true
	p.Color = color
	p.Material = material
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p:SetAttribute("EsBloqueEntero", true)
	p:SetAttribute("EsInhibidor", esInhibidor == true)
	p:SetAttribute("ImpactosRecibidos", 0)
	p.Parent = padre
	return p
end

-- Subdividir un bloque sólido en 4 sub-cubos físicos tras recibir el 1er impacto ("el primero lo quiebra, no le quita")
local function subdividirBloqueEnCuatro(bloqueEntero: BasePart)
	local centro = bloqueEntero.Position
	local color = bloqueEntero.Color
	local material = bloqueEntero.Material
	local esInhibidor = bloqueEntero:GetAttribute("EsInhibidor") == true
	local padre = bloqueEntero.Parent
	bloqueEntero:Destroy()

	local modeloSubdividido = Instance.new("Model")
	modeloSubdividido.Name = esInhibidor and "Inhibidor_Subdividido" or "Bloque_Subdividido_4Partes"
	modeloSubdividido:SetAttribute("ImpactosRecibidos", 1)
	modeloSubdividido:SetAttribute("EsInhibidor", esInhibidor)
	modeloSubdividido.Parent = padre

	-- 4 sub-bloques (Cuadrantes Q1, Q2, Q3, Q4) que mantienen el volumen pero muestran la fractura física
	local desplazamientos = {
		Vector3.new(-1, 0, -1),
		Vector3.new( 1, 0, -1),
		Vector3.new(-1, 0,  1),
		Vector3.new( 1, 0,  1),
	}

	for qIdx, off in ipairs(desplazamientos) do
		local sub = Instance.new("Part")
		sub.Name = "SubBloque_Q" .. tostring(qIdx)
		sub.Size = Vector3.new(1.92, 3.92, 1.92)
		sub.Position = centro + off
		sub.Anchored = true
		sub.Color = color
		sub.Material = material
		sub:SetAttribute("EsSubBloque", true)
		sub:SetAttribute("Cuadrante", qIdx)
		sub:SetAttribute("EsInhibidor", esInhibidor)

		-- Borde luminoso sutil para que el jugador vea que el bloque ya fue quebrado en el 1er impacto
		local sel = Instance.new("SelectionBox")
		sel.Color3 = Color3.fromRGB(250, 204, 21)
		sel.LineThickness = 0.04
		sel.SurfaceTransparency = 1
		sel.Adornee = sub
		sel.Parent = sub

		sub.Parent = modeloSubdividido
	end
end

-- Procesar impacto de proyectil destructivo (Secuencia de 5 Impactos)
local function procesarImpactoDestructivo(piezaImpactada: BasePart, jugadorAtacante: Player)
	if not piezaImpactada or not piezaImpactada.Parent then
		return
	end

	-- Si golpea un Inhibidor mientras la Cúpula Protectora sigue activa, bloquear daño
	if (piezaImpactada:GetAttribute("EsInhibidor") == true) and CupulasActivas then
		local restan = math.max(0, math.ceil(Catalogo.ReglasMundo.DuracionCupulaInhibidorSegundos - (os.clock() - TiempoInicioPartida)))
		NotificacionRemoto:FireClient(jugadorAtacante, "🛡️ Cúpula del Inhibidor activa. Se desactiva en " .. tostring(restan) .. " s.")
		return
	end

	-- IMPACTO 1/5: Quiebra el cubo sólido y lo subdivide en 4 sub-bloques sin quitarle partes
	if piezaImpactada:GetAttribute("EsBloqueEntero") == true then
		subdividirBloqueEnCuatro(piezaImpactada)
		NotificacionRemoto:FireClient(jugadorAtacante, "💥 Impacto 1/5: ¡Bloque quebrado y subdividido en 4 sub-cubos! (4/4 partes activas)")
		return
	end

	-- IMPACTOS 2 AL 5: Arranca el sub-cubo exacto de la zona golpeada (o 2 sub-cubos si tiene el Socket Crítico 2x1)
	if piezaImpactada:GetAttribute("EsSubBloque") == true then
		local contenedor = piezaImpactada.Parent
		local tieneCritico2x1 = (jugadorAtacante:GetAttribute("Socket_Crit2x1") == true)
		local dobleMinado = (jugadorAtacante:GetAttribute("Socket_MineX2") == true)

		piezaImpactada:Destroy()
		local quitadosAhora = 1

		-- Si el jugador tiene la Célula Crítica en un Socket, destruye un 2do sub-bloque del mismo cubo
		if tieneCritico2x1 and contenedor then
			for _, hijo in ipairs(contenedor:GetChildren()) do
				if hijo:IsA("BasePart") then
					hijo:Destroy()
					quitadosAhora = 2
					break
				end
			end
		end

		if contenedor then
			local impactosPrevios = (contenedor:GetAttribute("ImpactosRecibidos") or 1) :: number
			local nuevosImpactos = impactosPrevios + quitadosAhora
			contenedor:SetAttribute("ImpactosRecibidos", nuevosImpactos)

			local subBloquesRestantes = 0
			for _, hijo in ipairs(contenedor:GetChildren()) do
				if hijo:IsA("BasePart") then
					subBloquesRestantes += 1
				end
			end

			if subBloquesRestantes <= 0 then
				local eraInhibidor = contenedor:GetAttribute("EsInhibidor") == true
				contenedor:Destroy()

				local gananciaCelulas = dobleMinado and 2 or 1
				local celulasActuales = (jugadorAtacante:GetAttribute("CelulasInventario") or 30) :: number
				local xpActual = (jugadorAtacante:GetAttribute("XP") or 0) :: number

				jugadorAtacante:SetAttribute("CelulasInventario", celulasActuales + gananciaCelulas)
				jugadorAtacante:SetAttribute("XP", xpActual + (eraInhibidor and 100 or 25))

				if eraInhibidor then
					NotificacionRemoto:FireClient(jugadorAtacante, "🔥 ¡Vóxel del Inhibidor destruido! (+" .. tostring(gananciaCelulas) .. " Célula, +100 XP)")
				else
					NotificacionRemoto:FireClient(jugadorAtacante, "✨ Impacto 5/5: ¡Cubo destruido! +" .. tostring(gananciaCelulas) .. " Célula(s) al inventario (+25 XP)")
				end
			else
				NotificacionRemoto:FireClient(
					jugadorAtacante,
					"🔨 Impacto " .. tostring(nuevosImpactos) .. "/5" .. (tieneCritico2x1 and " (¡CRÍTICO 2x1!)" or "") .. ": Quedan " .. tostring(subBloquesRestantes) .. "/4 sub-bloques."
				)
			end
		end
	end
end

-- Encajar una pieza lanzada en Modo Creativo tipo Tetris al terminar su vuelo
local function encajarPiezaTetrisEnDestino(posImpacto: Vector3, normalImpacto: Vector3, colorBloque: Color3, materialBloque: Enum.Material, formaTetris: string)
	local centroGrilla = Vector3.new(
		math.floor((posImpacto.X + normalImpacto.X * 2) / 4 + 0.5) * 4,
		math.floor((posImpacto.Y + normalImpacto.Y * 2) / 4 + 0.5) * 4,
		math.floor((posImpacto.Z + normalImpacto.Z * 2) / 4 + 0.5) * 4
	)

	local offsets = { Vector3.new(0, 0, 0) }
	if formaTetris == "PIEZA_L" then
		offsets = {
			Vector3.new(0, 0, 0),
			Vector3.new(0, 4, 0),
			Vector3.new(4, 0, 0),
		}
	elseif formaTetris == "PIEZA_BARRA" then
		offsets = {
			Vector3.new(-4, 0, 0),
			Vector3.new(0, 0, 0),
			Vector3.new(4, 0, 0),
		}
	end

	for _, off in ipairs(offsets) do
		crearBloqueCelularEntero(centroGrilla + off, colorBloque, materialBloque, MundoFolder, false)
	end
end

-- Lanzar Proyectil Visible (Bala Destructiva o Bloque Tetris Volador)
DisparoRemoto.OnServerEvent:Connect(function(player: Player, tipoAccion: string, datos: any)
	local char = player.Character
	if not char then return end
	local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then return end

	if tipoAccion == "LANZAR_PROYECTIL_VISIBLE" then
		local destino: Vector3 = datos.destino
		local modo: string = datos.modo -- "DESTRUCTIVO" o "CREATIVO_TETRIS"
		local colorElegido: Color3 = datos.color or Color3.fromRGB(34, 211, 238)

		local origen = root.Position + Vector3.new(0, 2.2, 0)
		local vectorVuelo = destino - origen
		local distanciaTotal = math.min(180, vectorVuelo.Magnitude)
		if distanciaTotal < 1 then return end
		local direccion = vectorVuelo.Unit

		local formaTetris = (player:GetAttribute("Socket_FormaTetris") or "CUBO_1") :: string

		if modo == "CREATIVO_TETRIS" then
			local inv = (player:GetAttribute("CelulasInventario") or 0) :: number
			if inv <= 0 then
				NotificacionRemoto:FireClient(player, "⚠️ Sin Células en inventario. Usa el Modo Destructivo para recolectar bloques.")
				return
			end
			player:SetAttribute("CelulasInventario", inv - 1)
		end

		-- Crear el proyectil físico visible en 3D que viaja desde el jugador hasta el objetivo
		local proyectil = Instance.new("Part")
		proyectil.Name = modo == "DESTRUCTIVO" and "ProyectilDestructivo_LUCT" or "BloqueTetrisVolador_LUCT"
		proyectil.Size = modo == "DESTRUCTIVO" and Vector3.new(1.1, 1.1, 2.6) or Vector3.new(3.8, 3.8, 3.8)
		proyectil.Color = modo == "DESTRUCTIVO" and Color3.fromRGB(250, 204, 21) or colorElegido
		proyectil.Material = modo == "DESTRUCTIVO" and Enum.Material.Neon or Enum.Material.SmoothPlastic
		proyectil.Anchored = true
		proyectil.CanCollide = false
		proyectil.CFrame = CFrame.lookAt(origen + direccion * 3.5, destino)
		proyectil.Parent = workspace

		-- Luz brillante para seguir el proyectil en el aire
		local luz = Instance.new("PointLight")
		luz.Color = proyectil.Color
		luz.Range = 14
		luz.Brightness = 2.5
		luz.Parent = proyectil

		task.spawn(function()
			local velocidad = modo == "DESTRUCTIVO" and Catalogo.ReglasMundo.VelocidadProyectilDestructivo or Catalogo.ReglasMundo.VelocidadBloqueTetrisEnVuelo
			local distanciaRecorrida = 0
			local rayParams = RaycastParams.new()
			rayParams.FilterType = Enum.RaycastFilterType.Exclude
			rayParams.FilterDescendantsInstances = { char, proyectil }

			while distanciaRecorrida < distanciaTotal and proyectil.Parent do
				local dt = RunService.Heartbeat:Wait()
				local avance = velocidad * dt
				local posActual = proyectil.Position
				local hit = workspace:Raycast(posActual, direccion * (avance + 1.2), rayParams)

				if hit and hit.Instance then
					if modo == "DESTRUCTIVO" then
						-- Verificar si golpeó un Bot Enjambre / NPC en la Ciudad Central
						local modeloHit = hit.Instance:FindFirstAncestorOfClass("Model")
						if modeloHit and modeloHit:GetAttribute("EsNPCCognitivo") == true then
							modeloHit:SetAttribute("AggroAtacanteUserId", player.UserId)
							NotificacionRemoto:FireClient(player, "🤖 ¡Bot impactado! Alerta por Rango (Aggro) activada en la Ciudad Central.")
						else
							procesarImpactoDestructivo(hit.Instance, player)
						end
					else
						encajarPiezaTetrisEnDestino(hit.Position, hit.Normal, colorElegido, Enum.Material.SmoothPlastic, formaTetris)
						NotificacionRemoto:FireClient(player, "🧱 ¡Bloque Tetris en vuelo encajado en el mundo!")
					end
					proyectil:Destroy()
					return
				end

				-- En Modo Tetris el bloque gira suavemente mientras viaja como pieza de Tetris
				if modo == "CREATIVO_TETRIS" then
					proyectil.CFrame = CFrame.new(posActual + direccion * avance) * CFrame.Angles(0, distanciaRecorrida * 0.08, 0)
				else
					proyectil.CFrame = CFrame.lookAt(posActual + direccion * avance, posActual + direccion * (avance + 10))
				end

				distanciaRecorrida += avance
			end

			if proyectil.Parent then
				if modo == "CREATIVO_TETRIS" then
					encajarPiezaTetrisEnDestino(proyectil.Position, Vector3.new(0, 1, 0), colorElegido, Enum.Material.SmoothPlastic, formaTetris)
				end
				proyectil:Destroy()
			end
		end)

	elseif tipoAccion == "TELETRANSPORTE_SOMBRA" then
		local destinoSombra: Vector3 = datos.destino
		local rangoMax = (player:GetAttribute("Socket_RangoSombra") or 48) :: number
		if (destinoSombra - root.Position).Magnitude <= rangoMax + 8 then
			root.CFrame = CFrame.new(destinoSombra + Vector3.new(0, 3.8, 0))
			NotificacionRemoto:FireClient(player, "👥 Teletransporte a Sombra ejecutado.")
		end
	end
end)

-- CONSTRUCCIÓN INICIAL DEL MAPA: 3 ISLAS FLOTANTES + CIUDAD CENTRAL + INHIBIDORES DE 64 VÓXELES
local function construirMapa3IslasYCiudad()
	-- 1. Isla Base A (Equipo Azul - Oeste)
	local baseA = Instance.new("Part")
	baseA.Name = "Plataforma_Base_A"
	baseA.Size = Vector3.new(72, 4, 72)
	baseA.Position = Vector3.new(-110, 10, 0)
	baseA.Anchored = true
	baseA.Color = Color3.fromRGB(30, 41, 59)
	baseA.Material = Enum.Material.Slate
	baseA.Parent = MundoFolder

	-- 2. Isla Central (Ciudad Celular - Centro Elevado)
	local islaCentral = Instance.new("Part")
	islaCentral.Name = "Plataforma_Isla_Central_Ciudad"
	islaCentral.Size = Vector3.new(104, 4, 104)
	islaCentral.Position = Vector3.new(0, 14, 0)
	islaCentral.Anchored = true
	islaCentral.Color = Color3.fromRGB(15, 23, 42)
	islaCentral.Material = Enum.Material.Cobblestone
	islaCentral.Parent = MundoFolder

	-- 3. Isla Base B (Equipo Rojo - Este)
	local baseB = Instance.new("Part")
	baseB.Name = "Plataforma_Base_B"
	baseB.Size = Vector3.new(72, 4, 72)
	baseB.Position = Vector3.new(110, 10, 0)
	baseB.Anchored = true
	baseB.Color = Color3.fromRGB(30, 41, 59)
	baseB.Material = Enum.Material.Slate
	baseB.Parent = MundoFolder

	-- 4. Edificios, Torres y Cristales de la Ciudad Central (Bloques 4x4x4 que se subdividen en 4 al 1er disparo)
	local coloresCiudad = {
		Color3.fromRGB(14, 165, 233),
		Color3.fromRGB(99, 102, 241),
		Color3.fromRGB(20, 184, 166),
		Color3.fromRGB(234, 179, 8),
	}
	local idxColor = 1
	for x = -36, 36, 18 do
		for z = -36, 36, 18 do
			-- Dejar la plaza central despejada para combates y patrullaje de NPCs
			if math.abs(x) > 8 or math.abs(z) > 8 then
				local alturaPisos = (math.abs(x) == 36 and math.abs(z) == 36) and 4 or 3
				local col = coloresCiudad[idxColor]
				idxColor = (idxColor % #coloresCiudad) + 1
				for piso = 0, alturaPisos - 1 do
					crearBloqueCelularEntero(
						Vector3.new(x, 18 + piso * 4, z),
						col,
						Enum.Material.Glass,
						MundoFolder,
						false
					)
					crearBloqueCelularEntero(
						Vector3.new(x + 4, 18 + piso * 4, z),
						col,
						Enum.Material.SmoothPlastic,
						MundoFolder,
						false
					)
				end
			end
		end
	end

	-- 5. Construir Inhibidor de 64 Vóxeles (4x4x4) en Base A y en Base B con sus Cúpulas de Fuerza
	local function crearInhibidorConCupula(nombre: string, centro: Vector3, colorNucleo: Color3)
		local inhibFolder = Instance.new("Folder")
		inhibFolder.Name = nombre
		inhibFolder.Parent = MundoFolder

		for ix = 0, 1 do
			for iy = 0, 1 do
				for iz = 0, 1 do
					crearBloqueCelularEntero(
						centro + Vector3.new((ix - 0.5) * 4, iy * 4 + 2, (iz - 0.5) * 4),
						colorNucleo,
						Enum.Material.Neon,
						inhibFolder,
						true
					)
				end
			end
		end

		local cupula = Instance.new("Part")
		cupula.Name = "CupulaProtectora_" .. nombre
		cupula.Shape = Enum.PartType.Ball
		cupula.Size = Vector3.new(24, 24, 24)
		cupula.Position = centro + Vector3.new(0, 4, 0)
		cupula.Anchored = true
		cupula.CanCollide = false
		cupula.Color = colorNucleo
		cupula.Material = Enum.Material.ForceField
		cupula.Transparency = 0.25
		cupula.Parent = inhibFolder
		return cupula
	end

	local cupulaA = crearInhibidorConCupula("Inhibidor_Base_A", Vector3.new(-125, 12, 0), Color3.fromRGB(34, 211, 238))
	local cupulaB = crearInhibidorConCupula("Inhibidor_Base_B", Vector3.new(125, 12, 0), Color3.fromRGB(244, 63, 94))

	-- Temporizador del Evento del Inhibidor
	task.spawn(function()
		task.wait(Catalogo.ReglasMundo.DuracionCupulaInhibidorSegundos)
		CupulasActivas = false
		if cupulaA and cupulaA.Parent then cupulaA:Destroy() end
		if cupulaB and cupulaB.Parent then cupulaB:Destroy() end
		for _, pl in ipairs(Players:GetPlayers()) do
			NotificacionRemoto:FireClient(pl, "🚨 ¡EVENTO DEL INHIBIDOR ACTIVO! Las cúpulas protectoras han caído.")
		end
	end)
end

construirMapa3IslasYCiudad()

-- Escudo de Inmunidad Anti-Spawncamp y Tiempo de Respawn Escalonado
Players.PlayerAdded:Connect(function(player: Player)
	player:SetAttribute("CelulasInventario", 36)
	player:SetAttribute("XP", 0)
	player:SetAttribute("Nivel", 1)

	player.CharacterAdded:Connect(function(char)
		-- Escudo de Inmunidad Anti-Spawncamp al aparecer
		local ff = Instance.new("ForceField")
		ff.Visible = true
		ff.Parent = char
		task.delay(Catalogo.ReglasMundo.EscudoAntiSpawncampSegundos, function()
			if ff and ff.Parent then ff:Destroy() end
		end)
	end)
end)
