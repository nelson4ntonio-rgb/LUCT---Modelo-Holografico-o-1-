--!strict
--[[
  ARCHIVO 04: 04_Forja3DVolumetricaYSockets_Server.luau
  UBICACIÓN EN ROBLOX STUDIO: ServerScriptService -> LUCT_Forja3DServer (Script)

  MECANISMO DE FORJA 3D VOLUMÉTRICA + 3 SOCKETS + PERSISTENCIA ENTRE SESIONES:
  1. Recibe la matriz píxel por píxel de las 3 Capas de Volumen (Capa 1 Base, Capa 2 Media, Capa 3 Relieve Exterior)
     esculpida sobre cualquiera de las 6 Células Útero del avatar (Cabeza, Torso, Brazos, Piernas).
  2. Instancia los vóxeles físicos en 3D con el Color, Material de Roblox y Aura Luminosa (ParticleEmitter)
     y los suelda (WeldConstraint con Massless=true) a la extremidad real del jugador en el mundo 3D.
  3. Evalúa los 3 Sockets de Células de Poder asignados al ítem y activa las habilidades en el jugador:
     - Crítico de 2 Sub-Bloques en 1 Golpe (Socket_Crit2x1)
     - Reducción de Recarga del Dash -35% (Socket_CooldownDash)
     - Alcance de Sombra de Teletransporte +45% (Socket_RangoSombra)
     - Lanzador Tetris en L o Barra de 3 bloques (Socket_FormaTetris)
     - Doble Célula al 5° Impacto (Socket_MineX2)
  4. Guarda y carga automáticamente el inventario del jugador en DataStoreService para persistencia entre sesiones.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")

local Catalogo = require(ReplicatedStorage:WaitForChild("LUCT_CatalogoCelulas"))
local RemotesFolder = ReplicatedStorage:WaitForChild("LUCT_Remotes")

local ForjaRemoto = Instance.new("RemoteEvent")
ForjaRemoto.Name = "ForjaInventarioRemoto"
ForjaRemoto.Parent = RemotesFolder

-- Intentar conectar DataStoreService de forma segura (no lanza error si API Services aún no está activo en Studio)
local okStore, InventarioStore = pcall(function()
	return DataStoreService:GetDataStore("LUCT_ForjaVolumetrica_Inventario_v2")
end)

local MemoriaSesionRespaldo: { [number]: string } = {}

-- Soldar físicamente en 3D una pieza de armadura volumétrica (3 capas) sobre la Célula Útero del Avatar
local function equiparArmadura3DEnPersonaje(player: Player, datosPieza: any)
	local char = player.Character
	if not char then return end

	local limbKey: string = datosPieza.limb or "CABEZA"
	local infoUtero = Catalogo.CelulasUtero[limbKey] or Catalogo.CelulasUtero.CABEZA

	-- Buscar la extremidad en avatar R15 o R6
	local parteAncla = (char:FindFirstChild(infoUtero.R15Part) or char:FindFirstChild(infoUtero.R6Part)) :: BasePart?
	if not parteAncla then return end

	-- Limpiar armadura previa en esa misma Célula Útero
	local nombreContenedor = "ArmaduraLUCT_" .. limbKey
	local previo = char:FindFirstChild(nombreContenedor)
	if previo then previo:Destroy() end

	local modeloArmadura = Instance.new("Model")
	modeloArmadura.Name = nombreContenedor
	modeloArmadura.Parent = char

	local escala = infoUtero.EscalaVoxel
	local radioBase = infoUtero.RadioBase
	local voxeles = datosPieza.voxels or {}

	for _, vx in ipairs(voxeles) do
		local capa = (vx.layer or 0) :: number -- 0 = Capa 1, 1 = Capa 2, 2 = Capa 3
		local fila = (vx.row or 3) :: number   -- 0..7
		local col = (vx.col or 3) :: number    -- 0..7
		local cara = (vx.face or "NORTE") :: string

		-- Coordenadas locales píxel por píxel con relieve real por capa
		local offsetX = (col - 3.5) * escala
		local offsetY = (3.5 - fila) * escala
		local profundidadZ = radioBase + (capa * escala)

		local rotacionCara = CFrame.Angles(0, 0, 0)
		if cara == "ESTE" then
			rotacionCara = CFrame.Angles(0, math.rad(90), 0)
		elseif cara == "SUR" then
			rotacionCara = CFrame.Angles(0, math.rad(180), 0)
		elseif cara == "OESTE" then
			rotacionCara = CFrame.Angles(0, math.rad(270), 0)
		end

		local voxelPart = Instance.new("Part")
		voxelPart.Name = string.format("Voxel_C%d_%d_%d", capa + 1, fila, col)
		voxelPart.Size = Vector3.new(escala, escala, escala)
		voxelPart.Massless = true
		voxelPart.CanCollide = false
		voxelPart.Anchored = false

		-- Aplicar color y material del Mercado Simulado
		local matInfo = Catalogo.ColoresYMateriales[1]
		for _, m in ipairs(Catalogo.ColoresYMateriales) do
			if m.Id == vx.materialId then
				matInfo = m
				break
			end
		end
		voxelPart.Color = matInfo.Color
		voxelPart.Material = matInfo.Material

		voxelPart.CFrame = parteAncla.CFrame * rotacionCara * CFrame.new(offsetX, offsetY, -profundidadZ)
		voxelPart.Parent = modeloArmadura

		local weld = Instance.new("WeldConstraint")
		weld.Part0 = parteAncla
		weld.Part1 = voxelPart
		weld.Parent = voxelPart
	end

	-- Aplicar Aura Luminosa 3D si la pieza tiene Aura seleccionada
	local auraKey: string = datosPieza.aura or "NINGUNA"
	local auraInfo = Catalogo.AurasLuminosas[auraKey]
	if auraInfo and auraInfo.Activa then
		local emisor = Instance.new("ParticleEmitter")
		emisor.Name = "AuraLuminosa_LUCT"
		emisor.Color = ColorSequence.new(auraInfo.Color)
		emisor.LightEmission = 0.85
		emisor.Size = NumberSequence.new({
			NumberSequenceKeypoint.new(0, 0.35),
			NumberSequenceKeypoint.new(1, 0),
		})
		emisor.Lifetime = NumberRange.new(0.6, 1.2)
		emisor.Rate = auraInfo.Rate
		emisor.Speed = NumberRange.new(1.5, 3.0)
		emisor.SpreadAngle = Vector2.new(180, 180)
		emisor.Parent = parteAncla
	end

	-- Evaluar los 3 Sockets de Células de Poder asignados al ítem
	local sockets: { string } = datosPieza.sockets or {}
	local tieneCrit2x1 = false
	local multDash = 1.0
	local multSombra = 1.0
	local formaTetris = "CUBO_1"
	local tieneMineX2 = false

	for _, socId in ipairs(sockets) do
		if socId == "CEL_CRIT_2X1" then tieneCrit2x1 = true end
		if socId == "CEL_DASH_FAST" then multDash = 0.65 end
		if socId == "CEL_SHADOW_FAR" then multSombra = 1.45 end
		if socId == "CEL_TETRIS_L" then formaTetris = "PIEZA_L" end
		if socId == "CEL_TETRIS_BARRA" then formaTetris = "PIEZA_BARRA" end
		if socId == "CEL_MINE_X2" then tieneMineX2 = true end
	end

	player:SetAttribute("Socket_Crit2x1", tieneCrit2x1)
	player:SetAttribute("Socket_CooldownDash", NumberSequence and (2.0 * multDash) or 1.3)
	player:SetAttribute("Socket_RangoSombra", 45 * multSombra)
	player:SetAttribute("Socket_FormaTetris", formaTetris)
	player:SetAttribute("Socket_MineX2", tieneMineX2)
end

-- Eventos de Guardado Persistente y Equipamiento desde la Forja 3D del Cliente
ForjaRemoto.OnServerEvent:Connect(function(player: Player, accion: string, payload: any)
	if accion == "GUARDAR_Y_EQUIPAR_PIEZA" then
		local pieza = payload.pieza
		local inventarioCompleto = payload.inventarioCompleto

		equiparArmadura3DEnPersonaje(player, pieza)

		local jsonStr = HttpService:JSONEncode(inventarioCompleto)
		MemoriaSesionRespaldo[player.UserId] = jsonStr
		player:SetAttribute("InventarioArmadurasJSON", jsonStr)

		if okStore and InventarioStore then
			task.spawn(function()
				pcall(function()
					InventarioStore:SetAsync("Jugador_" .. tostring(player.UserId), jsonStr)
				end)
			end)
		end
	elseif accion == "EQUIPAR_DESDE_INVENTARIO" then
		equiparArmadura3DEnPersonaje(player, payload.pieza)
	end
end)

-- Cargar el inventario guardado del jugador al entrar a la partida
Players.PlayerAdded:Connect(function(player: Player)
	local jsonCargado = MemoriaSesionRespaldo[player.UserId] or "[]"
	if okStore and InventarioStore then
		local exito, resultado = pcall(function()
			return InventarioStore:GetAsync("Jugador_" .. tostring(player.UserId))
		end)
		if exito and type(resultado) == "string" and #resultado > 2 then
			jsonCargado = resultado
		end
	end
	player:SetAttribute("InventarioArmadurasJSON", jsonCargado)

	-- Re-equipar automáticamente las piezas primarias cuando el jugador reaparece
	player.CharacterAdded:Connect(function()
		task.wait(0.5)
		local rawJson = (player:GetAttribute("InventarioArmadurasJSON") or "[]") :: string
		local okDecode, lista = pcall(function()
			return HttpService:JSONDecode(rawJson)
		end)
		if okDecode and type(lista) == "table" then
			for _, item in ipairs(lista) do
				if item.isPrimary == true then
					equiparArmadura3DEnPersonaje(player, item)
				end
			end
		end
	end)
end)
