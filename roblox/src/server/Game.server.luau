--!strict
-- The server's part of the game: it keeps the one design everyone in the server shares, checks every change a player
-- asks for, makes what can be stood on, runs the lifts and the escalators, and runs the ball. What the stadium looks
-- like is drawn on each player's own device from the same design; see client/Builder.
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Designs = require(root.shared.Designs)
local Flight = require(root.shared.Flight)
local Scale = require(root.shared.Scale)
local Solid = require(root.shared.Solid)
local Arrival = require(root.shared.Arrival)
local Transit = require(root.shared.Transit)
local Venue = require(root.shared.Venue)
local plan = require(root.studio.engine.plan)

local K = Scale.metre
workspace.Gravity = Scale.gravity

local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
local function remote(class: string, name: string): any
	local r = Instance.new(class)
	r.Name = name
	r.Parent = remotes
	return r
end
local getDesign: RemoteFunction = remote("RemoteFunction", "Design")
local changed: RemoteEvent = remote("RemoteEvent", "Changed")
local edit: RemoteEvent = remote("RemoteEvent", "Edit")
local refused: RemoteEvent = remote("RemoteEvent", "Refused")
local kick: RemoteEvent = remote("RemoteEvent", "Kick")
local resetBall: RemoteEvent = remote("RemoteEvent", "ResetBall")
local scored: RemoteEvent = remote("RemoteEvent", "Scored")
remotes:SetAttribute("Home", 0)
remotes:SetAttribute("Away", 0)
remotes:SetAttribute("Solid", 0)
remotes.Parent = root

-- Designs saved from the web app and dropped in the `designs` folder.
local own: { any } = {}
local folder = root:FindFirstChild("designs")
local modules = if folder then folder:GetChildren() else {}
table.sort(modules, function(a, b)
	return a.Name < b.Name
end)
for _, module in modules do
	if module:IsA("ModuleScript") then
		local ok, design = pcall(function()
			return Designs.checked(require(module) :: any)
		end)
		if ok then
			table.insert(own, design)
		else
			warn(`Stadium Studio: designs/{module.Name} was left out. {design}`)
		end
	end
end

-- Their names, for the list of venues every player is shown.
local ownNames: { string } = {}
for _, made in own do
	table.insert(ownNames, tostring(made.name))
end
remotes:SetAttribute("Own", HttpService:JSONEncode(ownNames))

local design: any = Designs.open(1, own)
local layout: any = Venue.solve(design)
local revision = 1
local encoded = HttpService:JSONEncode(design)

local world = Instance.new("Folder")
world.Name = "Stadium"
world.Parent = workspace
local solids = Instance.new("Folder")
solids.Name = "Solid"
solids.Parent = world

-- The land the stadium stands on. Its top is where the app draws the ground.
local groundTop = -0.675
local land = Instance.new("Model")
land.Name = "Ground"
land.Parent = world
-- One part can be 2048 studs across, which is 573 metres; the largest venues spread wider, so there are four.
for _, corner in { Vector3.new(1, 0, 1), Vector3.new(-1, 0, 1), Vector3.new(1, 0, -1), Vector3.new(-1, 0, -1) } do
	local ground = Instance.new("Part")
	ground.Name = "Ground"
	ground.Anchored = true
	ground.Size = Vector3.new(2048, 8, 2048)
	ground.Position = Vector3.new(corner.X * 1024, groundTop * K - 4, corner.Z * 1024)
	ground.Material = Enum.Material.Grass
	ground.Color = Color3.fromRGB(118, 146, 98)
	ground.CastShadow = false
	ground.Parent = land
end

-- Trees round the outside, so that the stadium stands in a place and not on a bare plain.
local trees = Instance.new("Model")
trees.Name = "Trees"
trees.Parent = world
local planted = -1
local greens = { Color3.fromRGB(78, 124, 66), Color3.fromRGB(94, 140, 74), Color3.fromRGB(66, 110, 62), Color3.fromRGB(110, 150, 80) }
--- Plants the trees outside a circle `reach` metres from the middle, leaving the way in from the south clear.
local function plant(reach: number, seed: number)
	local ring = math.ceil(reach / 10) * 10
	if ring == planted then
		return
	end
	planted = ring
	trees:ClearAllChildren()
	local random = Random.new(seed)
	local count = math.clamp(math.round(ring * 0.9), 60, 260)
	for _ = 1, count do
		local angle = random:NextNumber(0, math.pi * 2)
		local far = ring + 8 + 150 * random:NextNumber() ^ 1.6
		local x, z = math.cos(angle) * far, math.sin(angle) * far
		local tall = random:NextNumber(3, 6.5)
		local crown = random:NextNumber(4, 7.5)
		local tone = greens[random:NextInteger(1, #greens)]
		-- The south approach is +X here; nobody should arrive facing a trunk.
		if x > 0 and math.abs(z) < 14 then
			continue
		end
		local trunk = Instance.new("Part")
		trunk.Name = "Trunk"
		trunk.Shape = Enum.PartType.Cylinder
		trunk.Anchored = true
		trunk.Material = Enum.Material.Wood
		trunk.Color = Color3.fromRGB(92, 72, 54)
		trunk.Size = Vector3.new(tall * K, 0.45 * K, 0.45 * K)
		trunk.CFrame = CFrame.new(Vector3.new(x, groundTop + tall / 2, z) * K) * CFrame.Angles(0, 0, math.pi / 2)
		trunk.Parent = trees
		for layer = 0, 1 do
			local leaves = Instance.new("Part")
			leaves.Name = "Leaves"
			leaves.Shape = Enum.PartType.Ball
			leaves.Anchored = true
			leaves.CanCollide = false
			leaves.Material = Enum.Material.LeafyGrass
			leaves.Color = tone
			local across = crown * (1 - 0.32 * layer)
			leaves.Size = Vector3.one * across * K
			leaves.Position = Vector3.new(x + layer * random:NextNumber(-0.8, 0.8), groundTop + tall + crown * (0.28 + 0.42 * layer), z + layer * random:NextNumber(-0.8, 0.8)) * K
			leaves.Parent = trees
		end
	end
end

--- One unseen block of the ground. `carry` is the way it takes whoever stands on it, for the step of an escalator: a
--- part that is held still and given a speed moves nothing but what rests on it.
local function plate(model: Instance, cframe: CFrame, size: Vector3, carry: Vector3?)
	local part = Instance.new("Part")
	part.Anchored = true
	part.Transparency = 1
	part.CastShadow = false
	part.CanTouch = false
	part.Size = size
	part.CFrame = cframe
	if carry then
		part.Name = "Step"
		part.AssemblyLinearVelocity = carry
	end
	part.Parent = model
end
local wedge = Instance.new("WedgePart")
wedge.Anchored = true
wedge.Transparency = 1
wedge.CastShadow = false
wedge.CanTouch = false
--- A level triangle, as the two wedges that fill it.
local function triangle(model: Instance, a: Vector3, b: Vector3, c: Vector3, thick: number)
	local ab, ac, bc = b - a, c - a, c - b
	local abd, acd, bcd = ab:Dot(ab), ac:Dot(ac), bc:Dot(bc)
	if abd > acd and abd > bcd then
		c, a = a, c
	elseif acd > bcd and acd > abd then
		a, b = b, a
	end
	ab, ac, bc = b - a, c - a, c - b
	local right = ac:Cross(ab)
	if right.Magnitude < 1e-6 or bc.Magnitude < 1e-6 then
		return
	end
	right = right.Unit
	local up = bc:Cross(right).Unit
	local back = bc.Unit
	local height = math.abs(ab:Dot(up))
	-- The wedges sit under the surface, whichever way it was wound.
	local down = Vector3.new(0, -thick / 2, 0)
	local one = wedge:Clone()
	one.Size = Vector3.new(thick, height, math.abs(ab:Dot(back)))
	one.CFrame = CFrame.fromMatrix((a + b) / 2 + down, right, up, back)
	one.Parent = model
	local other = wedge:Clone()
	other.Size = Vector3.new(thick, height, math.abs(ac:Dot(back)))
	other.CFrame = CFrame.fromMatrix((a + c) / 2 + down, -right, up, -back)
	other.Parent = model
end

local built: { [string]: { mark: number, model: Model } } = {}
local read = buffer.readf32
--- Makes what can be stood on for the design as it is now, a piece at a time, leaving alone the pieces an edit did not move.
local function solidify()
	local mine = revision
	local started = os.clock()
	local seen: { [string]: boolean } = {}
	local made, kept = 0, 0
	local slice = os.clock()
	local belts = Transit.belts(layout)
	local steps = 0
	for _, job in Venue.ground(design, layout) do
		local plates = Solid.plates(job.draw(false))
		local mark = Solid.mark(plates)
		seen[job.key] = true
		local old = built[job.key]
		if old and old.mark == mark then
			kept += 1
		else
			local model = Instance.new("Model")
			model.Name = job.key
			for i = 0, plates.count - 1 do
				local at = i * 60
				local function v(n: number): Vector3
					return Vector3.new(read(plates.boxes, at + n * 12), read(plates.boxes, at + n * 12 + 4), read(plates.boxes, at + n * 12 + 8))
				end
				local middle, metres = v(0), v(3)
				local size = metres * K
				local x, y = v(1), v(2)
				-- The steps of an escalator are in the concourse it leaves from.
				local carry: Vector3? = nil
				if job.rooms and y.Y > 0.6 and #belts > 0 then
					local vx, vz = Transit.moving(belts, middle.X, middle.Y + y.Y * metres.Y / 2, middle.Z, metres.X, metres.Z)
					if vx and vz then
						carry = Vector3.new(vx, 0, vz) * K
						steps += 1
					end
				end
				plate(
					model,
					CFrame.fromMatrix(middle * K, x, y, x:Cross(y)),
					Vector3.new(math.clamp(size.X, 0.05, 2048), math.clamp(size.Y, 0.05, 2048), math.clamp(size.Z, 0.05, 2048)),
					carry
				)
			end
			for i = 0, plates.triangleCount - 1 do
				local at = i * 36
				local function v(n: number): Vector3
					return Vector3.new(read(plates.triangles, at + n * 12), read(plates.triangles, at + n * 12 + 4), read(plates.triangles, at + n * 12 + 8)) * K
				end
				triangle(model, v(0), v(1), v(2), Solid.floor * K)
			end
			if old then
				old.model:Destroy()
			end
			model.Parent = solids
			built[job.key] = { mark = mark, model = model }
			made += plates.count + plates.triangleCount * 2
		end
		if os.clock() - slice > 0.02 then
			task.wait()
			slice = os.clock()
			if revision ~= mine then
				return
			end
		end
	end
	for key, piece in built do
		if not seen[key] then
			piece.model:Destroy()
			built[key] = nil
		end
	end
	remotes:SetAttribute("Solid", mine)
	print(
		`Stadium Studio: {design.name}, {layout.total} seats. {made} solid parts made, {steps} of them moving steps, and {kept} pieces kept in {math.round(
			(os.clock() - started) * 1000
		)} ms.`
	)
end

-- The ball.
local ball: Part? = nil
local spec = Flight.ball(design.sport.kind)
local goalParts = Instance.new("Folder")
goalParts.Name = "Goals"
goalParts.Parent = world
local frozen = 0
local function spot(): Vector3
	local ev = layout.event
	return Vector3.new(0, (ev.platformH + spec.radius + 0.4) * K, ev.centerZ * K)
end
local function placeBall()
	local b = ball
	if b then
		b.AssemblyLinearVelocity = Vector3.zero
		b.AssemblyAngularVelocity = Vector3.zero
		b.CFrame = CFrame.new(spot())
	end
end
local function makeBall()
	if ball then
		ball:Destroy()
	end
	spec = Flight.ball(design.sport.kind)
	local b = Instance.new("Part")
	b.Name = "Ball"
	local across = spec.radius * 2 * K
	if spec.flat then
		b.Shape = Enum.PartType.Cylinder
		b.Size = Vector3.new(across * 0.34, across, across)
		b.Color = Color3.fromRGB(24, 24, 26)
	else
		b.Shape = Enum.PartType.Ball
		b.Size = Vector3.one * across
		b.Color = if spec.name == "Basketball"
			then Color3.fromRGB(206, 104, 44)
			elseif spec.name == "Tennis ball" then Color3.fromRGB(214, 232, 72)
			else Color3.fromRGB(245, 244, 238)
	end
	b.Material = if spec.name == "Football" then Enum.Material.SmoothPlastic else Enum.Material.Plastic
	-- Its weight comes into every force below, so only how it bounces and grips is set here.
	b.CustomPhysicalProperties = PhysicalProperties.new(0.6, spec.grip, spec.bounce, 100, 100)
	b.EnableFluidForces = false
	b.CFrame = if spec.flat then CFrame.new(spot()) * CFrame.Angles(0, 0, math.pi / 2) else CFrame.new(spot())
	-- Heard from where the ball is, by everyone near it.
	local thud = Instance.new("Sound")
	thud.Name = "Kick"
	thud.SoundId = "rbxassetid://9119326824"
	thud.Volume = 0.9
	thud.RollOffMode = Enum.RollOffMode.InverseTapered
	thud.RollOffMinDistance = 20
	thud.RollOffMaxDistance = 400
	thud.Parent = b
	b.Parent = world
	b:SetNetworkOwner(nil)
	ball = b
end
--- The frames of the goals, which the drawing shows but the plates leave out as too thin.
local function makeGoals()
	goalParts:ClearAllChildren()
	local kind = design.sport.kind
	local ev = layout.event
	local function bar(from: Vector3, to: Vector3, thick: number)
		local part = Instance.new("Part")
		part.Anchored = true
		part.Transparency = 1
		part.CanTouch = false
		part.Size = Vector3.new(thick * K, thick * K, (to - from).Magnitude * K)
		part.CFrame = CFrame.lookAt((from + to) / 2 * K, to * K)
		part.Parent = goalParts
	end
	if kind == "Soccer" or kind == "Athletics" then
		local z = ev.surfaceLength / 2 * (if kind == "Athletics" then 0.89 else 1)
		for _, side in { -1, 1 } do
			local line = z * side
			for _, x in { -3.66, 3.66 } do
				bar(Vector3.new(x, 0, line), Vector3.new(x, 2.44, line), 0.12)
				bar(Vector3.new(x, 2.44, line), Vector3.new(x, 2.44, line + 1.8 * side), 0.06)
				bar(Vector3.new(x, 0, line + 1.8 * side), Vector3.new(x, 2.44, line + 1.8 * side), 0.06)
			end
			bar(Vector3.new(-3.66, 2.44, line), Vector3.new(3.66, 2.44, line), 0.12)
			-- The net, as one soft wall behind and one above.
			local net = Instance.new("Part")
			net.Anchored = true
			net.Transparency = 1
			net.CanTouch = false
			net.CustomPhysicalProperties = PhysicalProperties.new(0.7, 0.9, 0, 100, 100)
			net.Size = Vector3.new(7.32 * K, 2.44 * K, 0.1 * K)
			net.CFrame = CFrame.new(Vector3.new(0, 1.22, line + 1.85 * side) * K)
			net.Parent = goalParts
			local roof = net:Clone()
			roof.Size = Vector3.new(7.32 * K, 0.1 * K, 1.8 * K)
			roof.CFrame = CFrame.new(Vector3.new(0, 2.5, line + 0.9 * side) * K)
			roof.Parent = goalParts
			for _, x in { -3.7, 3.7 } do
				local wall = net:Clone()
				wall.Size = Vector3.new(0.1 * K, 2.44 * K, 1.8 * K)
				wall.CFrame = CFrame.new(Vector3.new(x, 1.22, line + 0.9 * side) * K)
				wall.Parent = goalParts
			end
		end
	elseif kind == "American football" then
		local z = ev.surfaceLength / 2
		for _, side in { -1, 1 } do
			bar(Vector3.new(-2.82, 3.05, z * side), Vector3.new(2.82, 3.05, z * side), 0.15)
			for _, x in { -2.82, 2.82 } do
				bar(Vector3.new(x, 3.05, z * side), Vector3.new(x, 12.15, z * side), 0.12)
			end
			bar(Vector3.new(0, 0, (z + 1) * side), Vector3.new(0, 2.48, (z + 1) * side), 0.21)
		end
	end
end

--- Whether the ball has just gone into a goal, and whose.
local function goal(before: Vector3, now: Vector3): string?
	local kind = design.sport.kind
	local ev = layout.event
	if kind == "Soccer" or kind == "Athletics" then
		local line = ev.surfaceLength / 2 * (if kind == "Athletics" then 0.89 else 1) + spec.radius
		if math.abs(now.Z) > line and math.abs(before.Z) <= line and math.abs(now.X) < 3.66 and now.Y < 2.44 then
			return if now.Z > 0 then "Home" else "Away"
		end
	elseif kind == "American football" then
		local line = ev.surfaceLength / 2
		if math.abs(now.Z) > line and math.abs(before.Z) <= line and math.abs(now.X) < 2.82 and now.Y > 3.05 then
			return if now.Z > 0 then "Home" else "Away"
		end
	end
	return nil
end

local last = Vector3.zero
RunService.Heartbeat:Connect(function(dt: number)
	local b = ball
	if not b or not b.Parent then
		return
	end
	local v = b.AssemblyLinearVelocity / K
	local w = b.AssemblyAngularVelocity
	if v.Magnitude > 0.05 then
		local ax, ay, az = Flight.acceleration(spec, v.X, v.Y, v.Z, w.X, w.Y, w.Z)
		b:ApplyImpulse(Vector3.new(ax, ay, az) * K * b.AssemblyMass * math.min(dt, 0.05))
		-- The air takes the spin off it as well.
		b.AssemblyAngularVelocity = w * (1 - math.min(1, 0.25 * dt))
	end
	local now = b.Position / K
	local side = if os.clock() > frozen then goal(last, now) else nil
	last = now
	if side then
		local points = if design.sport.kind == "American football" then 3 else 1
		remotes:SetAttribute(side, remotes:GetAttribute(side) + points)
		frozen = os.clock() + 4
		scored:FireAllClients(side, points)
		-- A net takes the pace off a ball; a stiff wall would send it back out.
		if points == 1 then
			b.AssemblyLinearVelocity *= 0.25
		end
		task.delay(3.2, placeBall)
	elseif now.Y < -8 or now.Magnitude > layout.radius * 1.6 + 60 then
		placeBall()
	end
end)

--- How often a player may do a thing: `most` times, earned back at `each` a second.
local allowance: { [Player]: { [string]: { left: number, at: number } } } = {}
local function may(player: Player, what: string, most: number, each: number): boolean
	local mine = allowance[player] or {}
	allowance[player] = mine
	local a = mine[what] or { left = most, at = os.clock() }
	mine[what] = a
	a.left = math.min(most, a.left + (os.clock() - a.at) * each)
	a.at = os.clock()
	if a.left < 1 then
		return false
	end
	a.left -= 1
	return true
end
Players.PlayerRemoving:Connect(function(player)
	allowance[player] = nil
end)

kick.OnServerEvent:Connect(function(player: Player, aim: any, power: any, curl: any)
	local b = ball
	local character = player.Character
	local body = character and character.PrimaryPart
	if not b or not body or typeof(aim) ~= "Vector3" or type(power) ~= "number" or type(curl) ~= "number" then
		return
	end
	if power ~= power or curl ~= curl or aim ~= aim or aim.Magnitude < 0.5 or aim.Magnitude > 1.5 or not may(player, "kick", 3, 3) then
		return
	end
	-- Within a stride of it, and it not already flying past.
	if (b.Position - body.Position).Magnitude > 2.6 * K or os.clock() < frozen - 0.8 then
		return
	end
	local dir = aim.Unit
	dir = Vector3.new(dir.X, math.clamp(dir.Y, if spec.flat then 0 else 0.02, 0.85), dir.Z).Unit
	local speed, spin = Flight.kick(spec, power, curl)
	local flatAim = Vector3.new(dir.X, 0, dir.Z)
	local right = if flatAim.Magnitude > 1e-3 then flatAim.Unit:Cross(Vector3.yAxis) else Vector3.xAxis
	b:SetNetworkOwner(nil)
	b.AssemblyLinearVelocity = dir * speed * K
	-- Backspin for a lofted ball, and the player's curl about the upright.
	b.AssemblyAngularVelocity = right * (dir.Y * 55 * math.clamp(power, 0, 1)) - Vector3.yAxis * spin
	local thud = b:FindFirstChild("Kick")
	if thud and thud:IsA("Sound") then
		thud.PlaybackSpeed = 0.9 + 0.25 * math.clamp(power, 0, 1)
		thud:Play()
	end
end)
resetBall.OnServerEvent:Connect(function(player: Player)
	if may(player, "reset", 2, 0.5) then
		placeBall()
	end
end)

-- The lifts. A car is not drawn moving and its doors stay shut, as in the app: someone at a door asks for the floor
-- above or below and is set down in front of the same door there, facing out.
local liftParts = Instance.new("Folder")
liftParts.Name = "Lifts"
liftParts.Parent = world
local ride: (player: Player, lift: Transit.Lift, floor: number, by: number) -> ()
local function makeLifts()
	liftParts:ClearAllChildren()
	for _, lift in Transit.lifts(layout) do
		for floor, stop in lift.stops do
			-- Something to ask at: on the door, at the height of a hand.
			local call = Instance.new("Part")
			call.Name = "Lift"
			call.Anchored = true
			call.Transparency = 1
			call.CanCollide = false
			call.CanTouch = false
			call.CanQuery = false
			call.Size = Vector3.one
			call.Position = Vector3.new(stop.x + stop.nx * Transit.door.stand, stop.y + 1.1, stop.z + stop.nz * Transit.door.stand) * K
			for _, by in { 1, -1 } do
				if not lift.stops[floor + by] then
					continue
				end
				local ask = Instance.new("ProximityPrompt")
				ask.Name = if by > 0 then "Up" else "Down"
				ask.ObjectText = `Lift · floor {floor} of {#lift.stops}`
				ask.ActionText = if by > 0 then `Up to floor {floor + 1}` else `Down to floor {floor - 1}`
				-- E and Q bend a kick, and the first gamepad button kicks.
				ask.KeyboardKeyCode = if by > 0 then Enum.KeyCode.R else Enum.KeyCode.C
				ask.GamepadKeyCode = if by > 0 then Enum.KeyCode.DPadUp else Enum.KeyCode.DPadDown
				ask.UIOffset = Vector2.new(0, -42 * by)
				ask.HoldDuration = 0
				-- The ground between a player's camera and the door is unseen, but it is there.
				ask.RequiresLineOfSight = false
				ask.MaxActivationDistance = (Transit.door.stand + Transit.door.reach) * K
				ask.Triggered:Connect(function(player: Player)
					ride(player, lift, floor, by)
				end)
				ask.Parent = call
			end
			call.Parent = liftParts
		end
	end
end

--- Where a new player stands: outside the south stand, looking at it.
local spawn = Instance.new("SpawnLocation")
spawn.Name = "Arrival"
spawn.Anchored = true
spawn.Transparency = 1
spawn.CanCollide = false
spawn.CanTouch = false
spawn.CanQuery = false
spawn.Size = Vector3.new(8, 1, 8)
spawn.Parent = world
local function placeSpawn()
	local at = Arrival.place(design, layout)
	local here = Vector3.new(at.x, at.y, at.z) * K
	spawn.CFrame = CFrame.lookAt(here, Vector3.new(0, here.Y, 0))
	-- The page's way back outside comes here too, wherever the street is.
	remotes:SetAttribute("Arrival", Vector3.new(at.x, at.y, at.z))
	-- The trees start beyond the plinth and beyond where people arrive.
	local reach = at.reach
	plant(reach, design.seed or 1)
end

function ride(player: Player, lift: Transit.Lift, floor: number, by: number)
	local from, to = lift.stops[floor], lift.stops[floor + by]
	local character = player.Character
	local body = character and character.PrimaryPart
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not from or not to or not character or not body or not humanoid or humanoid.Health <= 0 or not may(player, "lift", 2, 1) then
		return
	end
	-- They have to be at this door, on this floor. How far their middle is above their feet depends on their figure,
	-- so the floor is told by the middle being above it and under the floor over it.
	local here = body.Position / K
	local above = here.Y - from.y
	if math.sqrt((here.X - from.x) ^ 2 + (here.Z - from.z) ^ 2) > Transit.door.stand + Transit.door.reach + 1 or above < 0 or above > 2.6 then
		return
	end
	-- Set down as high above the new floor as they stood above the old one, so nobody arrives in it or drops onto it.
	local at = Vector3.new(to.x, to.y + math.min(above, 1.6), to.z) * K
	character:PivotTo(CFrame.lookAt(at, at - Vector3.new(to.nx, 0, to.nz)))
	body.AssemblyLinearVelocity = Vector3.zero
end

local pending = false
local function rebuild()
	if pending then
		return
	end
	pending = true
	task.defer(function()
		pending = false
		solidify()
	end)
end
--- Takes a design as the one everybody is in. `moved` is for a different venue altogether, where nobody can be left
--- standing where they were: what was a seat may now be the inside of a wall.
local function adopt(next: any, by: Player?, moved: boolean?)
	local sport = design.sport.kind
	local length, width = layout.event.surfaceLength, layout.event.surfaceWidth
	design = next
	layout = Venue.solve(design)
	revision += 1
	encoded = HttpService:JSONEncode(design)
	local fresh = sport ~= design.sport.kind or not ball
	if fresh then
		makeBall()
		remotes:SetAttribute("Home", 0)
		remotes:SetAttribute("Away", 0)
	end
	makeGoals()
	makeLifts()
	-- A change of colour or of light leaves a game in play as it is.
	if fresh or moved or length ~= layout.event.surfaceLength or width ~= layout.event.surfaceWidth then
		placeBall()
	end
	placeSpawn()
	if moved then
		remotes:SetAttribute("Home", 0)
		remotes:SetAttribute("Away", 0)
		local n = 0
		for _, player in Players:GetPlayers() do
			local character = player.Character
			if character then
				local at = Vector3.new(4 + 1.5 * (n % 8), layout.event.platformH + 1.6, layout.event.centerZ + 1.5 * math.floor(n / 8)) * K
				character:PivotTo(CFrame.lookAt(at, Vector3.new(0, at.Y, layout.event.centerZ * K)))
				n += 1
			end
		end
	end
	changed:FireAllClients(encoded, revision, if by then by.DisplayName else nil)
	rebuild()
end

getDesign.OnServerInvoke = function()
	return encoded, revision
end
edit.OnServerEvent:Connect(function(player: Player, change: any)
	if not may(player, "edit", 4, 2) then
		refused:FireClient(player, "One change at a time.")
		return
	end
	local ok, result = pcall(Designs.apply, design, change, own)
	if ok then
		adopt(result, player, type(change) == "table" and change.kind == "venue")
	else
		refused:FireClient(player, tostring(result))
	end
end)

adopt(design)
