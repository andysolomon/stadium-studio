--!strict
--!native
--!optimize 2
-- What can be stood on and what stops you, worked out from the drawing itself: every panel that faces up becomes a
-- floor plate under it, every tall panel that faces sideways a wall plate behind it, and every broad panel that faces
-- down a ceiling plate over it, so that nobody jumps up through what they see over their head. The server makes one unseen
-- part for each, so players and the ball meet the building exactly where it is drawn.
local Solid = {}

local read = buffer.readf32
local sqrt, min, max, abs = math.sqrt, math.min, math.max, math.abs

--- Floors are this thick below what is drawn, walls this thick behind it, and ceilings this thick over it, in metres.
Solid.floor = 0.3
Solid.wall = 0.2
Solid.ceiling = 0.12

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
	-- A roof stops whoever jumps at it and holds whoever lands on it. Of what carries it only the surveyed framing is
	-- solid: some surveyed canopies include the podium, its street glazing and bearing blades, which go down to grade.
	if part.layer == "roof" then
		return part.finish ~= "metal" or part.name == "Surveyed roof framing"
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
	--- One triangle of a panel. The plate is made under it, so for a ceiling it is first moved up by its own thickness.
	local function corners(data: buffer, a: number, b: number, c: number, thick: number, lift: number)
		local to = t * 40
		buffer.copy(triangles, to, data, a, 12)
		buffer.copy(triangles, to + 12, data, b, 12)
		buffer.copy(triangles, to + 24, data, c, 12)
		for i = 1, if lift > 0 then 3 else 0 do
			local y = to + i * 12 - 8
			buffer.writef32(triangles, y, read(triangles, y) + lift)
		end
		buffer.writef32(triangles, to + 36, thick)
		t += 1
	end
	for _, part in parts do
		if not Solid.takes(part) then
			continue
		end
		local data = part.geometry.data
		-- A tunnel roof can be much thinner than a concourse slab.
		local depth = part.plateDepth or Solid.floor
		-- The sides of a tunnel are drawn in slices less than half a metre long where its ceiling comes down to the seats.
		-- Left out as trim, they were walls that anyone could walk through into the frame of the building.
		local support = part.layer == "structure" or part.layer == "facade" or part.layer == "roof" or string.find(part.name, "unnel structure", 1, true) ~= nil
		local rails = string.find(part.name, "Rails and portals", 1, true) ~= nil
		for k = 0, part.geometry.panels - 1 do
			local at = k * 80
			local nx, ny, nz = read(data, at + 48), read(data, at + 52), read(data, at + 56)
			local ax, ay, az = read(data, at), read(data, at + 4), read(data, at + 8)
			local bx, by, bz = read(data, at + 12), read(data, at + 16), read(data, at + 20)
			local cx, cy, cz = read(data, at + 24), read(data, at + 28), read(data, at + 32)
			if read(data, at + 76) == 3 then
				-- A level triangle of some size: the ground inside a bowl, a floor with a corner cut off.
				-- A roof of petals is made of them too, at whatever slope each one has.
				local ux, uz, vx, vz = bx - ax, bz - az, cx - ax, cz - az
				if abs(ny) > (if part.layer == "roof" then 0.35 else 0.99) and abs(ux * vz - uz * vx) >= 1 then
					corners(data, at, at + 12, at + 24, if ny > 0 then depth else Solid.ceiling, if ny > 0 then 0 else Solid.ceiling)
				end
				continue
			end
			local dx, dy, dz = read(data, at + 36), read(data, at + 40), read(data, at + 44)
			-- The side of a dome or the petal of a roof is steeper than any floor, and holds all the same.
			local level = if part.layer == "roof" then 0.35 else 0.6
			local floor, lid = ny > level, ny < -level
			if not floor and not lid and abs(ny) >= 0.35 then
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
			if lid and (min(long, wide) < 0.5 or long * wide < 0.6) then
				-- The underside of a beam, a lamp or a sign.
				continue
			end
			-- On a wide panel a small part of it is still a ledge of nothing that somebody can stand on.
			if (floor or lid) and spare > 0.25 and (spare > long * wide * 0.07 or spare > max(long, wide) * 0.15) then
				local deep, lift = if lid then Solid.ceiling else depth, if lid then Solid.ceiling else 0
				corners(data, at, at + 12, at + 24, deep, lift)
				corners(data, at, at + 24, at + 36, deep, lift)
				continue
			end
			if floor then
				-- A narrow strip is kept when it is long: floors are drawn in strips, and a gap between two is a hole. So
				-- is the top of a handrail, which under it becomes the bar that keeps people on a stair.
				-- Round a curved stand the rail at the edge of the seats comes in pieces shorter than a metre.
				if min(long, wide) < 0.01 or long * wide < 0.15 and (max(long, wide) < (if rails then 0.3 else 1) or min(long, wide) < 0.04) then
					continue
				end
				thick = depth
			elseif lid then
				thick = Solid.ceiling
				-- The underside of a slab needs nothing of its own: the plate of the floor on top fills it.
				local slab = false
				for j = max(0, k - 8), min(part.geometry.panels - 1, k + 8) do
					local other = j * 80
					if j == k or read(data, other + 76) == 3 or read(data, other + 52) < 0.6 then
						continue
					end
					local gap = -((read(data, other) - ax) * nx + (read(data, other + 4) - ay) * ny + (read(data, other + 8) - az) * nz)
					local function over(from: number): boolean
						local ex, ey, ez = read(data, other + from) - ax, read(data, other + from + 4) - ay, read(data, other + from + 8) - az
						local u, w = ex * ux + ey * uy + ez * uz, ex * wx + ey * wy + ez * wz
						return u > u0 - 0.1 and u < u1 + 0.1 and w > w0 - 0.1 and w < w1 + 0.1
					end
					local ex, ey, ez = read(data, other + 24) - read(data, other), read(data, other + 28) - read(data, other + 4), read(data, other + 32) - read(data, other + 8)
					if gap > 0 and gap < depth + 0.1 and over(0) and over(24) and ex * ex + ey * ey + ez * ez > 0.9 * (long * long + wide * wide) then
						slab = true
						break
					end
				end
				if slab then
					continue
				end
			else
				-- How tall it stands at any one place along it. The side of a sloping rail or trim climbs a long way from
				-- end to end and is still only a hand's width tall, so it is measured straight up through its middle.
				local tall = min(long / max(abs(uy), 1e-6), wide / max(abs(wy), 1e-6))
				-- A narrow structural post can still stop a player. Keep it
				-- without turning every fitting or strip of trim into a wall. On a concourse the pier beside a lift door can
				-- be as narrow, and whoever got past it would be in the shaft.
				local width = if support and tall >= 1.3 then 0.18 elseif part.layer == "concourse" and tall >= 1.9 then 0.3 else 0.5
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
					-- And as large each way: the jamb beside a lift door is as tall as the door, and far too thin to stand in for it.
					local same = abs(fu - u) > 0.8 * long and abs(fw - w) > 0.8 * wide
					if gap > 0 and gap < Solid.wall and within and same then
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
