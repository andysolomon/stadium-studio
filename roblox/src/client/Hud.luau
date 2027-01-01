--!strict
-- What is on the screen: the venue and its seat count, the score, and the menus to choose a venue, change it and get
-- about. It asks for changes; the server decides.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Designs = require(root.shared.Designs)
local Map = require(script.Parent.Map)

local Hud = {}

Hud.onEdit = nil :: ((edit: any) -> ())?
Hud.onGo = nil :: ((place: string) -> ())?
Hud.onReset = nil :: (() -> ())?
--- The designs this game was given besides the venues it comes with, by name.
Hud.own = {} :: { { name: string } }
--- The club and the shop of this design to go to, by name.
Hud.rooms = {} :: { string }

local ink, soft, dark, accent = Color3.fromRGB(245, 243, 236), Color3.fromRGB(176, 182, 190), Color3.fromRGB(18, 22, 28), Color3.fromRGB(86, 148, 214)
local swatches = { "#173c69", "#8e2e29", "#1f6b46", "#d9a22b", "#512e64", "#e0ddd3", "#15191c", "#c35f2b", "#2a7f8f", "#b3202c", "#5489af", "#efe7d9" }

local function face(weight: Enum.FontWeight): Font
	return Font.new("rbxasset://fonts/families/BuilderSans.json", weight)
end
local function round(of: GuiObject, by: number)
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, by)
	corner.Parent = of
end
local function text(parent: Instance, words: string, size: number, weight: Enum.FontWeight?, color: Color3?): TextLabel
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Text = words
	t.TextSize = size
	t.FontFace = face(weight or Enum.FontWeight.Medium)
	t.TextColor3 = color or ink
	t.TextXAlignment = Enum.TextXAlignment.Left
	t.AutomaticSize = Enum.AutomaticSize.XY
	t.Parent = parent
	return t
end
local function button(parent: Instance, words: string, act: () -> ()): TextButton
	local b = Instance.new("TextButton")
	b.Text = words
	b.TextSize = 16
	b.FontFace = face(Enum.FontWeight.SemiBold)
	b.TextColor3 = ink
	b.BackgroundColor3 = dark
	b.BackgroundTransparency = 0.18
	b.AutoButtonColor = true
	b.Size = UDim2.fromOffset(0, 40)
	b.AutomaticSize = Enum.AutomaticSize.X
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft, pad.PaddingRight = UDim.new(0, 16), UDim.new(0, 16)
	pad.Parent = b
	round(b, 10)
	b.Activated:Connect(act)
	b.Parent = parent
	return b
end
local function list(parent: Instance, direction: Enum.FillDirection, gap: number): UIListLayout
	local l = Instance.new("UIListLayout")
	l.FillDirection = direction
	l.Padding = UDim.new(0, gap)
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = parent
	return l
end

local gui: ScreenGui
local title: TextLabel, facts: TextLabel, state: TextLabel, score: TextLabel, toast: TextLabel
local panel: ScrollingFrame, panelTitle: TextLabel, panelBox: Frame
local open: string? = nil
local design: any = nil
local destinations: { [string]: any } = {}
local toastAt = 0
Hud.kickButton = nil :: TextButton?
Hud.sprintButton = nil :: TextButton?

local function grouped(n: number): string
	local s = tostring(math.floor(n))
	local out = s:reverse():gsub("(%d%d%d)", "%1,"):reverse()
	return (out:gsub("^,", ""))
end

local function ask(edit: any)
	if Hud.onEdit then
		Hud.onEdit(edit)
	end
end

--- One line of the design menu: a name, and something to change it with.
local function row(name: string): Frame
	local r = Instance.new("Frame")
	r.BackgroundTransparency = 1
	r.Size = UDim2.new(1, 0, 0, 0)
	r.AutomaticSize = Enum.AutomaticSize.Y
	r.Parent = panel
	list(r, Enum.FillDirection.Vertical, 4)
	text(r, name, 13, Enum.FontWeight.Medium, soft)
	local controls = Instance.new("Frame")
	controls.BackgroundTransparency = 1
	controls.Size = UDim2.new(1, 0, 0, 34)
	controls.AutomaticSize = Enum.AutomaticSize.Y
	controls.Parent = r
	return controls
end
local function small(parent: Instance, words: string, act: () -> ()): TextButton
	local b = button(parent, words, act)
	b.Size = UDim2.fromOffset(34, 34)
	b.AutomaticSize = Enum.AutomaticSize.None
	b.TextSize = 18
	return b
end
--- Steps through a list of choices.
local function cycler(name: string, path: { string }, now: string)
	local options: { string } = Designs.settable[table.concat(path, ".")]
	local controls = row(name)
	local at = table.find(options, now) or 0
	local function go(by: number)
		ask({ kind = "set", path = path, value = options[(at - 1 + by) % #options + 1] })
	end
	local back = small(controls, "‹", function()
		go(-1)
	end)
	local value = text(controls, now, 16, Enum.FontWeight.SemiBold)
	value.AutomaticSize = Enum.AutomaticSize.None
	value.Size = UDim2.new(1, -80, 0, 34)
	value.Position = UDim2.fromOffset(40, 0)
	value.TextXAlignment = Enum.TextXAlignment.Center
	value.TextTruncate = Enum.TextTruncate.AtEnd
	local forward = small(controls, "›", function()
		go(1)
	end)
	forward.Position = UDim2.new(1, -34, 0, 0)
	back.Position = UDim2.fromOffset(0, 0)
end
local function stepper(name: string, now: string, less: () -> (), more: () -> ())
	local controls = row(name)
	small(controls, "−", less)
	local value = text(controls, now, 16, Enum.FontWeight.SemiBold)
	value.AutomaticSize = Enum.AutomaticSize.None
	value.Size = UDim2.new(1, -80, 0, 34)
	value.Position = UDim2.fromOffset(40, 0)
	value.TextXAlignment = Enum.TextXAlignment.Center
	small(controls, "+", more).Position = UDim2.new(1, -34, 0, 0)
end
local function colors(name: string, path: { string }, now: string)
	local controls = row(name)
	local grid = Instance.new("UIGridLayout")
	grid.CellSize = UDim2.fromOffset(30, 30)
	grid.CellPadding = UDim2.fromOffset(6, 6)
	grid.Parent = controls
	for _, hex in swatches do
		local b = Instance.new("TextButton")
		b.Text = ""
		b.BackgroundColor3 = Color3.fromHex(hex)
		round(b, 15)
		if hex == now then
			local ring = Instance.new("UIStroke")
			ring.Color = ink
			ring.Thickness = 2
			ring.Parent = b
		end
		b.Activated:Connect(function()
			ask({ kind = "set", path = path, value = hex })
		end)
		b.Parent = controls
	end
end
local function toggle(name: string, path: { string }, now: boolean)
	local controls = row(name)
	local b = button(controls, if now then "On" else "Off", function()
		ask({ kind = "set", path = path, value = not now })
	end)
	b.BackgroundColor3 = if now then accent else dark
end

local function fill()
	for _, child in panel:GetChildren() do
		if not child:IsA("UIListLayout") and not child:IsA("UIPadding") then
			child:Destroy()
		end
	end
	panelBox.Visible = open ~= nil
	Map.hide(open ~= nil)
	if not open or not design then
		return
	end
	panelTitle.Text = open
	local p = design
	if open == "Venues" then
		for i, choice in Designs.choices(Hud.own) do
			local b = button(panel, choice.name, function()
				ask({ kind = "venue", index = i })
			end)
			b.AutomaticSize = Enum.AutomaticSize.None
			b.Size = UDim2.new(1, 0, 0, 52)
			b.Text = ""
			b.BackgroundColor3 = if choice.name == p.name then accent else dark
			local name = text(b, choice.name, 16, Enum.FontWeight.SemiBold)
			name.Position = UDim2.fromOffset(0, 7)
			local about = text(b, choice.about .. (if choice.capacity then " · " .. grouped(choice.capacity) else ""), 13, Enum.FontWeight.Medium, soft)
			about.Position = UDim2.fromOffset(0, 28)
		end
	elseif open == "Design" then
		cycler("Time of day", { "lighting", "preset" }, p.lighting.preset)
		cycler("Sport", { "sport", "kind" }, p.sport.kind)
		cycler("Shape", { "layout", "shape" }, p.layout.shape)
		cycler("Roof", { "roof", "kind" }, p.roof.kind)
		cycler("Facade", { "facade", "style" }, p.facade.style)
		local tiers = #p.stands.north.tiers
		stepper("Tiers", tostring(tiers), function()
			ask({ kind = "tiers", count = tiers - 1 })
		end, function()
			ask({ kind = "tiers", count = tiers + 1 })
		end)
		for i, tier in p.stands.north.tiers do
			stepper(if tiers == 1 then "Rows" else `Rows in tier {i}`, tostring(tier.rows), function()
				ask({ kind = "rows", tier = i, by = -2 })
			end, function()
				ask({ kind = "rows", tier = i, by = 2 })
			end)
		end
		cycler("Seats", { "seating", "style" }, p.seating.style)
		cycler("Seat pattern", { "seating", "pattern", "kind" }, p.seating.pattern.kind)
		colors("Seat colour", { "seating", "pattern", "primary" }, p.seating.pattern.primary)
		colors("Second seat colour", { "seating", "pattern", "secondary" }, p.seating.pattern.secondary)
		colors("Club colour", { "equipment", "brand" }, p.equipment.brand)
		cycler("Scoreboard", { "equipment", "board" }, p.equipment.board)
		if p.equipment.board ~= "None" then
			local size: number = p.equipment.boardSize or 1
			local limits = Designs.settable["equipment.boardSize"]
			local function resize(by: number)
				ask({ kind = "set", path = { "equipment", "boardSize" }, value = math.clamp(math.round((size + by) * 4) / 4, limits[1], limits[2]) })
			end
			stepper("Scoreboard size", math.round(size * 100) .. "%", function()
				resize(-0.25)
			end, function()
				resize(0.25)
			end)
		end
		toggle("Crowd", { "crowd", "enabled" }, p.crowd.enabled)
		if p.crowd.enabled then
			stepper("Attendance", math.round(p.crowd.attendance * 100) .. "%", function()
				ask({ kind = "set", path = { "crowd", "attendance" }, value = math.max(0, math.round(p.crowd.attendance * 10 - 1) / 10) })
			end, function()
				ask({ kind = "set", path = { "crowd", "attendance" }, value = math.min(1, math.round(p.crowd.attendance * 10 + 1) / 10) })
			end)
		end
	elseif open == "Go to" then
		local places = { "Pitch", "Outside", "Lower tier", "Upper tier" }
		for _, name in { "Entrance hall", "Concourse", "Players’ tunnel" } do
			if destinations[name] then
				table.insert(places, name)
			end
		end
		table.move(Hud.rooms, 1, #Hud.rooms, #places + 1, places)
		for _, place in places do
			local b = button(panel, place, function()
				if Hud.onGo then
					Hud.onGo(place)
				end
			end)
			b.AutomaticSize = Enum.AutomaticSize.None
			b.Size = UDim2.new(1, 0, 0, 44)
		end
	end
end

local function show(name: string?)
	open = if open == name then nil else name
	panel.CanvasPosition = Vector2.zero
	fill()
end
Hud.toggle = show

function Hud.start()
	local player = Players.LocalPlayer
	gui = Instance.new("ScreenGui")
	gui.Name = "StadiumHud"
	gui.ResetOnSpawn = false
	gui.IgnoreGuiInset = false
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	gui.DisplayOrder = 5
	gui.Parent = player:WaitForChild("PlayerGui")

	local card = Instance.new("Frame")
	card.BackgroundColor3 = dark
	card.BackgroundTransparency = 0.25
	-- Everything of the game's is on the right: Roblox's chat takes the top left, and a thumb the bottom left.
	card.AnchorPoint = Vector2.new(1, 0)
	card.Position = UDim2.new(1, -12, 0, 12)
	card.AutomaticSize = Enum.AutomaticSize.XY
	round(card, 12)
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft, pad.PaddingRight, pad.PaddingTop, pad.PaddingBottom = UDim.new(0, 14), UDim.new(0, 14), UDim.new(0, 10), UDim.new(0, 10)
	pad.Parent = card
	list(card, Enum.FillDirection.Vertical, 2)
	card.Parent = gui
	title = text(card, "Stadium Studio", 20, Enum.FontWeight.Bold)
	facts = text(card, "", 14, Enum.FontWeight.Medium, soft)
	state = text(card, "", 13, Enum.FontWeight.Medium, soft)

	score = text(gui, "HOME  0 – 0  AWAY", 20, Enum.FontWeight.Bold)
	score.AnchorPoint = Vector2.new(0.5, 0)
	score.Position = UDim2.new(0.5, 0, 0, 12)
	score.BackgroundColor3 = dark
	score.BackgroundTransparency = 0.25
	round(score, 12)
	local scorePad = Instance.new("UIPadding")
	scorePad.PaddingLeft, scorePad.PaddingRight, scorePad.PaddingTop, scorePad.PaddingBottom = UDim.new(0, 16), UDim.new(0, 16), UDim.new(0, 8), UDim.new(0, 8)
	scorePad.Parent = score

	toast = text(gui, "", 18, Enum.FontWeight.SemiBold)
	toast.AnchorPoint = Vector2.new(0.5, 0)
	toast.Position = UDim2.new(0.5, 0, 0, 64)
	toast.BackgroundColor3 = dark
	toast.BackgroundTransparency = 0.15
	toast.Visible = false
	round(toast, 10)
	local toastPad = scorePad:Clone()
	toastPad.Parent = toast

	local bar = Instance.new("Frame")
	bar.BackgroundTransparency = 1
	bar.AnchorPoint = Vector2.new(1, 0)
	bar.Position = UDim2.new(1, -12, 0, 104)
	bar.Size = UDim2.new(1, -24, 0, 40)
	bar.Parent = gui
	list(bar, Enum.FillDirection.Horizontal, 8).HorizontalAlignment = Enum.HorizontalAlignment.Right
	for _, name in { "Venues", "Design", "Go to" } do
		button(bar, name, function()
			show(name)
		end)
	end
	button(bar, "Reset ball", function()
		if Hud.onReset then
			Hud.onReset()
		end
	end)

	panelBox = Instance.new("Frame")
	panelBox.BackgroundColor3 = dark
	panelBox.BackgroundTransparency = 0.12
	panelBox.AnchorPoint = Vector2.new(1, 0)
	panelBox.Position = UDim2.new(1, -12, 0, 152)
	panelBox.Size = UDim2.new(0, 300, 1, -164)
	panelBox.Visible = false
	-- Above the buttons for thumbs, and solid to a touch, so that a tap on the menu is not also a jump.
	panelBox.ZIndex = 10
	panelBox.Active = true
	round(panelBox, 14)
	panelBox.Parent = gui
	panelTitle = text(panelBox, "", 18, Enum.FontWeight.Bold)
	panelTitle.Position = UDim2.fromOffset(16, 12)
	local close = small(panelBox, "×", function()
		open = nil
		fill()
	end)
	close.AnchorPoint = Vector2.new(1, 0)
	close.Position = UDim2.new(1, -10, 0, 8)
	close.BackgroundTransparency = 1
	panel = Instance.new("ScrollingFrame")
	panel.BackgroundTransparency = 1
	panel.BorderSizePixel = 0
	panel.Position = UDim2.fromOffset(0, 48)
	panel.Size = UDim2.new(1, 0, 1, -56)
	panel.CanvasSize = UDim2.new()
	panel.AutomaticCanvasSize = Enum.AutomaticSize.Y
	panel.ScrollBarThickness = 4
	panel.Parent = panelBox
	list(panel, Enum.FillDirection.Vertical, 10)
	local panelPad = Instance.new("UIPadding")
	panelPad.PaddingLeft, panelPad.PaddingRight, panelPad.PaddingBottom = UDim.new(0, 16), UDim.new(0, 16), UDim.new(0, 16)
	panelPad.Parent = panel

	Map.start(gui, dark, ink, face(Enum.FontWeight.SemiBold))

	-- For thumbs: the two things a keyboard does with keys. They sit in a row to the left of Roblox's jump button,
	-- which is 70 px on a phone and 120 px on a tablet, so that they cover neither it nor the menu above.
	local kick = button(gui, "Kick", function() end)
	kick.AutomaticSize = Enum.AutomaticSize.None
	kick.AnchorPoint = Vector2.new(1, 1)
	local sprint = button(gui, "Run", function() end)
	sprint.AutomaticSize = Enum.AutomaticSize.None
	sprint.AnchorPoint = Vector2.new(1, 1)
	local kickRound, sprintRound = kick:FindFirstChildOfClass("UICorner") :: UICorner, sprint:FindFirstChildOfClass("UICorner") :: UICorner
	local function place()
		local camera = workspace.CurrentCamera
		local view = if camera then camera.ViewportSize else Vector2.new(1280, 720)
		local phone = math.min(view.X, view.Y) <= 500
		local jump, left, up = if phone then 70 else 120, if phone then 95 else 170, if phone then 90 else 210
		local k, r, foot = if phone then 64 else 84, if phone then 52 else 64, up - jump
		kick.Size, sprint.Size = UDim2.fromOffset(k, k), UDim2.fromOffset(r, r)
		kick.Position = UDim2.new(1, -(left + 10), 1, -foot)
		sprint.Position = UDim2.new(1, -(left + 10 + k + 10), 1, -foot)
		kickRound.CornerRadius, sprintRound.CornerRadius = UDim.new(0, k / 2), UDim.new(0, r / 2)
		-- Held upright, a phone has no room for the score beside the venue's name, so it goes below the buttons.
		local upright = view.X < 620
		Map.place(UDim2.new(1, -12, 0, 152), if phone then 88 else 136, upright)
		score.AnchorPoint = Vector2.new(if upright then 0 else 0.5, 0)
		score.Position = if upright then UDim2.fromOffset(12, 152) else UDim2.new(0.5, 0, 0, 12)
		toast.Position = UDim2.new(0.5, 0, 0, if upright then 252 else 64)
		-- A phone is too short for a menu under the buttons, so there the open menu takes the whole height.
		panelBox.Position = UDim2.new(1, -12, 0, if phone then 12 else 152)
		panelBox.Size = UDim2.new(0, 300, 1, if phone then -24 else -164)
	end
	place()
	if workspace.CurrentCamera then
		workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(place)
	end
	Hud.kickButton, Hud.sprintButton = kick, sprint

	task.spawn(function()
		while true do
			task.wait(0.25)
			if toast.Visible and os.clock() > toastAt then
				toast.Visible = false
			end
		end
	end)
end

--- Whether the buttons for thumbs are shown: only where there is no keyboard.
function Hud.thumbs(shown: boolean)
	if Hud.kickButton and Hud.sprintButton then
		Hud.kickButton.Visible, Hud.sprintButton.Visible = shown, shown
	end
end

function Hud.venue(p: any, l: any, stops: { [string]: any })
	design = p
	destinations = stops
	title.Text = p.name
	facts.Text = `{grouped(l.total)} seats · {p.sport.kind} · {p.lighting.preset}`
	fill()
end

function Hud.state(words: string)
	state.Text = words
	state.Visible = words ~= ""
end

function Hud.score(home: number, away: number)
	score.Text = `HOME  {home} – {away}  AWAY`
end

function Hud.say(words: string, long: number?)
	toast.Text = words
	toast.Visible = true
	toastAt = os.clock() + (long or 3)
end

return Hud
