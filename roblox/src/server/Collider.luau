--!strict
--!native
--!optimize 2
-- Turn a piece of solved geometry into the native solids used by both
-- the server and the Studio collision checks.
local root = game:GetService("ReplicatedStorage"):WaitForChild("Stadium")
local Scale = require(root.shared.Scale)
local Transit = require(root.shared.Transit)
local Solid = require(root.shared.Solid)
local K = Scale.metre
local read = buffer.readf32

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
--- A triangular floor, as the two wedges that fill it.
local function triangle(model: Instance, a: Vector3, b: Vector3, c: Vector3, thick: number)
	local ab, ac, bc = b - a, c - a, c - b
	local abd, acd, bcd = ab:Dot(ab), ac:Dot(ac), bc:Dot(bc)
	if abd >= acd and abd >= bcd then
		c, a = a, c
	elseif acd >= bcd then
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
	-- Extrude along the face normal. A vertical offset on a sloped
	-- landing would leave its upper edges proud of the drawn floor.
	local down = right * (if right.Y > 0 then -thick / 2 else thick / 2)
	local function half(point: Vector3, axis: Vector3, side: Vector3)
		local length = math.abs((point - a):Dot(axis))
		if length < 1e-4 or height < 1e-4 then
			return
		end
		local piece = wedge:Clone()
		piece.Size = Vector3.new(thick, height, length)
		piece.CFrame = CFrame.fromMatrix((a + point) / 2 + down, side, up, axis)
		piece.Parent = model
	end
	half(b, back, right)
	half(c, -back, -right)
end

return function(model: Instance, plates: Solid.Plates, belts: { Transit.Belt }?): number
	local steps = 0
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
		if belts and y.Y > 0.6 and #belts > 0 then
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
		local at = i * 40
		local function v(n: number): Vector3
			return Vector3.new(read(plates.triangles, at + n * 12), read(plates.triangles, at + n * 12 + 4), read(plates.triangles, at + n * 12 + 8)) * K
		end
		triangle(model, v(0), v(1), v(2), read(plates.triangles, at + 36) * K)
	end
	return steps
end
