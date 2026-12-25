-- Writes one venue's lifts and escalators as the game has them, and for each escalator how much of its length the
-- server would set moving: the tests hold the first against the app and want the second to be all of it. Its one
-- argument is the venue, counted from one.
local Designs = require("../src/shared/Designs")
local Solid = require("../src/shared/Solid")
local Transit = require("../src/shared/Transit")
local Venue = require("../src/shared/Venue")

local p = Designs.open(tonumber(({ ... })[1]) or 1)
local l = Venue.solve(p)
local lifts, belts = Transit.lifts(l), Transit.belts(l)
local read = buffer.readf32

-- Each belt in tenths of a metre along its middle: which of them have a moving step under them, and which way.
local cover: { { [number]: boolean } } = table.create(#belts)
local wrong, moved = 0, 0
for i in belts do
	cover[i] = {}
end
for _, job in Venue.ground(p, l) do
	if not job.rooms then
		continue
	end
	local plates = Solid.plates(job.draw(false))
	for k = 0, plates.count - 1 do
		local at = k * 60
		local ny, thick = read(plates.boxes, at + 28), read(plates.boxes, at + 40)
		if ny < 0.6 then
			continue
		end
		local x, y, z = read(plates.boxes, at), read(plates.boxes, at + 4) + ny * thick / 2, read(plates.boxes, at + 8)
		local long, wide = read(plates.boxes, at + 36), read(plates.boxes, at + 44)
		local vx, vz, i = Transit.moving(belts, x, y, z, long, wide)
		if not vx or not vz or not i then
			continue
		end
		moved += 1
		local b = belts[i]
		local dx, dz = b.bx - b.ax, b.bz - b.az
		local length = math.sqrt(dx * dx + dz * dz)
		local ux, uz = dx / length, dz / length
		if (vx * ux + vz * uz > 0) ~= b.up then
			wrong += 1
		end
		-- The length of the escalator this step covers: it runs along by whichever of its sides lies that way.
		local along = (x - b.ax) * ux + (z - b.az) * uz
		local runs = if math.abs(read(plates.boxes, at + 12) * ux + read(plates.boxes, at + 20) * uz) > 0.7 then long else wide
		for tenth = math.floor((along - runs / 2) * 10 + 0.5), math.floor((along + runs / 2) * 10 - 0.5) do
			cover[i][tenth] = true
		end
	end
end

local out = {}
local function number(v: number): string
	return string.format("%.4f", v)
end
local function list<T>(items: { T }, one: (T) -> string): string
	local parts = table.create(#items)
	for i, item in items do
		parts[i] = one(item)
	end
	return "[" .. table.concat(parts, ",") .. "]"
end
table.insert(out, '{"name":"' .. p.name .. '","moved":' .. moved .. ',"wrong":' .. wrong .. ',"lifts":')
table.insert(
	out,
	list(lifts, function(lift: Transit.Lift)
		return '{"key":"'
			.. lift.key
			.. '","stops":'
			.. list(lift.stops, function(s: Transit.Stop)
				return '{"x":' .. number(s.x) .. ',"y":' .. number(s.y) .. ',"z":' .. number(s.z) .. ',"nx":' .. number(s.nx) .. ',"nz":' .. number(s.nz) .. "}"
			end)
			.. "}"
	end)
)
table.insert(out, ',"belts":')
table.insert(
	out,
	list(belts, function(b: Transit.Belt)
		return string.format('{"ax":%.4f,"az":%.4f,"bx":%.4f,"bz":%.4f,"low":%.4f,"high":%.4f,"flat":%.4f,"up":%s}', b.ax, b.az, b.bx, b.bz, b.low, b.high, b.flat, tostring(b.up))
	end)
)
-- How much of each has a moving step under it, and where the first few stretches without one are, from the foot.
table.insert(out, ',"cover":')
local index = 0
table.insert(
	out,
	list(belts, function(b: Transit.Belt)
		index += 1
		local length = math.sqrt((b.bx - b.ax) ^ 2 + (b.bz - b.az) ^ 2)
		local tenths, covered = math.floor(length * 10) - 1, 0
		local gaps: { string } = {}
		local from: number? = nil
		for tenth = 1, tenths + 1 do
			local on = tenth <= tenths and cover[index][tenth] == true
			if on then
				covered += 1
			end
			if not on and tenth <= tenths and not from then
				from = tenth
			elseif from and (on or tenth > tenths) then
				table.insert(gaps, string.format("%.1f to %.1f m", from / 10, tenth / 10))
				from = nil
			end
		end
		return string.format('{"covered":%.4f,"gaps":"%s"}', covered / math.max(1, tenths), table.concat(gaps, ", ", 1, math.min(#gaps, 4)))
	end)
)
table.insert(out, "}")
print(table.concat(out))
