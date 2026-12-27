--!native
--!optimize 2
--!nocheck
-- src/geometry/surface.ts, written by hand. Every wall, step and beam of a stadium is drawn through here, so this is
-- where drawing in Luau is won or lost: sums are done on plain numbers and results go straight into one buffer.
--
-- A panel is 20 numbers: four corners, a normal, the two ends of its picture (u0, v0, u1, v1) and how many corners it
-- has. A triangle repeats its last corner. Its paint is kept beside it, since most panels share a few colours.
local lib = require("lualib_bundle")
local plans = require("engine/plan")
local three = require("three")

local sample, subdivisions, shifted = plans.sample, plans.subdivisions, plans.shifted
local Color = three.Color
local sqrt, max, min, ceil, floor, abs, huge = math.sqrt, math.max, math.min, math.ceil, math.floor, math.abs, math.huge
local read, write = buffer.readf32, buffer.writef32

local surface = {}
local STRIDE = 80
surface.stride = STRIDE

function surface.V(_, x, y, z)
	return { x = x or 0, y = y or 0, z = z or 0 }
end
function surface.add(_, a, b)
	return { x = a.x + b.x, y = a.y + b.y, z = a.z + b.z }
end
function surface.diff(_, a, b)
	return { x = a.x - b.x, y = a.y - b.y, z = a.z - b.z }
end
function surface.move(_, a, x, y, z)
	return { x = a.x + (x or 0), y = a.y + (y or 0), z = a.z + (z or 0) }
end
function surface.up(_, a, y)
	return { x = a.x, y = a.y + y, z = a.z }
end
function surface.mul(_, a, k)
	return { x = a.x * k, y = a.y * k, z = a.z * k }
end
function surface.length(_, a)
	return sqrt(a.x * a.x + a.y * a.y + a.z * a.z)
end
function surface.cross(_, a, b)
	return { x = a.y * b.z - a.z * b.y, y = a.z * b.x - a.x * b.z, z = a.x * b.y - a.y * b.x }
end
function surface.mix(_, a, b, f)
	return { x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, z = a.z + (b.z - a.z) * f }
end
function surface.radial(_, a, along, out, y)
	out = out or 0
	return { x = a.x - a.nz * along + a.nx * out, y = a.y + (y or 0), z = a.z + a.nx * along + a.nz * out }
end
function surface.tangent(_, a)
	return { x = -a.nz, y = 0, z = a.nx }
end
function surface.outward(_, a)
	return { x = a.nx, y = 0, z = a.nz }
end
surface.farOff = 90

local cache, kept = {}, 0
local function rgb(color)
	if type(color) == "table" then
		return color
	end
	local c = cache[color]
	if not c then
		if kept >= 2048 then
			table.clear(cache)
			kept = 0
		end
		c = lib.__TS__New(Color, color)
		cache[color] = c
		kept += 1
	end
	return c
end
function surface.rgb(_, color)
	return rgb(color)
end
-- The same few tones are asked for thousands of times over, and each new one is another colour in a mesh.
local shaded, blended = setmetatable({}, { __mode = "k" }), setmetatable({}, { __mode = "k" })
function surface.shade(_, color, brightness)
	local c = rgb(color)
	local known = shaded[c]
	if not known then
		known = {}
		shaded[c] = known
	end
	local result = known[brightness]
	if not result then
		result = c:clone():multiplyScalar(brightness)
		known[brightness] = result
	end
	return result
end
function surface.blend(_, color, other, t)
	local a, b = rgb(color), rgb(other)
	local known = blended[a]
	if not known then
		known = {}
		blended[a] = known
	end
	local byOther = known[b]
	if not byOther then
		byOther = {}
		known[b] = byOther
	end
	local result = byOther[t]
	if not result then
		result = a:clone():lerp(b, t)
		byOther[t] = result
	end
	return result
end

--- Where the lamps of a room are. Roblox lights the rooms, so nothing is worked out from them here: the game reads the
--- list and hangs real lights near the player.
local Lights = lib.__TS__Class()
Lights.name = "Lights"
surface.Lights = Lights
function Lights.prototype.____constructor(self)
	self.lamps = {}
end
function Lights.prototype.add(self, p, reach, power, tone)
	table.insert(self.lamps, { x = p.x, y = p.y, z = p.z, reach = reach, power = power, tone = rgb(tone or "#fff2dc") })
end
function Lights.prototype.partition() end

local Surface = lib.__TS__Class()
Surface.name = "Surface"
surface.Surface = Surface
function Surface.prototype.____constructor(self)
	self.grain = huge
	self.world = 0
	self.coarse = false
	self.standing = false
	self.size = 0
	self.broad = 0
	self.capacity = 32
	self.data = buffer.create(32 * STRIDE)
	self.paints = {}
	self.lamps = nil
end

local function grow(self)
	local bigger = buffer.create(self.capacity * 2 * STRIDE)
	buffer.copy(bigger, 0, self.data)
	self.capacity *= 2
	self.data = bigger
	return bigger
end

--- Whether a face this long and this wide is left out of a surface drawn only to be seen from outside.
local function slight(a, b)
	return min(a, b) < 0.2 or max(a, b) < 1.2
end
local function slightSolid(a, b, c)
	local short, long = min(a, b), max(a, b)
	return slight(long, max(short, c))
end
function Surface.prototype.slight(_, a, b)
	return slight(a, b)
end

local function panel(self, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, color, u0, v0, u1, v1)
	local px, py, pz, qx, qy, qz = cx - ax, cy - ay, cz - az, dx - bx, dy - by, dz - bz
	local nx, ny, nz = py * qz - pz * qy, pz * qx - px * qz, px * qy - py * qx
	local r = sqrt(nx * nx + ny * ny + nz * nz)
	if r < 1e-9 then
		return
	end
	local n = self.size // 4
	local data = if n < self.capacity then self.data else grow(self)
	local at = n * STRIDE
	write(data, at, ax)
	write(data, at + 4, ay)
	write(data, at + 8, az)
	write(data, at + 12, bx)
	write(data, at + 16, by)
	write(data, at + 20, bz)
	write(data, at + 24, cx)
	write(data, at + 28, cy)
	write(data, at + 32, cz)
	write(data, at + 36, dx)
	write(data, at + 40, dy)
	write(data, at + 44, dz)
	write(data, at + 48, nx / r)
	write(data, at + 52, ny / r)
	write(data, at + 56, nz / r)
	write(data, at + 60, u0)
	write(data, at + 64, v0)
	write(data, at + 68, u1)
	write(data, at + 72, v1)
	write(data, at + 76, 4)
	self.paints[n + 1] = if type(color) == "table" then color else rgb(color)
	self.size += 4
end

function Surface.prototype.tri(self, a, b, c, color)
	local ax, ay, az, bx, by, bz, cx, cy, cz = a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z
	local px, py, pz, qx, qy, qz = bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az
	local nx, ny, nz = py * qz - pz * qy, pz * qx - px * qz, px * qy - py * qx
	local r = sqrt(nx * nx + ny * ny + nz * nz)
	if r < 1e-9 then
		return
	end
	if self.coarse then
		local ex, ey, ez = cx - bx, cy - by, cz - bz
		if slightSolid(sqrt(px * px + py * py + pz * pz), sqrt(ex * ex + ey * ey + ez * ez), sqrt(qx * qx + qy * qy + qz * qz)) then
			return
		end
	end
	local n = self.size // 4
	local data = if n < self.capacity then self.data else grow(self)
	local at = n * STRIDE
	write(data, at, ax)
	write(data, at + 4, ay)
	write(data, at + 8, az)
	write(data, at + 12, bx)
	write(data, at + 16, by)
	write(data, at + 20, bz)
	write(data, at + 24, cx)
	write(data, at + 28, cy)
	write(data, at + 32, cz)
	write(data, at + 36, cx)
	write(data, at + 40, cy)
	write(data, at + 44, cz)
	write(data, at + 48, nx / r)
	write(data, at + 52, ny / r)
	write(data, at + 56, nz / r)
	write(data, at + 60, 0)
	write(data, at + 64, 0)
	write(data, at + 68, 1)
	write(data, at + 72, 1)
	write(data, at + 76, 3)
	self.paints[n + 1] = if type(color) == "table" then color else rgb(color)
	self.size += 4
end

local function flat(self, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, color, u0, v0, u1, v1)
	if self.coarse or self.grain < huge then
		local ux, uy, uz, wx, wy, wz = bx - ax, by - ay, bz - az, cx - dx, cy - dy, cz - dz
		local along = sqrt(max(ux * ux + uy * uy + uz * uz, wx * wx + wy * wy + wz * wz))
		ux, uy, uz, wx, wy, wz = dx - ax, dy - ay, dz - az, cx - bx, cy - by, cz - bz
		local up = sqrt(max(ux * ux + uy * uy + uz * uz, wx * wx + wy * wy + wz * wz))
		if self.coarse and slight(along, up) then
			return
		end
	end
	panel(self, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, color, u0, v0, u1, v1)
end

function Surface.prototype.quad(self, a, b, c, d, color, u0, v0, u1, v1)
	flat(self, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z, color, u0 or 0, v0 or 0, u1 or 1, v1 or 1)
end

--- A block from its middle and three full extents, as the nine numbers they are.
local function prism(self, ox, oy, oz, xx, xy, xz, yx, yy, yz, zx, zy, zz, color, top)
	local lx, ly, lz = sqrt(xx * xx + xy * xy + xz * xz), sqrt(yx * yx + yy * yy + yz * yz), sqrt(zx * zx + zy * zy + zz * zz)
	if self.coarse and slightSolid(lx, ly, lz) then
		return
	end
	-- Two crossed strips for a wire.
	local wire = 0.031
	local gx, gy, gz, skip
	if ly < wire and lz < wire and lx > 0.3 then
		gx, gy, gz, skip = xx, xy, xz, 1
	elseif lx < wire and lz < wire and ly > 0.3 then
		gx, gy, gz, skip = yx, yy, yz, 2
	elseif lx < wire and ly < wire and lz > 0.3 then
		gx, gy, gz, skip = zx, zy, zz, 3
	end
	if skip then
		local sx, sy, sz = ox - gx * 0.5, oy - gy * 0.5, oz - gz * 0.5
		for i = 1, 3 do
			if i == skip then
				continue
			end
			local vx, vy, vz
			if i == 1 then
				vx, vy, vz = xx, xy, xz
			elseif i == 2 then
				vx, vy, vz = yx, yy, yz
			else
				vx, vy, vz = zx, zy, zz
			end
			local px, py, pz = sx - vx * 0.5, sy - vy * 0.5, sz - vz * 0.5
			local qx, qy, qz = px + vx, py + vy, pz + vz
			flat(self, px, py, pz, qx, qy, qz, qx + gx, qy + gy, qz + gz, px + gx, py + gy, pz + gz, color, 0, 0, 1, 1)
		end
		return
	end
	local ax, ay, az = ox - (xx + yx + zx) * 0.5, oy - (xy + yy + zy) * 0.5, oz - (xz + yz + zz) * 0.5
	local bx, by, bz = ax + xx, ay + xy, az + xz
	local cx, cy, cz = bx + zx, by + zy, bz + zz
	local dx, dy, dz = ax + zx, ay + zy, az + zz
	local ex, ey, ez = ax + yx, ay + yy, az + yz
	local fx, fy, fz = bx + yx, by + yy, bz + yz
	local hx, hy, hz = dx + yx, dy + yy, dz + yz
	gx, gy, gz = cx + yx, cy + yy, cz + yz
	-- The ends of a thin bar are too small to see, and there are a great many thin bars.
	local thin = 0.075
	if not (lx < thin and lz < thin and ly > 0.3) then
		if not self.standing then
			flat(self, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, color, 0, 0, 1, 1)
		end
		flat(self, ex, ey, ez, hx, hy, hz, gx, gy, gz, fx, fy, fz, top or color, 0, 0, 1, 1)
	end
	if not (lx < thin and ly < thin and lz > 0.3) then
		flat(self, ax, ay, az, ex, ey, ez, fx, fy, fz, bx, by, bz, color, 0, 0, 1, 1)
		flat(self, cx, cy, cz, gx, gy, gz, hx, hy, hz, dx, dy, dz, color, 0, 0, 1, 1)
	end
	if not (ly < thin and lz < thin and lx > 0.3) then
		flat(self, bx, by, bz, fx, fy, fz, gx, gy, gz, cx, cy, cz, color, 0, 0, 1, 1)
		flat(self, dx, dy, dz, hx, hy, hz, ex, ey, ez, ax, ay, az, color, 0, 0, 1, 1)
	end
end

function Surface.prototype.prism(self, center, x, y, z, color, top)
	prism(self, center.x, center.y, center.z, x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z, color, top)
end
local function box(self, x, y, z, w, h, d, color, yaw, top)
	local sn, cs = math.sin(yaw), math.cos(yaw)
	prism(self, x, y, z, cs * w, 0, -sn * w, 0, h, 0, sn * d, 0, cs * d, color, top)
end
function Surface.prototype.box(self, center, w, h, d, color, yaw, top)
	box(self, center.x, center.y, center.z, w, h, d, color, yaw or 0, top)
end
function Surface.prototype.bay(self, center, width, height, depth, color, along, out, y, angle, top)
	along, out = along or 0, out or 0
	local nx, nz = center.nx, center.nz
	box(self, center.x - nz * along + nx * out, center.y + (y or 0), center.z + nx * along + nz * out, width, height, depth, color, math.atan2(-nx, -nz) + (angle or 0), top)
end

--- Two unit vectors square to an axis and to each other.
local function square(ax, ay, az)
	local length = sqrt(ax * ax + ay * ay + az * az)
	local xx, xy, xz
	if abs(ay) > 0.9999 * length then
		xx, xy, xz = -ay, ax, 0
	else
		xx, xy, xz = az, 0, -ax
	end
	local r = sqrt(xx * xx + xy * xy + xz * xz)
	r = if r == 0 then 1 else 1 / r
	xx, xy, xz = xx * r, xy * r, xz * r
	local yx, yy, yz = ay * xz - az * xy, az * xx - ax * xz, ax * xy - ay * xx
	r = sqrt(yx * yx + yy * yy + yz * yz)
	r = if r == 0 then 1 else 1 / r
	return xx, xy, xz, yx * r, yy * r, yz * r
end

function Surface.prototype.beam(self, a, b, width, height, color)
	local ax, ay, az = b.x - a.x, b.y - a.y, b.z - a.z
	if ax * ax + ay * ay + az * az < 1e-12 then
		return
	end
	local xx, xy, xz, yx, yy, yz = square(ax, ay, az)
	prism(self, a.x + ax * 0.5, a.y + ay * 0.5, a.z + az * 0.5, xx * width, xy * width, xz * width, yx * height, yy * height, yz * height, ax, ay, az, color)
end

function Surface.prototype.haunch(self, a, b, width, h0, h1, color, first, last)
	local ax, ay, az = b.x - a.x, b.y - a.y, b.z - a.z
	if ax * ax + ay * ay + az * az < 1e-12 then
		return
	end
	-- Level, and square to the beam.
	local r = sqrt(az * az + ax * ax)
	local k = width / 2 / (if r == 0 then 1 else r)
	local x, z = az * k, -ax * k
	local Ax, Ay, Az = a.x - x, a.y - h0, a.z - z
	local Bx, By, Bz = a.x + x, a.y - h0, a.z + z
	local Cx, Cy, Cz = b.x + x, b.y - h1, b.z + z
	local Dx, Dy, Dz = b.x - x, b.y - h1, b.z - z
	local Ex, Ey, Ez = a.x - x, a.y, a.z - z
	local Fx, Fy, Fz = a.x + x, a.y, a.z + z
	local Gx, Gy, Gz = b.x + x, b.y, b.z + z
	local Hx, Hy, Hz = b.x - x, b.y, b.z - z
	flat(self, Ax, Ay, Az, Bx, By, Bz, Cx, Cy, Cz, Dx, Dy, Dz, color, 0, 0, 1, 1)
	flat(self, Ex, Ey, Ez, Hx, Hy, Hz, Gx, Gy, Gz, Fx, Fy, Fz, color, 0, 0, 1, 1)
	if first ~= false then
		flat(self, Ax, Ay, Az, Ex, Ey, Ez, Fx, Fy, Fz, Bx, By, Bz, color, 0, 0, 1, 1)
	end
	if last ~= false then
		flat(self, Cx, Cy, Cz, Gx, Gy, Gz, Hx, Hy, Hz, Dx, Dy, Dz, color, 0, 0, 1, 1)
	end
	flat(self, Bx, By, Bz, Fx, Fy, Fz, Gx, Gy, Gz, Cx, Cy, Cz, color, 0, 0, 1, 1)
	flat(self, Dx, Dy, Dz, Hx, Hy, Hz, Ex, Ey, Ez, Ax, Ay, Az, color, 0, 0, 1, 1)
end

function Surface.prototype.rod(self, a, b, r, color, facets, r2)
	facets, r2 = facets or 6, r2 or r
	local ax, ay, az, bx, by, bz = a.x, a.y, a.z, b.x, b.y, b.z
	local lx, ly, lz = bx - ax, by - ay, bz - az
	if self.coarse and slight(2 * max(r, r2), sqrt(lx * lx + ly * ly + lz * lz)) then
		return
	end
	local xx, xy, xz, yx, yy, yz = square(lx, ly, lz)
	local px, py, pz = ax + xx * r, ay + xy * r, az + xz * r
	local qx, qy, qz = bx + xx * r2, by + xy * r2, bz + xz * r2
	for i = 1, facets do
		local t = i * math.pi * 2 / facets
		local c, s = math.cos(t), math.sin(t)
		local dx, dy, dz = xx * c + yx * s, xy * c + yy * s, xz * c + yz * s
		local ex, ey, ez = ax + dx * r, ay + dy * r, az + dz * r
		local fx, fy, fz = bx + dx * r2, by + dy * r2, bz + dz * r2
		flat(self, px, py, pz, ex, ey, ez, fx, fy, fz, qx, qy, qz, color, 0, 0, 1, 1)
		self:tri({ x = ex, y = ey, z = ez }, { x = px, y = py, z = pz }, a, color)
		self:tri({ x = qx, y = qy, z = qz }, { x = fx, y = fy, z = fz }, b, color)
		px, py, pz, qx, qy, qz = ex, ey, ez, fx, fy, fz
	end
end

local function area(path)
	local sum, p = 0, path[#path]
	for _, q in path do
		sum += p.x * q.y - q.x * p.y
		p = q
	end
	return sum / 2
end
--- Joins each hole to the outline by a cut to a corner it can see, so one ring goes round it all.
local function joined(outline, holes)
	local ring = table.clone(outline)
	table.sort(holes, function(a, b)
		local right, other = -huge, -huge
		for _, p in a do
			right = max(right, p.x)
		end
		for _, p in b do
			other = max(other, p.x)
		end
		return right > other
	end)
	for _, hole in holes do
		local start = 1
		for i, p in hole do
			if p.x > hole[start].x then
				start = i
			end
		end
		local h = hole[start]
		-- The nearest corner whose line to the hole crosses no side of the ring.
		local best, nearest = nil, huge
		for i, p in ring do
			local far = (p.x - h.x) ^ 2 + (p.y - h.y) ^ 2
			if far >= nearest then
				continue
			end
			local clear, a = true, ring[#ring]
			for _, b in ring do
				if a ~= p and b ~= p then
					local d1 = (p.x - h.x) * (a.y - h.y) - (p.y - h.y) * (a.x - h.x)
					local d2 = (p.x - h.x) * (b.y - h.y) - (p.y - h.y) * (b.x - h.x)
					local d3 = (b.x - a.x) * (h.y - a.y) - (b.y - a.y) * (h.x - a.x)
					local d4 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
					if d1 * d2 < 0 and d3 * d4 < 0 then
						clear = false
						break
					end
				end
				a = b
			end
			if clear then
				best, nearest = i, far
			end
		end
		best = best or 1
		local whole = table.create(#ring + #hole + 2)
		table.move(ring, 1, best, 1, whole)
		for i = 0, #hole do
			table.insert(whole, hole[(start - 1 + i) % #hole + 1])
		end
		table.move(ring, best, #ring, #whole + 1, whole)
		ring = whole
	end
	return ring
end
--- Cuts ears off a ring that goes anticlockwise until it is all triangles.
local function triangles(ring, emit)
	local n = #ring
	local after, before = table.create(n), table.create(n)
	for i = 1, n do
		after[i], before[i] = i % n + 1, (i - 2) % n + 1
	end
	local i, left, tried = 1, n, 0
	while left > 3 do
		local a, b, c = ring[before[i]], ring[i], ring[after[i]]
		local turn = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
		local ear = turn > 1e-12
		if ear then
			local j = after[after[i]]
			while j ~= before[i] do
				local p = ring[j]
				if
					p ~= a
					and p ~= b
					and p ~= c
					and (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= 0
					and (c.x - b.x) * (p.y - b.y) - (c.y - b.y) * (p.x - b.x) >= 0
					and (a.x - c.x) * (p.y - c.y) - (a.y - c.y) * (p.x - c.x) >= 0
				then
					ear = false
					break
				end
				j = after[j]
			end
		end
		-- A corner on a straight line, or a ring with no ear left in it, is dropped so that the work always ends.
		if ear or abs(turn) <= 1e-12 or tried > left then
			if ear or tried > left then
				emit(a, b, c)
			end
			after[before[i]], before[after[i]] = after[i], before[i]
			left -= 1
			tried = 0
			i = before[i]
		else
			tried += 1
			i = after[i]
		end
	end
	emit(ring[before[i]], ring[i], ring[after[i]])
end
--- Turns a list about where it is.
local function reverse(list)
	local i, j = 1, #list
	while i < j do
		list[i], list[j] = list[j], list[i]
		i += 1
		j -= 1
	end
end
surface.triangles = function(outline, holes, emit)
	if area(outline) < 0 then
		reverse(outline)
	end
	for _, hole in holes do
		if area(hole) > 0 then
			reverse(hole)
		end
	end
	triangles(joined(outline, holes), emit)
end

function Surface.prototype.polygon(self, rings, y, color, base, wall, facing)
	local paths = {}
	for _, points in rings do
		local path = {}
		for i = 1, #points - 1, 2 do
			table.insert(path, { x = points[i], y = points[i + 1] })
		end
		-- An outline may end where it began.
		local first, last = path[1], path[#path]
		if #path > 1 and first.x == last.x and first.y == last.y then
			table.remove(path)
		end
		if #path >= 3 then
			table.insert(paths, path)
		end
	end
	if #paths == 0 then
		return
	end
	local holes = table.create(#paths - 1)
	table.move(paths, 2, #paths, 1, holes)
	surface.triangles(paths[1], holes, function(a, b, c)
		self:tri({ x = c.x, y = y, z = c.y }, { x = b.x, y = y, z = b.y }, { x = a.x, y = y, z = a.y }, color)
	end)
	if base == nil then
		return
	end
	for _, path in paths do
		for i, p in path do
			local q = path[i % #path + 1]
			if facing then
				facing(nil, { x = p.x, y = base, z = p.y }, { x = q.x, y = base, z = q.y })
			else
				flat(self, p.x, base, p.y, p.x, y, p.y, q.x, y, q.y, q.x, base, q.y, wall or color, 0, 0, 1, 1)
			end
		end
	end
end

--- Roblox lights this, so the lamps are only kept with it. See `Lights`.
function Surface.prototype.bake(self, lights)
	self.lamps = lights
end

--- Every colour of this surface, warmed or cooled. The colours are shared with other surfaces, so each is made anew.
function Surface.prototype.tint(self, by)
	local r, g, b = by[1], by[2], by[3]
	local made = {}
	for i, paint in self.paints do
		local tone = made[paint]
		if not tone then
			tone = { r = paint.r * r, g = paint.g * g, b = paint.b * b }
			made[paint] = tone
		end
		self.paints[i] = tone
	end
end

--- What the game turns into a mesh.
function Surface.prototype.finish(self)
	return { data = self.data, paints = self.paints, panels = self.size // 4, world = self.world, lamps = self.lamps }
end

local Sweep = lib.__TS__Class()
Sweep.name = "Sweep"
surface.Sweep = Sweep
lib.__TS__ClassExtends(Sweep, Surface)
function Sweep.prototype.____constructor(self, plan, part, held)
	Surface.prototype.____constructor(self)
	self.plan = plan
	self.part = part
	self.held = if held == nil then true else held
end
function Sweep.prototype.at(self, t, e)
	return sample(nil, self.plan, self.part, t, e, self.held)
end
local function strip(self, a, outA, yA, b, outB, yB, color, from, to)
	if to - from < 1e-8 then
		return
	end
	local plan, part, held = self.plan, self.part, self.held
	local n, whole = subdivisions(nil, plan, part), to - from
	local t = from
	local s = sample(nil, plan, part, t, a, held)
	local px, py, pz = s.x + s.nx * outA, s.y + yA, s.z + s.nz * outA
	s = sample(nil, plan, part, t, b, held)
	local qx, qy, qz = s.x + s.nx * outB, s.y + yB, s.z + s.nz * outB
	local i = floor(from * n + 0.000001) + 1
	while t < to - 1e-9 do
		local next = min(to, i / n)
		s = sample(nil, plan, part, next, a, held)
		local rx, ry, rz = s.x + s.nx * outA, s.y + yA, s.z + s.nz * outA
		s = sample(nil, plan, part, next, b, held)
		local sx, sy, sz = s.x + s.nx * outB, s.y + yB, s.z + s.nz * outB
		flat(self, px, py, pz, rx, ry, rz, sx, sy, sz, qx, qy, qz, color, (t - from) / whole, 0, (next - from) / whole, 1)
		t = next
		px, py, pz, qx, qy, qz = rx, ry, rz, sx, sy, sz
		i += 1
	end
end
function Sweep.prototype.band(self, a, b, color, from, to)
	strip(self, a, 0, 0, b, 0, 0, color, from or 0, to or 1)
end
function Sweep.prototype.ribbon(self, a, outA, yA, b, outB, yB, color, from, to)
	strip(self, a, outA, yA, b, outB, yB, color, from or 0, to or 1)
end
function Sweep.prototype.slab(self, a, b, thickness, color, from, to, shadeBottom)
	self:slabTo(a, b, shifted(nil, b, 0, -thickness), shifted(nil, a, 0, -thickness), color, from, to, shadeBottom)
end
function Sweep.prototype.slabTo(self, a, b, c, d, finish, from, to, shadeBottom)
	from, to = from or 0, to or 1
	local color, top, bottom = finish, nil, nil
	if type(finish) == "table" and finish.edge ~= nil then
		color, top, bottom = finish.edge, finish.top, finish.bottom
	end
	strip(self, a, 0, 0, b, 0, 0, top or color, from, to)
	strip(self, b, 0, 0, c, 0, 0, color, from, to)
	strip(self, c, 0, 0, d, 0, 0, bottom or surface.shade(nil, color, shadeBottom or 0.68), from, to)
	strip(self, d, 0, 0, a, 0, 0, color, from, to)
	self:quad(self:at(from, a), self:at(from, b), self:at(from, c), self:at(from, d), color)
	self:quad(self:at(to, d), self:at(to, c), self:at(to, b), self:at(to, a), color)
end
function Sweep.prototype.trim(self, edge, w, h, color, from, to)
	self:slab(shifted(nil, edge, -w / 2, h / 2), shifted(nil, edge, w / 2, h / 2), h, color, from, to)
end

return surface
