--!strict
--!native
--!optimize 2
-- What can be stood on and what stops you, worked out from the drawing itself: every panel that faces up becomes a
-- floor plate under it, and every tall panel that faces sideways a wall plate behind it. The server makes one unseen
-- part for each, so players and the ball meet the building exactly where it is drawn.
local Solid = {}

local read = buffer.readf32
local sqrt, min, max, abs = math.sqrt, math.min, math.max, math.abs

--- Floors are this thick below what is drawn, and walls this thick behind it, in metres.
Solid.floor = 0.3
Solid.wall = 0.2

export type Plates = {
	--- Fifteen numbers a plate: its middle, the way it runs, the way it faces, then how long, how thick and how wide it is.
	boxes: buffer,
	count: number,
	--- Nine numbers a triangle: a level floor that is not four-sided.
	triangles: buffer,
	triangleCount: number,
}

local skipLayer = { roof = true, lighting = true, crowd = true, seats = true, equipment = true, site = true }
local skipFinish = { lamp = true, graphic = true, plants = true, crowd = true, water = true }

--- Whether a part of the drawing is something a player could walk into.
function Solid.takes(part: any): boolean
	return not skipLayer[part.layer] and not skipFinish[part.finish] and part.name ~= "Playing equipment"
end

function Solid.plates(parts: { any }): Plates
	local total = 0
	for _, part in parts do
		if Solid.takes(part) then
			total += part.geometry.panels
		end
	end
	local boxes, triangles = buffer.create(max(1, total) * 60), buffer.create(max(1, total) * 36)
	local n, t = 0, 0
	for _, part in parts do
		if not Solid.takes(part) then
			continue
		end
		local data = part.geometry.data
		for k = 0, part.geometry.panels - 1 do
			local at = k * 80
			local nx, ny, nz = read(data, at + 48), read(data, at + 52), read(data, at + 56)
			local ax, ay, az = read(data, at), read(data, at + 4), read(data, at + 8)
			local bx, by, bz = read(data, at + 12), read(data, at + 16), read(data, at + 20)
			local cx, cy, cz = read(data, at + 24), read(data, at + 28), read(data, at + 32)
			if read(data, at + 76) == 3 then
				-- A level triangle of some size: the ground inside a bowl, a floor with a corner cut off.
				local ux, uz, vx, vz = bx - ax, bz - az, cx - ax, cz - az
				if ny > 0.99 and abs(ux * vz - uz * vx) >= 1 then
					local to = t * 36
					buffer.copy(triangles, to, data, at, 36)
					t += 1
				end
				continue
			end
			local dx, dy, dz = read(data, at + 36), read(data, at + 40), read(data, at + 44)
			local floor = ny > 0.6
			if not floor and abs(ny) >= 0.35 then
				continue
			end
			-- Along the longer side, kept square to the way the panel faces.
			local ux, uy, uz = bx - ax, by - ay, bz - az
			local wx, wy, wz = dx - ax, dy - ay, dz - az
			if wx * wx + wy * wy + wz * wz > ux * ux + uy * uy + uz * uz then
				ux, uy, uz = wx, wy, wz
			end
			local dot = ux * nx + uy * ny + uz * nz
			ux, uy, uz = ux - nx * dot, uy - ny * dot, uz - nz * dot
			local length = sqrt(ux * ux + uy * uy + uz * uz)
			if length < 1e-6 then
				continue
			end
			ux, uy, uz = ux / length, uy / length, uz / length
			wx, wy, wz = ny * uz - nz * uy, nz * ux - nx * uz, nx * uy - ny * ux
			local u0, u1, w0, w1 = 0, 0, 0, 0
			local function reach(x: number, y: number, z: number)
				local px, py, pz = x - ax, y - ay, z - az
				local u, w = px * ux + py * uy + pz * uz, px * wx + py * wy + pz * wz
				u0, u1, w0, w1 = min(u0, u), max(u1, u), min(w0, w), max(w1, w)
			end
			reach(bx, by, bz)
			reach(cx, cy, cz)
			reach(dx, dy, dz)
			local long, wide = u1 - u0, w1 - w0
			local thick
			if floor then
				if min(long, wide) < 0.2 or long * wide < 0.15 then
					continue
				end
				thick = Solid.floor
			else
				local tall = max(ay, by, cy, dy) - min(ay, by, cy, dy)
				if tall < 0.9 or max(long, wide) < 0.6 or min(long, wide) < 0.5 then
					continue
				end
				thick = Solid.wall
			end
			local mu, mw = (u0 + u1) / 2, (w0 + w1) / 2
			local to = n * 60
			local function put(i: number, x: number)
				buffer.writef32(boxes, to + i * 4, x)
			end
			put(0, ax + ux * mu + wx * mw - nx * thick / 2)
			put(1, ay + uy * mu + wy * mw - ny * thick / 2)
			put(2, az + uz * mu + wz * mw - nz * thick / 2)
			put(3, ux)
			put(4, uy)
			put(5, uz)
			put(6, nx)
			put(7, ny)
			put(8, nz)
			put(9, long)
			put(10, thick)
			put(11, wide)
			n += 1
		end
	end
	return { boxes = boxes, count = n, triangles = triangles, triangleCount = t }
end

--- A number that changes when the plates do, to tell whether a piece has to be made again.
function Solid.mark(plates: Plates): number
	local sum = plates.count * 7919 + plates.triangleCount * 104729
	for i = 0, plates.count * 15 - 1, 5 do
		sum = (sum * 31 + read(plates.boxes, i * 4) * 1000) % 2147483647
	end
	for i = 0, plates.triangleCount * 9 - 1, 3 do
		sum = (sum * 31 + read(plates.triangles, i * 4) * 1000) % 2147483647
	end
	return sum
end

return Solid
