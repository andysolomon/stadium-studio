-- Bakes the chairs and the crowd of venues and prints how many there are and what colour they come to.
local Venue = require("../src/shared/Venue")
local presets = require("../src/studio/model/presets")
local dump = require("./dump")
local args = { ... }
if #args == 0 then
	args = { "0", "2", "6", "18" }
end
local failed = 0
for i = 1, #args do
	local p = presets.makePreset(nil, tonumber(args[i]))
	p.crowd.enabled = true
	local l = Venue.solve(p)
	local t = os.clock()
	local out = { name = p.name, total = l.total, seats = 0, people = 0, panels = 0, red = 0, green = 0, blue = 0 }
	for _, job in Venue.jobs(p, l, 0) do
		if job.name ~= "seats" and job.name ~= "crowd" then
			continue
		end
		for _, part in job.draw(false) do
			local g = part.geometry
			out.panels += g.panels
			if part.layer == "seats" then
				out.seats += g.panels / 2
				for k = 1, g.panels, 2 do
					out.red += g.paints[k].r
					out.green += g.paints[k].g
					out.blue += g.paints[k].b
				end
			elseif part.name == "Supporters" then
				out.people += g.panels / 2
			end
		end
	end
	out.ms = math.round((os.clock() - t) * 1000)
	local ok = out.seats == l.total and out.people > 0 and out.people <= l.total
	if not ok then
		failed += 1
	end
	print(`{if ok then "ok   " else "FAIL "}{p.name}: {out.seats} chairs for {l.total} seats, {out.people} people in them, baked in {out.ms} ms`)
end
if failed > 0 then
	error("failed", 0)
end
