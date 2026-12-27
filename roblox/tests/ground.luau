-- Writes what the server makes solid in one venue, for the tests to walk on: every plate as its eight corners would
-- be too much, so each is its middle, the way it runs, the way it faces and its three sizes, and each level triangle
-- its three corners. All in metres.
local Designs = require("../src/shared/Designs")
local Solid = require("../src/shared/Solid")
local Venue = require("../src/shared/Venue")

local args = { ... }
local i = 3
local function take()
	local value = args[i]
	i += 1
	return value
end
local function value()
	local token = take()
	local kind, data = token:sub(1, 1), token:sub(2)
	if kind == "s" then
		return data
	elseif kind == "n" then
		return tonumber(data)
	elseif kind == "t" or kind == "f" then
		return kind == "t"
	end
	assert(kind == "o" or kind == "a")
	local tab = {}
	for j = 1, tonumber(data) do
		local key = if kind == "o" then take() else j
		tab[key] = value()
	end
	return tab
end
local p = if args[2] == "import" then Designs.checked(value()) else Designs.open(tonumber(args[2]) or 1)
local l = Venue.solve(p)
local read = buffer.readf32
local out = { '{"jobs":[' }
local first = true
-- `outline` gives the building in outline only, as the ground was before the concourses were made close up.
local outline = args[1] == "outline"
for _, job in if outline then Venue.jobs(p, l, 0) else Venue.ground(p, l) do
	if job.name == "seats" or job.name == "crowd" then
		continue
	end
	local plates = Solid.plates(job.draw(false))
	local function numbers(data: buffer, count: number): string
		local list = table.create(count)
		for i = 0, count - 1 do
			list[i + 1] = string.format("%.7g", read(data, i * 4))
		end
		return table.concat(list, ",")
	end
	table.insert(out, (if first then "" else ",") .. '{"key":"' .. job.key .. '","name":"' .. job.name .. '","boxes":[')
	table.insert(out, numbers(plates.boxes, plates.count * 15))
	table.insert(out, '],"triangles":[')
	table.insert(out, numbers(plates.triangles, plates.triangleCount * 10))
	table.insert(out, "]}")
	first = false
end
table.insert(out, "]}")
print(table.concat(out))
