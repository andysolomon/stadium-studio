--!strict
-- Lettering on the big screens and the name boards. The app paints these as pictures; here each is a flat panel with
-- live text on it, so the scoreboard shows the real score.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Scale = require(root.shared.Scale)

local Signs = {}

local K = Scale.metre
local read = buffer.readf32
local screens: { [TextLabel]: boolean } = {}
local score = "0 – 0"

local function label(parent: Instance, text: string, size: UDim2, at: UDim2, color: Color3, weight: Enum.FontWeight): TextLabel
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Size = size
	t.Position = at
	t.Text = text
	t.TextColor3 = color
	t.TextScaled = true
	t.FontFace = Font.new("rbxasset://fonts/families/BuilderSans.json", weight)
	t.Parent = parent
	return t
end

local ink = Color3.fromRGB(255, 253, 246)
local function panel(name: string, a: Vector3, across: Vector3, up: Vector3, color: Color3): (Part, Frame)
	local board = Instance.new("Part")
	board.Name = name .. " lettering"
	board.Anchored = true
	board.CanCollide = false
	board.CanQuery = false
	board.CanTouch = false
	board.CastShadow = false
	board.Transparency = 1
	board.Size = Vector3.new(across.Magnitude, up.Magnitude, 0.05)
	local normal = across.Unit:Cross(up.Unit)
	board.CFrame = CFrame.fromMatrix(a + across / 2 + up / 2 + normal * 0.06, across.Unit, up.Unit)
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Back
	gui.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
	gui.CanvasSize = Vector2.new(math.clamp(math.round(480 * across.Magnitude / up.Magnitude), 120, 2400), 480)
	gui.LightInfluence = if name == "Stadium name" then 1 else 0
	gui.Brightness = if name == "Stadium name" then 1 else 1.6
	gui.Parent = board
	local back = Instance.new("Frame")
	back.Size = UDim2.fromScale(1, 1)
	back.BorderSizePixel = 0
	back.BackgroundColor3 = color
	back.Parent = gui
	return board, back
end

--- Native signs span the entire word even when a curved wall splits
--- the painted face across several panels. They never block the player.
local function directions(labels: { any }): { Instance }
	local made: { Instance } = {}
	for _, sign in labels do
		local a, b = sign.left, sign.right
		local origin = Vector3.new(a.x, a.y, a.z) * K
		local across = Vector3.new(b.x, b.y, b.z) * K - origin
		if across.Magnitude < 0.2 then
			continue
		end
		local color = if sign.exit then Color3.fromRGB(27, 108, 72) else Color3.fromRGB(24, 39, 55)
		local board, back = panel("Wayfinding", origin, across, Vector3.new(0, sign.height * K, 0), color)
		local gui = back.Parent :: SurfaceGui
		gui.MaxDistance = 130
		gui.CanvasSize = Vector2.new(math.clamp(128 * across.Magnitude / board.Size.Y, 96, 960), 128)
		gui.Brightness = 1.1
		label(back, sign.text, UDim2.fromScale(0.92, 0.73), UDim2.fromScale(0.04, 0.12), ink, Enum.FontWeight.Bold)
		table.insert(made, board)
	end
	return made
end

--- What to hang on a part of the drawing: a board for each of its panels that shows a whole picture.
function Signs.dress(part: any, p: any): { Instance }
	if part.labels then
		return directions(part.labels)
	end
	local kind = if part.name == "Video display" then "screen" elseif part.name == "Stadium name" then "name" elseif part.name == "Stage screens" then "stage" else nil
	if not kind then
		return {}
	end
	local made: { Instance } = {}
	local g = part.geometry
	local brand = Color3.fromHex(p.equipment.brand)
	local title = (if p.equipment.name ~= "" then p.equipment.name else p.name):upper()
	for k = 0, g.panels - 1 do
		local at = k * 80
		if read(g.data, at + 76) ~= 4 or math.abs(read(g.data, at + 68) - read(g.data, at + 60)) < 0.9 or math.abs(read(g.data, at + 72) - read(g.data, at + 64)) < 0.9 then
			continue
		end
		local a = Vector3.new(read(g.data, at), read(g.data, at + 4), read(g.data, at + 8)) * K
		local b = Vector3.new(read(g.data, at + 12), read(g.data, at + 16), read(g.data, at + 20)) * K
		local d = Vector3.new(read(g.data, at + 36), read(g.data, at + 40), read(g.data, at + 44)) * K
		local across, up = b - a, d - a
		if across.Magnitude < 1 or up.Magnitude < 0.5 then
			continue
		end
		local color = if kind == "stage" then Color3.fromRGB(18, 24, 34) else brand
		local board, back = panel(part.name, a, across, up, color)
		if kind == "screen" then
			local top = Instance.new("Frame")
			top.Size = UDim2.fromScale(1, 0.22)
			top.BorderSizePixel = 0
			top.BackgroundColor3 = Color3.new(0, 0, 0)
			top.BackgroundTransparency = 0.76
			top.Parent = back
			label(back, title, UDim2.fromScale(0.85, 0.13), UDim2.fromScale(0.075, 0.05), ink, Enum.FontWeight.SemiBold)
			local main = label(back, score, UDim2.fromScale(0.86, 0.44), UDim2.fromScale(0.07, 0.29), ink, Enum.FontWeight.Bold)
			screens[main] = true
			main.Destroying:Connect(function()
				screens[main] = nil
			end)
			label(back, "HOME", UDim2.fromScale(0.25, 0.1), UDim2.fromScale(0.09, 0.78), ink, Enum.FontWeight.SemiBold)
			label(back, "AWAY", UDim2.fromScale(0.25, 0.1), UDim2.fromScale(0.66, 0.78), ink, Enum.FontWeight.SemiBold)
		elseif kind == "stage" then
			label(back, title, UDim2.fromScale(0.82, 0.3), UDim2.fromScale(0.09, 0.28), ink, Enum.FontWeight.Bold)
			label(back, "LIVE IN CONCERT", UDim2.fromScale(0.7, 0.11), UDim2.fromScale(0.15, 0.62), Color3.fromRGB(255, 248, 232), Enum.FontWeight.SemiBold)
		else
			label(back, title, UDim2.fromScale(0.9, 0.62), UDim2.fromScale(0.05, 0.19), ink, Enum.FontWeight.Bold)
		end
		table.insert(made, board)
	end
	return made
end

--- Hangs a sign's lettering on it, once for each place the sign is. `words` is where the app would have painted each line,
--- in dots of a picture of `size`. On a wall that bends a sign is several strips side by side, and one board spans them.
function Signs.letter(part: any, words: { any }, size: Vector2): { Instance }
	local made: { Instance } = {}
	local g = part.geometry
	if #words == 0 then
		return made
	end
	local function corner(k: number, which: number): Vector3
		local at = k * 80 + which * 12
		return Vector3.new(read(g.data, at), read(g.data, at + 4), read(g.data, at + 8)) * K
	end
	local k = 0
	while k < g.panels do
		local last = k
		while
			last + 1 < g.panels
			and math.abs(read(g.data, (last + 1) * 80 + 60) - read(g.data, last * 80 + 68)) < 1e-3
			and (corner(last + 1, 0) - corner(last, 1)).Magnitude < 0.3
		do
			last += 1
		end
		local a, across, up = corner(k, 0), corner(last, 1) - corner(k, 0), corner(k, 3) - corner(k, 0)
		-- Only a whole sign is lettered: a wall may carry a piece of one.
		local whole = math.abs(read(g.data, last * 80 + 68) - read(g.data, k * 80 + 60)) > 0.97
		if whole and across.Magnitude > 0.5 and up.Magnitude > 0.2 then
			local normal = across.Unit:Cross(up.Unit)
			local proud = 0
			for i = k, last do
				proud = math.max(proud, (corner(i, 0) - a):Dot(normal), (corner(i, 1) - a):Dot(normal))
			end
			local board = Instance.new("Part")
			board.Name = part.name .. " lettering"
			board.Anchored = true
			board.CanCollide = false
			board.CanQuery = false
			board.CanTouch = false
			board.CastShadow = false
			board.Transparency = 1
			board.Size = Vector3.new(across.Magnitude, up.Magnitude, 0.05)
			board.CFrame = CFrame.fromMatrix(a + across / 2 + up / 2 + normal * (proud + 0.05), across.Unit, up.Unit)
			local gui = Instance.new("SurfaceGui")
			gui.Face = Enum.NormalId.Back
			gui.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
			gui.CanvasSize = size
			gui.LightInfluence = 0.6
			gui.MaxDistance = 220
			gui.Parent = board
			for _, word in words do
				local tall = word.size * 1.15
				local t = label(
					gui,
					word.text,
					UDim2.fromOffset(word.most, tall),
					UDim2.fromOffset(word.x, word.y),
					Color3.fromRGB(word.color[1], word.color[2], word.color[3]),
					Enum.FontWeight.Bold
				)
				t.AnchorPoint = Vector2.new(if word.align == "center" then 0.5 else 0, 0.5)
				t.TextXAlignment = if word.align == "center" then Enum.TextXAlignment.Center else Enum.TextXAlignment.Left
			end
			table.insert(made, board)
		end
		k = last + 1
	end
	return made
end

--- Puts the score on every screen.
function Signs.score(home: number, away: number)
	score = `{home} – {away}`
	for main in screens do
		main.Text = score
	end
end

return Signs
