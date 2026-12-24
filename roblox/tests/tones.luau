-- Works out the colour of every seat of every venue with the compiled engine and prints the totals, one line of
-- JSON a venue, for holding against the app's.
local artwork = require("../src/studio/engine/artwork")
local dump = require("./dump")
local layout = require("../src/studio/engine/layout")
local presets = require("../src/studio/model/presets")

for v = 0, #presets.templates - 1 do
	local p = presets.makePreset(nil, v)
	local l = layout.solve(nil, p)
	local out = { seats = 0, red = 0, green = 0, blue = 0 }
	for _, d in l.decks do
		local places = artwork.seatTable(nil, p, l, d)
		local sample = artwork.seatPaint(nil, p, l, d, function() end)
		local seat = { u = 0, v = 0, section = 0, row = 0, index = 0, number = 0 }
		for i = 0, places.count - 1 do
			seat.u, seat.v, seat.index = places.coords[2 * i], places.coords[2 * i + 1], i
			seat.section, seat.row = places.sections[i], places.rows[i]
			seat.number = i - d.rows[seat.row + 1].first
			local tone = sample(nil, seat)
			out.seats += 1
			out.red += bit32.extract(tone, 16, 8)
			out.green += bit32.extract(tone, 8, 8)
			out.blue += bit32.extract(tone, 0, 8)
		end
	end
	print(dump(out))
end
