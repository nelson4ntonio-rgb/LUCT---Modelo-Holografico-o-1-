--!strict
--[[
  ARCHIVO 03: 03_NPCsCognitivosCiudad_Server.luau
  UBICACIÓN EN ROBLOX STUDIO: ServerScriptService -> LUCT_NPCsCognitivosServer (Script)

  LÓGICA COGNITIVA LUCT EN LOS NPCs DE LA CIUDAD CENTRAL:
  1. Despliega NPCs y Bots Enjambre en la Isla Central (Ciudad Celular).
  2. Cada NPC opera bajo el ciclo modular mod 7 (pasos 1 a 5: desplazamiento discreto por las calles;
     paso 6: auditoría espacial de amenaza/obstáculo; paso 7 -> 0: cierre y reinicio).
  3. Regla de Alerta por Rango (Aggro Grupal): Si un jugador impacta a un bot individual,
     todos los NPCs dentro de un radio de 38 studs cambian su estado cognitivo a AGGRO_ENJAMBRE
     y avanzan en grupo hacia el atacante.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Catalogo = require(ReplicatedStorage:WaitForChild("LUCT_CatalogoCelulas"))

local NPCFolder = Instance.new("Folder")
NPCFolder.Name = "NPCs_Cognitivos_Ciudad"
NPCFolder.Parent = workspace

local listaNPCs: { Model } = {}

local function crearNPCCognitivo(indice: number, posInicial: Vector3)
	local npc = Instance.new("Model")
	npc.Name = string.format("NPC_Celular_%02d", indice)
	npc:SetAttribute("EsNPCCognitivo", true)
	npc:SetAttribute("CicloMod7", (indice % 7) + 1)
	npc:SetAttribute("PesoMod9", ((indice * 3) % 9) + 1)
	npc:SetAttribute("AggroAtacanteUserId", 0)

	local torso = Instance.new("Part")
	torso.Name = "HumanoidRootPart"
	torso.Size = Vector3.new(2.2, 3.2, 1.4)
	torso.Position = posInicial
	torso.Anchored = true
	torso.Color = Color3.fromRGB(16, 185, 129)
	torso.Material = Enum.Material.Neon
	torso.Parent = npc

	local cabeza = Instance.new("Part")
	cabeza.Name = "Head"
	cabeza.Size = Vector3.new(1.6, 1.6, 1.6)
	cabeza.Position = posInicial + Vector3.new(0, 2.5, 0)
	cabeza.Anchored = true
	cabeza.Color = Color3.fromRGB(34, 211, 238)
	cabeza.Material = Enum.Material.SmoothPlastic
	cabeza.Parent = npc

	-- Etiqueta Cognitiva Flotante sobre la cabeza del NPC
	local bb = Instance.new("BillboardGui")
	bb.Name = "HUD_Cognitivo"
	bb.Size = UDim2.new(0, 220, 0, 50)
	bb.StudsOffset = Vector3.new(0, 3.2, 0)
	bb.AlwaysOnTop = true
	bb.Adornee = cabeza
	bb.Parent = cabeza

	local texto = Instance.new("TextLabel")
	texto.Name = "EtiquetaPensamiento"
	texto.Size = UDim2.new(1, 0, 1, 0)
	texto.BackgroundTransparency = 0.25
	texto.BackgroundColor3 = Color3.fromRGB(2, 6, 23)
	texto.TextColor3 = Color3.fromRGB(110, 231, 183)
	texto.Font = Enum.Font.Code
	texto.TextSize = 12
	texto.TextWrapped = true
	texto.Text = string.format("[%s]\nCiclo 1/7: Patrullando Ciudad", npc.Name)
	texto.Parent = bb

	npc.PrimaryPart = torso
	npc.Parent = NPCFolder
	table.insert(listaNPCs, npc)
end

-- Crear 8 NPCs Cognitivos distribuidos en las calles de la Isla Central
local puntosPatrulla = {
	Vector3.new(-24, 18, -12),
	Vector3.new( 24, 18, -12),
	Vector3.new(-24, 18,  12),
	Vector3.new( 24, 18,  12),
	Vector3.new(  0, 18, -26),
	Vector3.new(  0, 18,  26),
	Vector3.new(-14, 18,   0),
	Vector3.new( 14, 18,   0),
}

for i, pt in ipairs(puntosPatrulla) do
	crearNPCCognitivo(i, pt)
end

-- Reloj Cognitivo Descentralizado (Evalúa el ciclo mod 7 y propaga la Alerta por Rango Aggro)
task.spawn(function()
	local radioAggroCuadrado = Catalogo.ReglasMundo.RadioAggroBotsEnjambreStuds * Catalogo.ReglasMundo.RadioAggroBotsEnjambreStuds

	while true do
		task.wait(0.45)

		-- 1. Propagación de Aggro por Rango: si un NPC fue atacado, alerta a sus vecinos dentro de 38 studs
		for _, npcA in ipairs(listaNPCs) do
			local atacanteId = (npcA:GetAttribute("AggroAtacanteUserId") or 0) :: number
			if atacanteId ~= 0 and npcA.PrimaryPart then
				local posA = npcA.PrimaryPart.Position
				for _, npcB in ipairs(listaNPCs) do
					if npcB ~= npcA and npcB.PrimaryPart and ((npcB:GetAttribute("AggroAtacanteUserId") or 0) == 0) then
						local delta = npcB.PrimaryPart.Position - posA
						local distSq = delta.X * delta.X + delta.Z * delta.Z
						if distSq <= radioAggroCuadrado then
							npcB:SetAttribute("AggroAtacanteUserId", atacanteId)
						end
					end
				end
			end
		end

		-- 2. Paso de Movimiento y Cognición mod 7 de cada NPC
		for idx, npc in ipairs(listaNPCs) do
			local root = npc.PrimaryPart
			local head = npc:FindFirstChild("Head") :: BasePart?
			if root and head then
				local pasoActual = ((npc:GetAttribute("CicloMod7") or 1) :: number)
				local siguientePaso = (pasoActual % 7) + 1
				npc:SetAttribute("CicloMod7", siguientePaso)

				local atacanteId = (npc:GetAttribute("AggroAtacanteUserId") or 0) :: number
				local jugadorObjetivo = atacanteId ~= 0 and Players:GetPlayerByUserId(atacanteId) or nil
				local nuevaPos = root.Position
				local estadoTexto = ""

				if jugadorObjetivo and jugadorObjetivo.Character and jugadorObjetivo.Character:FindFirstChild("HumanoidRootPart") then
					local posJugador = (jugadorObjetivo.Character.HumanoidRootPart :: BasePart).Position
					local dir = (Vector3.new(posJugador.X, root.Position.Y, posJugador.Z) - root.Position)
					if dir.Magnitude > 4 then
						nuevaPos = root.Position + dir.Unit * 2.8
					end
					root.Color = Color3.fromRGB(244, 63, 94)
					estadoTexto = string.format("⚠️ [AGGRO ENJAMBRE %d/7]\nConvergiendo hacia %s", siguientePaso, jugadorObjetivo.Name)
				else
					root.Color = Color3.fromRGB(16, 185, 129)
					-- En el paso 6 (pico de ordenamiento mod 7), el NPC gira y audita su cuadra urbana
					local angulo = (os.clock() * 0.9) + idx * 1.1
					local desplazamiento = (siguientePaso == 6) and Vector3.new(0, 0, 0) or Vector3.new(math.cos(angulo) * 2.0, 0, math.sin(angulo) * 2.0)
					local tentativa = root.Position + desplazamiento
					-- Mantener dentro de la Isla Central Ciudad (-44 a 44 en X y Z)
					nuevaPos = Vector3.new(
						math.clamp(tentativa.X, -44, 44),
						18,
						math.clamp(tentativa.Z, -44, 44)
					)
					estadoTexto = (siguientePaso == 6)
						and string.format("[%s | Paso 6/7]\n🔍 Auditando Matriz Urbana O(1)", npc.Name)
						or string.format("[%s | Paso %d/7]\n🏙️ Patrullando Ciudad Central", npc.Name, siguientePaso)
				end

				root.Position = nuevaPos
				head.Position = nuevaPos + Vector3.new(0, 2.5, 0)

				local gui = head:FindFirstChild("HUD_Cognitivo")
				if gui then
					local lbl = gui:FindFirstChild("EtiquetaPensamiento") :: TextLabel?
					if lbl then
						lbl.Text = estadoTexto
						lbl.TextColor3 = (atacanteId ~= 0) and Color3.fromRGB(253, 164, 175) or Color3.fromRGB(110, 231, 183)
					end
				end
			end
		end
	end
end)
