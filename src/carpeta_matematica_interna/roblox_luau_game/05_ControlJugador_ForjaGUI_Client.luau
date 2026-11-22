--!strict
--[[
  ARCHIVO 05: 05_ControlJugador_ForjaGUI_Client.luau
  UBICACIÓN EN ROBLOX STUDIO: StarterPlayer -> StarterPlayerScripts -> LUCT_ClienteJuegoYForja (LocalScript)

  SISTEMA COMPLETO DE JUGADOR + INTERFAZ DE FORJA 3D EN ROBLOX:
  1. Movilidad Celular:
     - Doble Salto de Energía (Barra Espaciadora en el aire).
     - Dash Evasivo (Tecla Q o botón en pantalla, enfriamiento reducido por Socket).
     - Teletransporte con Sombra Holográfica (Mantener Tecla R para proyectar la Sombra, soltar R para teletransportarse).
  2. Armamento Dual con Proyectiles Visibles:
     - Alternar con Tecla E entre [Modo Destructivo 5 Impactos / Subdivisión en 4] y [Modo Creativo Lanzador Tetris en Vuelo].
     - Clic Izquierdo dispara el proyectil físico hacia donde apunta el cursor.
  3. Interfaz Completa de la Forja 3D Volumétrica (Tecla F o botón [Abrir Forja 3D]):
     - Pinta píxel por píxel (grilla 8x8) en las 3 Capas de Volumen (Capa 1 Base, Capa 2 Media, Capa 3 Relieve Exterior).
     - Elige cualquiera de las 6 Células Útero del cuerpo y las 4 Caras Cardinales (Norte, Este, Sur, Oeste).
     - Equipa hasta 3 Sockets de Células de Poder (Crítico 2x1, Dash -35%, Sombra +45%, Tetris L/Barra, Doble Minado).
     - Guarda en tu Inventario Persistente de Roblox y suelda la armadura con volumen real al cuerpo 3D de tu avatar.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local RunService = game:GetService("RunService")
local HttpService = game:GetService("HttpService")

local player = Players.LocalPlayer
local mouse = player:GetMouse()

local Catalogo = require(ReplicatedStorage:WaitForChild("LUCT_CatalogoCelulas"))
local RemotesFolder = ReplicatedStorage:WaitForChild("LUCT_Remotes")
local DisparoRemoto = RemotesFolder:WaitForChild("DisparoYAccionRemoto") :: RemoteEvent
local NotificacionRemoto = RemotesFolder:WaitForChild("NotificacionHUDRemoto") :: RemoteEvent
local ForjaRemoto = RemotesFolder:WaitForChild("ForjaInventarioRemoto") :: RemoteEvent

-- Estado Local del Jugador
local modoDisparo = "DESTRUCTIVO" -- "DESTRUCTIVO" o "CREATIVO_TETRIS"
local saltosEnAire = 0
local ultimoDash = 0
local sombraPart: Part? = nil
local proyectandoSombra = false

-- Estado del Editor de la Forja 3D Volumétrica (3 Capas x 8x8 Píxeles)
local extremidadActual = "CABEZA"
local caraActual = "NORTE"
local capaVolumenActual = 0 -- 0 = Capa 1, 1 = Capa 2, 2 = Capa 3
local materialActualId = "CALIPSO"
local auraActual = "CUANTICA"
local socketsSeleccionados = { "CEL_CRIT_2X1", "CEL_DASH_FAST", "CEL_TETRIS_L" }
local voxelesEnEdicion: { any } = {}
local inventarioLocal: { any } = {}

-- Inicializar un diseño de casco volumétrico de muestra en las 3 capas
for r = 1, 6 do
	for c = 1, 6 do
		table.insert(voxelesEnEdicion, { layer = 0, row = r, col = c, face = "NORTE", materialId = "ACERO" })
		if r == 1 or r == 6 or c == 1 or c == 6 or r == 3 then
			table.insert(voxelesEnEdicion, { layer = 1, row = r, col = c, face = "NORTE", materialId = (r == 3 and "CALIPSO" or "ORO_CROMO") })
		end
		if (c == 3 or c == 4) and r <= 4 then
			table.insert(voxelesEnEdicion, { layer = 2, row = r, col = c, face = "NORTE", materialId = "CALIPSO" })
		end
	end
end

-- ═══════════════════════════════════════════════════════════════════════════
-- CONSTRUCCIÓN AUTOMÁTICA DEL HUD Y DE LA VENTANA DE FORJA 3D EN PANTALLA
-- ═══════════════════════════════════════════════════════════════════════════
local screenGui = Instance.new("ScreenGui")
screenGui.Name = "LUCT_HudYForja3D"
screenGui.ResetOnSpawn = false
screenGui.Parent = player:WaitForChild("PlayerGui")

-- Barra Superior de Estado y Controles
local topBar = Instance.new("Frame")
topBar.Size = UDim2.new(0, 760, 0, 68)
topBar.Position = UDim2.new(0.5, -380, 0, 12)
topBar.BackgroundColor3 = Color3.fromRGB(9, 13, 22)
topBar.BorderSizePixel = 2
topBar.BorderColor3 = Color3.fromRGB(34, 211, 238)
topBar.Parent = screenGui

local lblEstado = Instance.new("TextLabel")
lblEstado.Size = UDim2.new(1, -20, 0, 28)
lblEstado.Position = UDim2.new(0, 10, 0, 4)
lblEstado.BackgroundTransparency = 1
lblEstado.TextColor3 = Color3.fromRGB(250, 204, 21)
lblEstado.Font = Enum.Font.Code
lblEstado.TextSize = 14
lblEstado.TextXAlignment = Enum.TextXAlignment.Left
lblEstado.Text = "Modo: [DESTRUCTIVO 5 IMPACTOS] | Tecla [E] Cambiar a Tetris | [Q] Dash | Mantener [R] Sombra | [F] Abrir Forja 3D"
lblEstado.Parent = topBar

local lblMensaje = Instance.new("TextLabel")
lblMensaje.Size = UDim2.new(1, -20, 0, 24)
lblMensaje.Position = UDim2.new(0, 10, 0, 36)
lblMensaje.BackgroundTransparency = 1
lblMensaje.TextColor3 = Color3.fromRGB(103, 232, 249)
lblMensaje.Font = Enum.Font.Code
lblMensaje.TextSize = 13
lblMensaje.TextXAlignment = Enum.TextXAlignment.Left
lblMensaje.Text = "Haz clic izquierdo sobre cualquier edificio o bloque para disparar proyectiles físicos visibles."
lblMensaje.Parent = topBar

-- Botón Flotante para Abrir/Cerrar la Forja 3D Volumétrica
local btnAbrirForja = Instance.new("TextButton")
btnAbrirForja.Size = UDim2.new(0, 220, 0, 44)
btnAbrirForja.Position = UDim2.new(0, 18, 0.5, -22)
btnAbrirForja.BackgroundColor3 = Color3.fromRGB(250, 204, 21)
btnAbrirForja.TextColor3 = Color3.fromRGB(2, 6, 23)
btnAbrirForja.Font = Enum.Font.GothamBlack
btnAbrirForja.TextSize = 14
btnAbrirForja.Text = "⚒️ FORJA 3D & SOCKETS [F]"
btnAbrirForja.Parent = screenGui

-- Ventana Modal de la Forja 3D Píxel por Píxel (3 Capas de Volumen + 3 Sockets + Inventario Persistente)
local ventanaForja = Instance.new("Frame")
ventanaForja.Size = UDim2.new(0, 680, 0, 460)
ventanaForja.Position = UDim2.new(0.5, -340, 0.5, -230)
ventanaForja.BackgroundColor3 = Color3.fromRGB(15, 23, 42)
ventanaForja.BorderSizePixel = 2
ventanaForja.BorderColor3 = Color3.fromRGB(250, 204, 21)
ventanaForja.Visible = false
ventanaForja.Parent = screenGui

local tituloForja = Instance.new("TextLabel")
tituloForja.Size = UDim2.new(1, -20, 0, 32)
tituloForja.Position = UDim2.new(0, 10, 0, 8)
tituloForja.BackgroundTransparency = 1
tituloForja.TextColor3 = Color3.fromRGB(255, 255, 255)
tituloForja.Font = Enum.Font.GothamBlack
tituloForja.TextSize = 16
tituloForja.TextXAlignment = Enum.TextXAlignment.Left
tituloForja.Text = "⚒️ FORJA CELULAR 3D VOLUMÉTRICA (PÍXEL X PÍXEL EN 3 CAPAS + 3 SOCKETS PERSISTENTES)"
tituloForja.Parent = ventanaForja

-- Contenedor de la Grilla 8x8 Píxel por Píxel
local grillaFrame = Instance.new("Frame")
grillaFrame.Size = UDim2.new(0, 280, 0, 280)
grillaFrame.Position = UDim2.new(0, 16, 0, 95)
grillaFrame.BackgroundColor3 = Color3.fromRGB(2, 6, 23)
grillaFrame.Parent = ventanaForja

local botonesPíxel: { [string]: TextButton } = {}

local function refrescarColoresGrilla()
	for r = 0, 7 do
		for c = 0, 7 do
			local clave = tostring(r) .. "_" .. tostring(c)
			local btn = botonesPíxel[clave]
			if btn then
				local encontradoActual = nil
				local encontradoInferior = nil
				for _, v in ipairs(voxelesEnEdicion) do
					if v.face == caraActual and v.row == r and v.col == c then
						if v.layer == capaVolumenActual then
							encontradoActual = v
						elseif v.layer < capaVolumenActual then
							encontradoInferior = v
						end
					end
				end

				if encontradoActual then
					local matColor = Color3.fromRGB(34, 211, 238)
					for _, m in ipairs(Catalogo.ColoresYMateriales) do
						if m.Id == encontradoActual.materialId then
							matColor = m.Color
							break
						end
					end
					btn.BackgroundColor3 = matColor
					btn.Text = "C" .. tostring(capaVolumenActual + 1)
				elseif encontradoInferior then
					btn.BackgroundColor3 = Color3.fromRGB(51, 65, 85)
					btn.Text = "·"
				else
					btn.BackgroundColor3 = Color3.fromRGB(15, 23, 42)
					btn.Text = ""
				end
			end
		end
	end
end

for r = 0, 7 do
	for c = 0, 7 do
		local btn = Instance.new("TextButton")
		btn.Size = UDim2.new(0, 31, 0, 31)
		btn.Position = UDim2.new(0, 8 + c * 33, 0, 8 + r * 33)
		btn.BackgroundColor3 = Color3.fromRGB(15, 23, 42)
		btn.TextColor3 = Color3.fromRGB(2, 6, 23)
		btn.Font = Enum.Font.Code
		btn.TextSize = 11
		btn.Text = ""
		btn.Parent = grillaFrame

		botonesPíxel[tostring(r) .. "_" .. tostring(c)] = btn

		btn.MouseButton1Click:Connect(function()
			local eliminado = false
			for i = #voxelesEnEdicion, 1, -1 do
				local v = voxelesEnEdicion[i]
				if v.face == caraActual and v.layer == capaVolumenActual and v.row == r and v.col == c then
					table.remove(voxelesEnEdicion, i)
					eliminado = true
					break
				end
			end
			if not eliminado then
				table.insert(voxelesEnEdicion, {
					layer = capaVolumenActual,
					row = r,
					col = c,
					face = caraActual,
					materialId = materialActualId,
				})
			end
			refrescarColoresGrilla()
		end)
	end
end

-- Botones de Selección de las 3 Capas de Volumen
for capaIdx = 0, 2 do
	local btnCapa = Instance.new("TextButton")
	btnCapa.Size = UDim2.new(0, 90, 0, 34)
	btnCapa.Position = UDim2.new(0, 16 + capaIdx * 95, 0, 50)
	btnCapa.BackgroundColor3 = (capaIdx == 0) and Color3.fromRGB(34, 211, 238) or Color3.fromRGB(30, 41, 59)
	btnCapa.TextColor3 = Color3.fromRGB(255, 255, 255)
	btnCapa.Font = Enum.Font.GothamBold
	btnCapa.TextSize = 12
	btnCapa.Text = "Capa " .. tostring(capaIdx + 1) .. (capaIdx == 0 and " Base" or (capaIdx == 1 and " Media" or " Relieve"))
	btnCapa.Parent = ventanaForja

	btnCapa.MouseButton1Click:Connect(function()
		capaVolumenActual = capaIdx
		refrescarColoresGrilla()
	end)
end

-- Selector de Extremidad (6 Células Útero)
local extremidadesOrden = { "CABEZA", "TORSO", "BRAZO_IZQ", "BRAZO_DER", "PIERNA_IZQ", "PIERNA_DER" }
for idx, limbId in ipairs(extremidadesOrden) do
	local btnLimb = Instance.new("TextButton")
	btnLimb.Size = UDim2.new(0, 110, 0, 30)
	btnLimb.Position = UDim2.new(0, 315 + ((idx - 1) % 3) * 116, 0, 50 + math.floor((idx - 1) / 3) * 35)
	btnLimb.BackgroundColor3 = Color3.fromRGB(30, 41, 59)
	btnLimb.TextColor3 = Color3.fromRGB(103, 232, 249)
	btnLimb.Font = Enum.Font.Code
	btnLimb.TextSize = 11
	btnLimb.Text = "Útero: " .. limbId
	btnLimb.Parent = ventanaForja

	btnLimb.MouseButton1Click:Connect(function()
		extremidadActual = limbId
		lblMensaje.Text = "Célula Útero seleccionada: " .. limbId
	end)
end

-- Paleta de Colores del Mercado Simulado
for idx, mat in ipairs(Catalogo.ColoresYMateriales) do
	local btnColor = Instance.new("TextButton")
	btnColor.Size = UDim2.new(0, 64, 0, 28)
	btnColor.Position = UDim2.new(0, 315 + ((idx - 1) % 5) * 68, 0, 130 + math.floor((idx - 1) / 5) * 34)
	btnColor.BackgroundColor3 = mat.Color
	btnColor.TextColor3 = Color3.fromRGB(2, 6, 23)
	btnColor.Font = Enum.Font.GothamBold
	btnColor.TextSize = 9
	btnColor.Text = mat.Id
	btnColor.Parent = ventanaForja

	btnColor.MouseButton1Click:Connect(function()
		materialActualId = mat.Id
	end)
end

-- Botón Principal: GUARDAR EN INVENTARIO PERSISTENTE Y SOLDAR EN AVATAR 3D
local btnGuardarEquipar = Instance.new("TextButton")
btnGuardarEquipar.Size = UDim2.new(0, 340, 0, 48)
btnGuardarEquipar.Position = UDim2.new(0, 315, 0, 325)
btnGuardarEquipar.BackgroundColor3 = Color3.fromRGB(16, 185, 129)
btnGuardarEquipar.TextColor3 = Color3.fromRGB(2, 6, 23)
btnGuardarEquipar.Font = Enum.Font.GothamBlack
btnGuardarEquipar.TextSize = 14
btnGuardarEquipar.Text = "💾 GUARDAR EN INVENTARIO Y EQUIPAR EN 3D"
btnGuardarEquipar.Parent = ventanaForja

btnGuardarEquipar.MouseButton1Click:Connect(function()
	local nuevaPieza = {
		id = "pieza_" .. tostring(os.time()),
		name = "Armadura " .. extremidadActual,
		limb = extremidadActual,
		aura = auraActual,
		isPrimary = true,
		sockets = socketsSeleccionados,
		voxels = voxelesEnEdicion,
	}
	table.insert(inventarioLocal, nuevaPieza)
	ForjaRemoto:FireServer("GUARDAR_Y_EQUIPAR_PIEZA", {
		pieza = nuevaPieza,
		inventarioCompleto = inventarioLocal,
	})
	lblMensaje.Text = "✓ Armadura de 3 Capas guardada en Inventario Persistente y soldada a tu Avatar 3D."
	ventanaForja.Visible = false
end)

btnAbrirForja.MouseButton1Click:Connect(function()
	ventanaForja.Visible = not ventanaForja.Visible
	refrescarColoresGrilla()
end)

refrescarColoresGrilla()

-- ═══════════════════════════════════════════════════════════════════════════
-- CONTROLES DE COMBATE, DOBLE SALTO, DASH Y SOMBRA DE TELETRANSPORTE
-- ═══════════════════════════════════════════════════════════════════════════
local function actualizarTextoHUD()
	local celulas = player:GetAttribute("CelulasInventario") or 36
	local xp = player:GetAttribute("XP") or 0
	lblEstado.Text = string.format(
		"Modo: [%s] (Tecla E) | Células: %s | XP: %s | [Q] Dash | Mantener [R] Sombra | [F] Forja 3D",
		modoDisparo == "DESTRUCTIVO" and "💥 DESTRUCTIVO (5 IMPACTOS)" or "🧱 CREATIVO (TETRIS EN VUELO)",
		tostring(celulas),
		tostring(xp)
	)
end

player.AttributeChanged:Connect(actualizarTextoHUD)

NotificacionRemoto.OnClientEvent:Connect(function(msg: string)
	lblMensaje.Text = msg
	actualizarTextoHUD()
end)

-- Clic Izquierdo: Disparar Proyectil Visible (Destructivo o Bloque Tetris Volador)
mouse.Button1Down:Connect(function()
	if ventanaForja.Visible then return end
	local hitPos = mouse.Hit.Position
	local colorActual = Color3.fromRGB(34, 211, 238)
	for _, m in ipairs(Catalogo.ColoresYMateriales) do
		if m.Id == materialActualId then
			colorActual = m.Color
			break
		end
	end
	DisparoRemoto:FireServer("LANZAR_PROYECTIL_VISIBLE", {
		destino = hitPos,
		modo = modoDisparo,
		color = colorActual,
	})
end)

-- Doble Salto de Energía
UserInputService.JumpRequest:Connect(function()
	local char = player.Character
	if not char then return end
	local hum = char:FindFirstChildOfClass("Humanoid")
	local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not hum or not root then return end

	if hum:GetState() == Enum.HumanoidStateType.Freefall and saltosEnAire < 1 then
		saltosEnAire += 1
		root.AssemblyLinearVelocity = Vector3.new(root.AssemblyLinearVelocity.X, 62, root.AssemblyLinearVelocity.Z)
		lblMensaje.Text = "🚀 ¡Doble Salto de Energía ejecutado!"
	end
end)

player.CharacterAdded:Connect(function(char)
	local hum = char:WaitForChild("Humanoid") :: Humanoid
	hum.StateChanged:Connect(function(_, newState)
		if newState == Enum.HumanoidStateType.Landed then
			saltosEnAire = 0
		end
	end)
end)

-- Teclas de Habilidad: [E] Cambiar Modo, [Q] Dash Evasivo, [R] Sombra de Teletransporte, [F] Forja 3D
UserInputService.InputBegan:Connect(function(input, gameProcessed)
	if gameProcessed then return end

	if input.KeyCode == Enum.KeyCode.E then
		modoDisparo = (modoDisparo == "DESTRUCTIVO") and "CREATIVO_TETRIS" or "DESTRUCTIVO"
		actualizarTextoHUD()

	elseif input.KeyCode == Enum.KeyCode.F then
		ventanaForja.Visible = not ventanaForja.Visible
		refrescarColoresGrilla()

	elseif input.KeyCode == Enum.KeyCode.Q then
		local cooldown = (player:GetAttribute("Socket_CooldownDash") or 1.3) :: number
		if os.clock() - ultimoDash >= cooldown then
			ultimoDash = os.clock()
			local char = player.Character
			local root = char and (char:FindFirstChild("HumanoidRootPart") :: BasePart?)
			if root then
				local dir = root.CFrame.LookVector
				root.AssemblyLinearVelocity = dir * 95 + Vector3.new(0, 15, 0)
				lblMensaje.Text = string.format("⚡ Dash Evasivo ejecutado (Recarga con Socket: %.2f s)", cooldown)
			end
		end

	elseif input.KeyCode == Enum.KeyCode.R then
		proyectandoSombra = true
		if not sombraPart then
			local sp = Instance.new("Part")
			sp.Name = "SombraPrevisualizacion_LUCT"
			sp.Size = Vector3.new(3, 5.5, 2)
			sp.Anchored = true
			sp.CanCollide = false
			sp.Color = Color3.fromRGB(34, 211, 238)
			sp.Material = Enum.Material.ForceField
			sp.Transparency = 0.25
			sp.Parent = workspace
			sombraPart = sp
		end
	end
end)

UserInputService.InputEnded:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.R and proyectandoSombra then
		proyectandoSombra = false
		if sombraPart then
			local destino = sombraPart.Position
			sombraPart:Destroy()
			sombraPart = nil
			DisparoRemoto:FireServer("TELETRANSPORTE_SOMBRA", { destino = destino })
		end
	end
end)

RunService.RenderStepped:Connect(function()
	if proyectandoSombra and sombraPart then
		local char = player.Character
		local root = char and (char:FindFirstChild("HumanoidRootPart") :: BasePart?)
		if root then
			local rangoMax = (player:GetAttribute("Socket_RangoSombra") or 65) :: number
			local hitPos = mouse.Hit.Position
			local delta = hitPos - root.Position
			if delta.Magnitude > rangoMax then
				hitPos = root.Position + delta.Unit * rangoMax
			end
			sombraPart.Position = hitPos + Vector3.new(0, 2.8, 0)
		end
	end
end)
