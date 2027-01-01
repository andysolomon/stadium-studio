-- Writes one venue's doors and the rooms of its teams as the game has them, and walks somebody through every door from
-- both sides. Its one argument is the venue, counted from one.
local Designs = require("../src/shared/Designs")
local Doors = require("../src/shared/Doors")
local Venue = require("../src/shared/Venue")
local dump = require("./dump")

local p = Designs.open(tonumber(({ ... })[1]) or 1)
local l = Venue.solve(p)
local doors, rooms, leaves = Doors.of(p, l), Doors.rooms(p, l), {}
local stuck, ajar, astray = 0, 0, 0
for _, door in doors do
	for _, leaf in Doors.leaves(door) do
		table.insert(leaves, leaf)
	end
	for _, side in { -1, 1 } do
		local angle, within = 0, 0
		-- At 5 m a second, which is how fast a character walks.
		for i = -48, 48 do
			local far = i * side * 5 / 60
			angle = Doors.turn(door, angle, { { X = door.x + door.nx * far, Y = door.y, Z = door.z + door.nz * far } } :: any, 1 / 60)
			if i == 0 then
				within = angle
			end
		end
		-- It has gone on ahead of them, and not back at them.
		if within * (if door.slide then 1 else side) < (if door.slide then 0.5 else 0.9) then
			stuck += 1
		end
		for _ = 1, 240 do
			angle = Doors.turn(door, angle, {}, 1 / 60)
		end
		if angle ~= 0 then
			ajar += 1
		end
	end
end
for _, room in rooms do
	if not Doors.holds(room, room.at.x, room.at.y, room.at.z) then
		astray += 1
	end
end
print(dump({ doors = doors, leaves = leaves, rooms = rooms, stuck = stuck, ajar = ajar, astray = astray }))
