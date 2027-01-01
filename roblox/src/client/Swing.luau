--!strict
-- Hangs the leaves of the doors, swings them or slides them, and shows the car behind a lift's while they are open. Every device turns its own, for everybody it can see, so a door also
-- gives way to other players. Nothing here is solid: the walls and the doorways are, and the server has the cars'.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Doors = require(root.shared.Doors)
local Scale = require(root.shared.Scale)
local Mesher = require(script.Parent.Mesher)

local Swing = {}

local K = Scale.metre
--- Leaves are hung when their door is this near, in metres, and taken down again beyond the second.
local near, far = 35, 45

type Hung = { door: Doors.Door, leaves: { Doors.Leaf }, angle: number, parts: { { BasePart } }?, set: { { CFrame } }, car: { Part }? }
local hung: { Hung } = {}
local holder = Instance.new("Folder")
holder.Name = "StadiumDoors"

local function piece(name: string, size: Vector3, color: Color3, material: Enum.Material): Part
	local part = Instance.new("Part")
	part.Name = name
	part.Anchored = true
	part.CanCollide = false
	part.CanQuery = false
	part.CanTouch = false
	part.Color = color
	part.Material = material
	part.Size = size * K
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	return part
end

local metal, dark, pane = Color3.fromRGB(201, 206, 209), Color3.fromRGB(34, 40, 44), Color3.fromRGB(190, 212, 222)
--- A leaf as the app draws it (src/render/doors.ts): the slab, and on each face a window, a bar to push and a plate to
--- kick. Places are from the hinge, along the leaf, up, and out from its face.
local function leaf(wide: number, high: number, color: Color3, plain: boolean): ({ BasePart }, { CFrame })
	local parts: { BasePart }, set: { CFrame } = {}, {}
	local function add(part: Part, along: number, up: number, out: number)
		part.Parent = holder
		table.insert(parts, part)
		table.insert(set, CFrame.new(Vector3.new(along * wide, up * high, out) * K))
	end
	add(piece("Door", Vector3.new(wide, high * 0.994, Doors.thick), color, Enum.Material.SmoothPlastic), 0.5, 0.5, 0)
	if plain then
		return parts, set
	end
	add(piece("Window frame", Vector3.new(0.2 * wide, 0.28 * high, Doors.thick + 0.016), dark, Enum.Material.SmoothPlastic), 0.78, 0.73, 0)
	add(piece("Window", Vector3.new(0.16 * wide, 0.26 * high, Doors.thick + 0.022), pane, Enum.Material.Glass), 0.78, 0.73, 0)
	add(piece("Kick plate", Vector3.new(0.94 * wide, 0.12 * high, Doors.thick + 0.014), metal, Enum.Material.Metal), 0.5, 0.07, 0)
	for _, side in { -1, 1 } do
		add(piece("Push bar", Vector3.new(0.8 * wide, 0.022 * high, 0.03), metal, Enum.Material.Metal), 0.5, 0.44, side * (Doors.thick / 2 + 0.034))
	end
	return parts, set
end

--- Puts every piece of a door where its angle has it.
local function pose(h: Hung, parts: { BasePart }, places: { CFrame })
	if not h.parts then
		return
	end
	for i in h.leaves do
		local f = Doors.at(h.door, i, h.angle)
		local along = Vector3.new(f.ax, 0, f.az).Unit
		local hinge = CFrame.fromMatrix(Vector3.new(f.x, f.y, f.z) * K, along, Vector3.yAxis)
		for j, part in h.parts[i] do
			table.insert(parts, part)
			table.insert(places, hinge * h.set[i][j])
		end
	end
end

--- The car behind a lift door, drawn only while the door is open, as a glass shaft would show it standing there.
local function car(door: Doors.Door): { Part }
	local out, at = {}, Doors.carFrame(door, K)
	for _, box in Doors.car do
		local part =
			piece("Lift car", Vector3.new(box.dx, box.dy, box.dz), Mesher.shown(Doors.tone(box), false), if box.lit then Enum.Material.Neon else Enum.Material.SmoothPlastic)
		part.CFrame = at * CFrame.new(Vector3.new(box.x, box.y + box.dy / 2, box.z) * K)
		part.Parent = holder
		table.insert(out, part)
	end
	return out
end
local function clear(h: Hung)
	for _, part in h.car or {} do
		part:Destroy()
	end
	h.car = nil
end

local function hang(h: Hung)
	local color = Mesher.shown(Doors.tone(h.door), false)
	local all = {}
	for i, f in h.leaves do
		local parts, set = leaf(f.wide, h.door.high, color, h.door.slide == true)
		all[i], h.set[i] = parts, set
	end
	h.parts = all
end
local function unhang(h: Hung)
	for _, parts in h.parts or {} do
		for _, part in parts do
			part:Destroy()
		end
	end
	clear(h)
	h.parts, h.angle = nil, 0
end

--- Hangs the doors of a design in place of the last one's.
function Swing.show(p: any, l: any)
	for _, h in hung do
		unhang(h)
	end
	hung = {}
	for _, door in Doors.of(p, l) do
		table.insert(hung, { door = door, leaves = Doors.leaves(door), angle = 0, set = {} })
	end
end

--- Where the feet of everyone this device can see are, in metres.
local function feet(): { Vector3 }
	local out = {}
	for _, player in Players:GetPlayers() do
		local character = player.Character
		local body = character and character.PrimaryPart
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if body and humanoid then
			table.insert(out, (body.Position - Vector3.yAxis * (humanoid.HipHeight + body.Size.Y / 2)) / K)
		end
	end
	return out
end

function Swing.start()
	holder.Parent = workspace
	RunService.PreRender:Connect(function(seconds: number)
		local camera = workspace.CurrentCamera
		if not camera or #hung == 0 then
			return
		end
		local from, people = camera.Focus.Position / K, feet()
		local parts: { BasePart }, places: { CFrame } = {}, {}
		for _, h in hung do
			local away = (Vector3.new(h.door.x, h.door.y, h.door.z) - from).Magnitude
			if h.parts and away > far then
				unhang(h)
			elseif not h.parts and away < near then
				hang(h)
				pose(h, parts, places)
			end
			if h.parts then
				local angle = Doors.turn(h.door, h.angle, people, math.min(seconds, 0.1))
				if angle ~= h.angle then
					h.angle = angle
					if h.door.slide and angle == 0 then
						clear(h)
					elseif h.door.slide and not h.car then
						h.car = car(h.door)
					end
					pose(h, parts, places)
				end
			end
		end
		if #parts > 0 then
			workspace:BulkMoveTo(parts, places, Enum.BulkMoveMode.FireCFrameChanged)
		end
	end)
end

return Swing
