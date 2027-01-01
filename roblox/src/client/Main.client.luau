--!strict
-- The player's part of the game: asks the server for the design, draws it, and passes on what the player does.
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Doors = require(root.shared.Doors)
local Scale = require(root.shared.Scale)
local Venue = require(root.shared.Venue)
local plan = require(root.studio.engine.plan)
local access = require(root.studio.engine.access)
local walkout = require(root.studio.geometry.walkout)
local Builder = require(script.Parent.Builder)
local Hud = require(script.Parent.Hud)
local Lights = require(script.Parent.Lights)
local Map = require(script.Parent.Map)
local Mesher = require(script.Parent.Mesher)
local Pictures = require(script.Parent.Pictures)
local Sight = require(script.Parent.Sight)
local Signs = require(script.Parent.Signs)
local Sounds = require(script.Parent.Sounds)
local Swing = require(script.Parent.Swing)
local Sky = require(script.Parent.Sky)

local K = Scale.metre
local player = Players.LocalPlayer
local remotes = root:WaitForChild("Remotes")
local getDesign: RemoteFunction = remotes:WaitForChild("Design") :: any
local changed: RemoteEvent = remotes:WaitForChild("Changed") :: any
local edit: RemoteEvent = remotes:WaitForChild("Edit") :: any
local refused: RemoteEvent = remotes:WaitForChild("Refused") :: any
local kick: RemoteEvent = remotes:WaitForChild("Kick") :: any
local resetBall: RemoteEvent = remotes:WaitForChild("ResetBall") :: any
local scored: RemoteEvent = remotes:WaitForChild("Scored") :: any

Hud.start()

local design: any, layout: any
local shown = 0
--- The landings to go to, facing along the way in.
local stops: { [string]: any } = {}
--- The club and the shop to go to, by name: the ones nearest the south stand's first floor.
local destinations: { [string]: Venue.Room } = {}
--- A sign's capitals as a name to read.
local function titled(sign: string): string
	return (sign:gsub("%u%u%u+", function(word)
		return word:sub(1, 1) .. word:sub(2):lower()
	end))
end
local function visitable()
	destinations = {}
	local names = {}
	for _, use in { "club", "shop" } do
		local best: Venue.Room?, least = nil, math.huge
		for _, room in Builder.rooms do
			local far = room.door.y * 4 + math.abs(room.door.z) - room.door.x
			if room.use == use and far < least then
				best, least = room, far
			end
		end
		if best and not destinations[best.name] then
			destinations[best.name] = best
			table.insert(names, best.name)
		end
	end
	Hud.rooms = names
end
--- The rooms of the teams, and the ones of them "Go to" lists, by name. Nobody gets there from a concourse: the way in on
--- foot is down the players' tunnel from the field.
local teams: { Doors.Visit } = {}
local sent: { [string]: Doors.Visit } = {}
local function backstage()
	teams, sent = Doors.rooms(design, layout), {}
	for _, kind in { "home", "away", "press" } do
		for _, room in teams do
			local name = titled(room.name)
			if room.kind == kind and not destinations[name] and not sent[name] then
				sent[name] = room
				table.insert(Hud.rooms, name)
			end
		end
	end
end
--- The outlines on the map, read from the plan as the app reads them.
local function charted(): Map.Plan
	local function round(depth: (any) -> number): { any }
		local edge = {}
		for _, zone in layout.zones do
			for i = 0, 8 do
				table.insert(edge, plan.point(nil, layout.plan, zone.part, i / 8, depth(zone)))
			end
		end
		return edge
	end
	return {
		outer = round(function(zone: any)
			return if #zone.decks > 0 then math.max(zone.back.d0, zone.back.d1) + design.facade.offset else 2
		end),
		inner = round(function()
			return 0
		end),
		long = design.sport.length,
		wide = design.sport.width,
	}
end
local function show(encoded: string, revision: number)
	if revision <= shown then
		return
	end
	shown = revision
	design = HttpService:JSONDecode(encoded)
	layout = Builder.show(design)
	Sky.show(design)
	Sounds.show(design)
	visitable()
	backstage()
	Swing.show(design, layout)
	Map.show(charted())
	stops = {
		["Entrance hall"] = access.entryPoint(nil, layout, true),
		Concourse = access.entryPoint(nil, layout, false),
		["Players’ tunnel"] = walkout.playersPoint(nil, design, layout),
	}
	Hud.venue(design, layout, stops)
end

for _, name in HttpService:JSONDecode(remotes:GetAttribute("Own") or "[]") do
	table.insert(Hud.own, { name = name })
end
Builder.picture = Pictures.tiles
Builder.stamp = Pictures.stamp
Builder.dressed = function(part: any, _meshes: { MeshPart }, p: any): { Instance }
	return Signs.dress(part, p)
end

Builder.lettered = Signs.letter

local able, why = Mesher.allowed()
if not able then
	-- The owner has not let this game make meshes. What can be stood on is still there, so it is shown instead.
	warn("Stadium Studio: meshes cannot be made here. " .. tostring(why))
	Hud.say("This game's owner needs to turn on “Allow Mesh / Image APIs” in Experience Settings › Security.", 600)
	local function reveal(part: Instance)
		if part:IsA("BasePart") then
			part.LocalTransparencyModifier = -1
			part.Transparency = 0
			part.Color = Color3.fromRGB(197, 195, 188)
			part.Material = Enum.Material.Concrete
		end
	end
	local solid = workspace:WaitForChild("Stadium"):WaitForChild("Solid")
	for _, part in solid:GetDescendants() do
		reveal(part)
	end
	solid.DescendantAdded:Connect(reveal)
else
	Builder.start()
end
Sight.start()
Swing.start()
Lights.start(function()
	return Builder.lamps
end)

show(getDesign:InvokeServer())
changed.OnClientEvent:Connect(function(encoded: string, revision: number, by: string?)
	show(encoded, revision)
	if by and by ~= player.DisplayName then
		Hud.say(by .. " changed the stadium")
	end
end)
refused.OnClientEvent:Connect(function(reason: string)
	Hud.say(reason, 4)
end)
Hud.onEdit = function(change: any)
	edit:FireServer(change)
end
Hud.onReset = function()
	resetBall:FireServer()
end

local function score()
	local home, away = remotes:GetAttribute("Home") or 0, remotes:GetAttribute("Away") or 0
	Hud.score(home, away)
	Signs.score(home, away)
end
remotes:GetAttributeChangedSignal("Home"):Connect(score)
remotes:GetAttributeChangedSignal("Away"):Connect(score)
score()
scored.OnClientEvent:Connect(function(side: string, points: number)
	Hud.say(if points == 3 then "FIELD GOAL!" else "GOAL!", 3)
	Sounds.goal()
end)

-- Getting about.
local function place(name: string): (Vector3?, Vector3?)
	local l = layout
	if not l then
		return nil, nil
	end
	local stop = stops[name]
	if stop then
		-- Stand the root just above the landing and face along the
		-- route. A fixed radial offset can put it inside a room or well.
		local a, b = stop.at, stop.look
		return Vector3.new(a.x, a.y + 1.04, a.z), Vector3.new(b.x, a.y + 1.04, b.z)
	end
	local function on(part: string, edge: any, up: number, t: number?): Vector3
		local s = plan.sample(nil, l.plan, part, t or 0.5, edge)
		return Vector3.new(s.x, s.y + up, s.z)
	end
	local south: any = nil
	for _, zone in l.zones do
		if zone.enabled and #zone.decks > 0 and (zone.part == "south" or not south) then
			south = zone
		end
	end
	if name == "Pitch" then
		return Vector3.new(4, l.event.platformH + 1.6, l.event.centerZ), nil
	elseif name == "Outside" or not south then
		-- Where people arrive, which is on the street and not always at the height of the field.
		local arrival = remotes:GetAttribute("Arrival")
		if typeof(arrival) == "Vector3" then
			return arrival + Vector3.new(0, 1.2, 0), nil
		end
		local back = if south then south.back.d0 else 30
		return on(if south then south.part else "south", plan.flat(nil, back + design.facade.offset + 26, 0), 1.6), nil
	elseif name == "Lower tier" or name == "Upper tier" then
		local deck = if name == "Lower tier" then south.decks[1] else south.decks[#south.decks]
		local r = deck.rows[math.max(1, math.ceil(#deck.rows * 0.6))]
		return on(south.part, r.front, 1.7, 0.5), nil
	end
	return nil, nil
end
Hud.onGo = function(name: string)
	local room = destinations[name]
	local spot = room and Venue.inside(room)
	local team = sent[name]
	local to: Vector3?, look: Vector3? = nil, nil
	if room and spot then
		to = Vector3.new(spot.x, spot.y + 1.7, spot.z)
		look = to :: Vector3 + Vector3.new(room.into.x, 0, room.into.z)
	elseif team then
		to = Vector3.new(team.at.x, team.at.y + 1.04, team.at.z)
		look = Vector3.new(team.look.x, team.at.y + 1.04, team.look.z)
	else
		to, look = place(name)
	end
	local revision = shown
	local character = player.Character
	if not to or not character then
		return
	end
	local at = to * K
	Hud.toggle(nil)
	task.spawn(function()
		pcall(function()
			player:RequestStreamAroundAsync(at, 5)
		end)
		if revision ~= shown or player.Character ~= character then
			return
		end
		local facing = CFrame.lookAt(at, if look then look * K else Vector3.new(0, at.Y, 0))
		character:PivotTo(facing)
		-- The camera follows from where it looks, so it is turned to look the same way.
		local camera = workspace.CurrentCamera
		if camera then
			camera.CFrame = facing * CFrame.Angles(math.rad(-12), 0, 0) * CFrame.new(0, 0, (camera.CFrame.Position - camera.Focus.Position).Magnitude)
		end
		local body = character.PrimaryPart
		if body then
			body.AssemblyLinearVelocity = Vector3.zero
			body.AssemblyAngularVelocity = Vector3.zero
		end
	end)
end

-- Playing. Hold the key to wind up, let go to kick: where the camera looks is where it goes.
local walk, run = 18, 29
local charging: number? = nil
local function ball(): BasePart?
	local world = workspace:FindFirstChild("Stadium")
	return world and world:FindFirstChild("Ball") :: any
end
local function strike()
	local started = charging
	charging = nil
	local camera = workspace.CurrentCamera
	if not started or not camera then
		return
	end
	local power = math.clamp((os.clock() - started) / 0.9, 0.12, 1)
	local look = camera.CFrame.LookVector
	local level = Vector3.new(look.X, 0, look.Z)
	if level.Magnitude < 1e-3 then
		return
	end
	-- A harder kick goes higher, and looking up lifts it more.
	local loft = math.rad(6 + 26 * power * power) + math.max(0, math.asin(math.clamp(look.Y, -1, 1))) * 0.6
	local aim = level.Unit * math.cos(loft) + Vector3.yAxis * math.sin(loft)
	local curl = (if UserInputService:IsKeyDown(Enum.KeyCode.E) then 1 else 0) - (if UserInputService:IsKeyDown(Enum.KeyCode.Q) then 1 else 0)
	kick:FireServer(aim, power, curl)
end
-- A character climbs anything shaped like the rung of a ladder, and a handrail is: left to it, people go over the
-- guard of a stair and the side of an escalator. There are no ladders here, so nobody climbs.
local function grounded(character: Model)
	local humanoid = character:WaitForChild("Humanoid", 10)
	if humanoid and humanoid:IsA("Humanoid") then
		humanoid:SetStateEnabled(Enum.HumanoidStateType.Climbing, false)
	end
end
player.CharacterAdded:Connect(grounded)
if player.Character then
	task.spawn(grounded, player.Character)
end
local function sprint(on: boolean)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid.WalkSpeed = if on then run else walk
	end
end

-- One set of actions for keys, pads and thumbs.
local inputs = Instance.new("InputContext")
inputs.Name = "StadiumPlay"
local function action(name: string, keys: { Enum.KeyCode }, touch: GuiButton?, down: () -> (), up: () -> ())
	local a = Instance.new("InputAction")
	a.Name = name
	a.Type = Enum.InputActionType.Bool
	for _, key in keys do
		local binding = Instance.new("InputBinding")
		binding.KeyCode = key
		binding.Parent = a
	end
	if touch then
		local binding = Instance.new("InputBinding")
		binding.UIButton = touch
		binding.Parent = a
	end
	a.Pressed:Connect(down)
	a.Released:Connect(up)
	a.Parent = inputs
end
action("Kick", { Enum.KeyCode.F, Enum.KeyCode.ButtonX }, Hud.kickButton, function()
	charging = os.clock()
end, strike)
action("Sprint", { Enum.KeyCode.LeftShift, Enum.KeyCode.ButtonL3 }, Hud.sprintButton, function()
	sprint(true)
end, function()
	sprint(false)
end)
action("Venues", { Enum.KeyCode.V }, nil, function()
	Hud.toggle("Venues")
end, function() end)
action("Design", { Enum.KeyCode.B }, nil, function()
	Hud.toggle("Design")
end, function() end)
action("Go", { Enum.KeyCode.G }, nil, function()
	Hud.toggle("Go to")
end, function() end)
action("Map", { Enum.KeyCode.M }, nil, Map.fold, function() end)
inputs.Parent = player:WaitForChild("PlayerGui")

local function thumbs()
	Hud.thumbs(UserInputService.PreferredInput == Enum.PreferredInput.Touch)
end
UserInputService:GetPropertyChangedSignal("PreferredInput"):Connect(thumbs)
thumbs()

-- Where the player is, on the map.
RunService.Heartbeat:Connect(function()
	local camera = workspace.CurrentCamera
	if not layout or not camera then
		return
	end
	local at, look = Builder.stands(), camera.CFrame.LookVector
	local inside: string? = nil
	for _, room in Builder.rooms do
		if Venue.holds(room, at.X, at.Y, at.Z) then
			inside = room.name
			break
		end
	end
	for _, room in teams do
		if not inside and Doors.holds(room, at.X, at.Y, at.Z) then
			inside = titled(room.name)
		end
	end
	Map.at(at.X, at.Z, look.X, look.Z, inside)
end)

-- What is being drawn, and how hard the next kick will be.
RunService.Heartbeat:Connect(function()
	local progress = Builder.progress
	local b = ball()
	local character = player.Character
	local body = character and character.PrimaryPart
	local words = ""
	if Builder.failed then
		words = "Drawing stopped: " .. Builder.failed
	elseif progress.done < progress.total then
		words = `Drawing {progress.done} of {progress.total}`
	end
	if charging then
		words = "Power " .. string.rep("●", math.clamp(math.ceil((os.clock() - charging) / 0.9 * 8), 1, 8))
	elseif words == "" and b and body and (b.Position - body.Position).Magnitude < 2.6 * K then
		words = "Hold F to kick · Q and E curl it"
	end
	Hud.state(words)
end)
