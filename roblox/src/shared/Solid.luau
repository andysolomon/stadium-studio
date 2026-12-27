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
	--- Ten numbers per triangle, three corners followed by plate depth.
	triangles: buffer,
	triangleCount: number,
}

local skipLayer = { roof = true, lighting = true, crowd = true, seats = true, equipment = true, site = true }
local skipFinish = { lamp = true, graphic = true, plants = true, crowd = true, water = true }

--- Whether a part of the drawing is something a player could walk into.
function Solid.takes(part: any): boolean
	-- Some surveyed canopies include the podium, its street glazing and
	-- bearing blades in the roof job. Keep those solid down to grade.
	if part.layer == "roof" then
		return part.name == "Surveyed roof" or part.name == "Surveyed roof glazing" or part.name == "Surveyed roof framing"
	end
	return not skipLayer[part.layer] and not skipFinish[part.finish] and part.name ~= "Playing equipment"
end

function Solid.plates(parts: { any }): Plates
	local total = 0
	for _, part in parts do
		if Solid.takes(part) then
			total += part.geometry.panels
		end
	end
	local boxes, triangles = buffer.create(max(1, total) * 60), buffer.create(max(1, total) * 80)
	local n, t = 0, 0
	for _, part in parts do
		if not Solid.takes(part) then
			continue
		end
		local data = part.geometry.data
		-- A tunnel roof can be much thinner than a concourse slab.
		local depth = part.plateDepth or Solid.floor
		local support = part.layer == "structure" or part.layer == "facade" or part.layer == "roof"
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
					local to = t * 40
					buffer.copy(triangles, to, data, at, 36)
					buffer.writef32(triangles, to + 36, depth)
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
			-- How thick the plate is, and how far its face stands back from what is drawn.
			local thick, back = 0, 0
			-- A floor that is not square, where a concourse or a ramp turns a corner, would as a box reach past its own
			-- edges, into a stairwell beside it or over the run below. It is made as its two halves.
			local px, py, pz, qx, qy, qz = cx - ax, cy - ay, cz - az, dx - bx, dy - by, dz - bz
			local sx, sy, sz = py * qz - pz * qy, pz * qx - px * qz, px * qy - py * qx
			local spare = long * wide - sqrt(sx * sx + sy * sy + sz * sz) / 2
			if floor and spare > 0.25 and spare > long * wide * 0.07 then
				local to = t * 40
				buffer.copy(triangles, to, data, at, 36)
				buffer.writef32(triangles, to + 36, depth)
				buffer.copy(triangles, to + 40, data, at, 12)
				buffer.copy(triangles, to + 52, data, at + 24, 24)
				buffer.writef32(triangles, to + 76, depth)
				t += 2
				continue
			end
			if floor then
				-- A narrow strip is kept when it is long: floors are drawn in strips, and a gap between two is a hole. So
				-- is the top of a handrail, which under it becomes the bar that keeps people on a stair.
				if min(long, wide) < 0.01 or long * wide < 0.15 and (max(long, wide) < 1 or min(long, wide) < 0.04) then
					continue
				end
				thick = depth
			else
				-- How tall it stands at any one place along it. The side of a sloping rail or trim climbs a long way from
				-- end to end and is still only a hand's width tall, so it is measured straight up through its middle.
				local tall = min(long / max(abs(uy), 1e-6), wide / max(abs(wy), 1e-6))
				-- A narrow structural post can still stop a player. Keep it
				-- without turning every fitting or strip of trim into a wall.
				local width = if support and tall >= 1.3 then 0.18 else 0.5
				if tall < 0.9 or max(long, wide) < 0.6 or min(long, wide) < width then
					continue
				end
				thick = Solid.wall
				-- A sheet of glass or a thin partition is drawn with two faces. A plate behind each would stand out past
				-- the other by most of its thickness and narrow the stair or the passage beside it, so the two share one
				-- plate, about the middle of what is drawn. The other face is drawn within a few panels of this one.
				local shared = false
				for j = max(0, k - 8), min(part.geometry.panels - 1, k + 8) do
					local other = j * 80
					if j == k or read(data, other + 76) == 3 then
						continue
					end
					if nx * read(data, other + 48) + ny * read(data, other + 52) + nz * read(data, other + 56) > -0.98 then
						continue
					end
					local ex, ey, ez = read(data, other) - ax, read(data, other + 4) - ay, read(data, other + 8) - az
					local gap = -(ex * nx + ey * ny + ez * nz)
					local u, w = ex * ux + ey * uy + ez * uz, ex * wx + ey * wy + ez * wz
					-- Its far corner too: the other face of this wall is as large as this one, where a sign on it is not.
					local fx, fy, fz = read(data, other + 24) - ax, read(data, other + 28) - ay, read(data, other + 32) - az
					local fu, fw = fx * ux + fy * uy + fz * uz, fx * wx + fy * wy + fz * wz
					local within = u > u0 - 0.1 and u < u1 + 0.1 and w > w0 - 0.1 and w < w1 + 0.1 and fu > u0 - 0.1 and fu < u1 + 0.1 and fw > w0 - 0.1 and fw < w1 + 0.1
					local size = (fu - u) * (fu - u) + (fw - w) * (fw - w)
					if gap > 0 and gap < Solid.wall and within and size > 0.64 * (long * long + wide * wide) then
						if j < k then
							shared = true
						else
							thick = max(gap, Solid.wall / 2)
							back = (gap - thick) / 2
						end
						break
					end
				end
				if shared then
					continue
				end
			end
			local mu, mw = (u0 + u1) / 2, (w0 + w1) / 2
			local to = n * 60
			local function put(i: number, x: number)
				buffer.writef32(boxes, to + i * 4, x)
			end
			put(0, ax + ux * mu + wx * mw - nx * (thick / 2 + back))
			put(1, ay + uy * mu + wy * mw - ny * (thick / 2 + back))
			put(2, az + uz * mu + wz * mw - nz * (thick / 2 + back))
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
	-- All coordinates matter. Sampling just the first component of
	-- each vector let a floor move vertically without rebuilding it.
	-- Fold the exact float bits, skipping the three unused box slots.
	local sum = plates.count * 7919 + plates.triangleCount * 104729
	local word = buffer.readu32
	for at = 0, plates.count * 60 - 1, 60 do
		for offset = at, at + 44, 4 do
			sum = (sum * 65599 + word(plates.boxes, offset)) % 4294967291
		end
	end
	for at = 0, plates.triangleCount * 40 - 1, 4 do
		sum = (sum * 65599 + word(plates.triangles, at)) % 4294967291
	end
	return sum
end

return Solid
