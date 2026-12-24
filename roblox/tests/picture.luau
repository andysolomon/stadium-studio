-- Paints a venue's pitch with the game's own painter and prints it as a plain picture file (PPM), for looking at.
-- Arguments: the venue, the detail, and how wide in pixels.
local Canvas = require("../src/shared/Canvas")
local Venue = require("../src/shared/Venue")
local presets = require("../src/studio/model/presets")
local args = { ... }
local p = presets.makePreset(nil, tonumber(args[1]))
local l = Venue.solve(p)
local picture
for _, job in Venue.jobs(p, l, tonumber(args[2]) or 0) do
	if job.name == "field" then
		for _, part in job.draw(false) do
			if part.finish == "field" then
				picture = part.map
			end
		end
	end
end
local width = tonumber(args[3]) or 512
local height = math.round(width * picture.height / picture.width)
local t = os.clock()
local c = Canvas.paint(picture, width, height, 1, 1, 0, 0)
local took = os.clock() - t
local rows = { "P3", `{width} {height}`, "255" }
for y = 0, height - 1 do
	local row = table.create(width * 3)
	for x = 0, width - 1 do
		local at = (y * width + x) * 4
		table.insert(row, buffer.readu8(c.pixels, at))
		table.insert(row, buffer.readu8(c.pixels, at + 1))
		table.insert(row, buffer.readu8(c.pixels, at + 2))
	end
	table.insert(rows, table.concat(row, " "))
end
print(table.concat(rows, "\n"))
print("# " .. math.round(took * 1000) .. " ms")
