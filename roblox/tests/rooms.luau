-- The clubs and shops of one venue: draws its concourses with them furnished, and checks where people are sent and the
-- signs on the walls. Prints it for run.ts to hold against the app. Argument: the number of the venue.
local Canvas = require("../src/shared/Canvas")
local Designs = require("../src/shared/Designs")
local Solid = require("../src/shared/Solid")
local Venue = require("../src/shared/Venue")
local dump = require("./dump")
local summary = require("./summary")

local p = Designs.open(tonumber(({ ... })[1]) or 1)
local l = Venue.solve(p)
local f = buffer.readf32
local wrong = {}
local rooms = Venue.rooms(p, l)

-- Furnished, a concourse has the parts it had and those of its rooms, and only those are new.
local parts = {}
local map: any = nil
local plain = {}
for _, job in Venue.jobs(p, l, 1) do
	if job.name == "concourse" then
		for _, part in job.draw(false) do
			if part.closeRoom then
				table.insert(wrong, part.name .. " is drawn with nobody near")
			end
			plain[job.key .. part.name] = true
		end
	end
end
local close = {}
for _, job in Venue.jobs(p, l, 1, true) do
	if job.name == "concourse" then
		for _, part in job.draw(false) do
			local s: any = summary(part)
			s.job, s.closeRoom = job.line or job.key, part.closeRoom
			table.insert(parts, s)
			if part.closeRoom then
				table.insert(close, part)
				if part.finish == "graphic" and type(part.map) == "table" and part.map.cells then
					map = part.map
				end
			elseif not plain[job.key .. part.name] then
				table.insert(wrong, part.name .. " is new and not marked as a room's")
			end
		end
	end
end

-- Every furnished surface is in, or on the front of, one of the rooms.
local astray, inside = 0, 0
for _, part in close do
	for i = 0, part.geometry.panels - 1 do
		local at = i * 80
		local x, y, z = f(part.geometry.data, at), f(part.geometry.data, at + 4), f(part.geometry.data, at + 8)
		local found = false
		for _, room in rooms do
			local dx, dz = x - room.door.x, z - room.door.z
			local v, u = dx * room.into.x + dz * room.into.z, dz * room.into.x - dx * room.into.z
			-- A long room follows the bend of the stand, so its sides are further on than its middle.
			local bend = 1 + room.wide * room.wide / 60
			if y > room.door.y - 0.7 and y < room.door.y + room.high + 1.5 and v > -bend and v < room.deep + bend and math.abs(u) < room.wide / 2 + 1 + bend then
				found = true
				break
			end
		end
		if found then
			inside += 1
		else
			astray += 1
		end
	end
end

-- Someone sent to a room is in it, and in nothing solid from the shin up.
local solid = {}
for _, job in Venue.ground(p, l) do
	for _, part in job.draw(false) do
		table.insert(solid, part)
	end
end
local plates = Solid.plates(solid)
for _, room in rooms do
	local at = Venue.inside(room)
	if not Venue.holds(room, at.x, at.y + 1.6, at.z) then
		table.insert(wrong, "where people are sent is not in " .. room.name)
	end
	if Venue.holds(room, at.x - room.into.x * 2.4, at.y + 1.6, at.z - room.into.z * 2.4) then
		table.insert(wrong, "outside the door counts as in " .. room.name)
	end
	local floor = false
	for i = 0, plates.count - 1 do
		local k = i * 60
		local x, y, z = f(plates.boxes, k), f(plates.boxes, k + 4), f(plates.boxes, k + 8)
		local rx, ry, rz = f(plates.boxes, k + 36) / 2, f(plates.boxes, k + 40) / 2, f(plates.boxes, k + 44) / 2
		local dx, dy, dz = at.x - x, 0, at.z - z
		local reach = math.sqrt(rx * rx + ry * ry + rz * rz)
		if dx * dx + dz * dz > (reach + 0.4) ^ 2 or math.abs(at.y + 1.1 - y) > reach + 1.2 then
			continue
		end
		local ux, uy, uz = f(plates.boxes, k + 12), f(plates.boxes, k + 16), f(plates.boxes, k + 20)
		local nx, ny, nz = f(plates.boxes, k + 24), f(plates.boxes, k + 28), f(plates.boxes, k + 32)
		local wx, wy, wz = uy * nz - uz * ny, uz * nx - ux * nz, ux * ny - uy * nx
		-- Points up the middle of the body, each with 0.25 m of body round it.
		for up = 0, 18, 2 do
			dy = at.y + up / 10 - y
			local a, b, c = math.abs(dx * ux + dy * uy + dz * uz), math.abs(dx * nx + dy * ny + dz * nz), math.abs(dx * wx + dy * wy + dz * wz)
			local body = if up < 4 then 0.1 else 0.25
			if a < rx + body and b < ry + body and c < rz + body then
				if up < 4 then
					floor = true
				else
					table.insert(wrong, string.format("something solid %.1f m up where people are sent in %s", up / 10, room.name))
					break
				end
			end
		end
	end
	if not floor then
		table.insert(wrong, "no floor where people are sent in " .. room.name)
	end
end

-- Each sign and picture on its own, as the game paints them, and the lettering that goes on it.
local signs, lettered = 0, 0
if map then
	for name, cell in map.cells do
		local canvas, words = Canvas.piece(map, cell, 1)
		signs += 1
		lettered += #words
		local colours, first = 1, buffer.readu32(canvas.pixels, 0)
		for i = 4, buffer.len(canvas.pixels) - 4, 4 do
			if buffer.readu32(canvas.pixels, i) ~= first then
				colours = 2
				break
			end
		end
		if colours == 1 and #words == 0 then
			table.insert(wrong, "the sign " .. name .. " has nothing on it")
		end
	end
end
print(dump({ rooms = #rooms, parts = parts, close = #close, astray = astray, panels = inside + astray, signs = signs, lettered = lettered, wrong = wrong }))
