-- Draws venues with the compiled engine and prints a summary of every part. Arguments: the detail, then the numbers of
-- the venues.
local dump = require("./dump")
local summary = require("./summary")
local Venue = require("../src/shared/Venue")

local presets = require("../src/studio/model/presets")
local args = { ... }
local detail = tonumber(args[1])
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
