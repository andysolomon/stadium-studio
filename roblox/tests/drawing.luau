-- Draws venues with the compiled engine and prints a summary of every part: how much surface it has, where it is and
-- which way it faces. Arguments: the detail, then the numbers of the venues.
local dump = require("./dump")
local Venue = require("../src/shared/Venue")

local presets = require("../src/studio/model/presets")
local args = { ... }
local detail = tonumber(args[1])
local f = buffer.readf32

local function summary(part)
	local g = part.geometry
	local area, facing, tall = 0, 0, 0
	local min, max = { math.huge, math.huge, math.huge }, { -math.huge, -math.huge, -math.huge }
	local red, green, blue = 0, 0, 0
	for i = 0, g.panels - 1 do
		local at = i * 80
		local corners = f(g.data, at + 76)
		for t = 2, corners - 1 do
			local a, b, c = at, at + (t - 1) * 12, at + t * 12
			local ax, ay, az = f(g.data, a), f(g.data, a + 4), f(g.data, a + 8)
			local bx, by, bz = f(g.data, b) - ax, f(g.data, b + 4) - ay, f(g.data, b + 8) - az
			local cx, cy, cz = f(g.data, c) - ax, f(g.data, c + 4) - ay, f(g.data, c + 8) - az
			local nx, ny, nz = by * cz - bz * cy, bz * cx - bx * cz, bx * cy - by * cx
			local size = math.sqrt(nx * nx + ny * ny + nz * nz) / 2
			area += size
			facing += (ax * nx + ay * ny + az * nz) / 2
			tall += math.abs(ny) / 2
			local paint = g.paints[i + 1]
			red += paint.r * size
			green += paint.g * size
			blue += paint.b * size
		end
		for k = 0, corners - 1 do
			for axis = 1, 3 do
				local x = f(g.data, at + k * 12 + (axis - 1) * 4)
				min[axis] = math.min(min[axis], x)
				max[axis] = math.max(max[axis], x)
			end
		end
	end
	local reach = 1
	for axis = 1, 3 do
		reach = math.max(reach, math.abs(min[axis]), math.abs(max[axis]))
	end
	return {
		name = part.name,
		finish = part.finish,
		layer = part.layer,
		target = part.target,
		cast = part.cast,
		area = area,
		facing = facing / (area * reach),
		level = tall,
		min = min,
		max = max,
		paint = { red / area, green / area, blue / area },
	}
end

for i = 2, #args do
	local p = presets.makePreset(nil, tonumber(args[i]))
	local l = Venue.solve(p)
	local parts = {}
	for _, job in Venue.jobs(p, l, detail) do
		-- The app draws its seats and its crowd by another road; they are checked on their own.
		if job.name == "seats" or job.name == "crowd" then
			continue
		end
		for _, part in job.draw(false) do
			local s = summary(part)
			s.job = job.name
			table.insert(parts, s)
		end
	end
	print(dump(parts))
end
