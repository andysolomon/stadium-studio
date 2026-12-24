local Venue = require("../src/shared/Venue")
local presets = require("../src/studio/model/presets")
local surface = require("../src/studio/geometry/surface")
local args = { ... }
local p = presets.makePreset(nil, tonumber(args[1]))
local l = Venue.solve(p)
local nth, trace = tonumber(args[5]) or 1, tonumber(args[6])
for _, class in { surface.Surface.prototype, surface.Sweep.prototype } do
	for _, name in { "quad", "tri", "prism", "box", "bay", "beam", "rod", "band", "ribbon", "slabTo", "polygon", "haunch" } do
		local f = rawget(class, name)
		if f and trace then
			class[name] = function(self, ...)
				local before = self.size // 4
				f(self, ...)
				if before <= trace and self.size // 4 > trace and not self.trace then
					self.trace = debug.traceback()
				end
			end
		end
	end
end
local finish = surface.Surface.prototype.finish
surface.Surface.prototype.finish = function(self)
	local g = finish(self)
	g.trace = self.trace
	return g
end
for _, job in Venue.jobs(p, l, 1) do
	if job.name ~= args[2] then
		continue
	end
	for _, part in job.draw(false) do
		if part.name == args[3] and part.target == args[4] then
			nth -= 1
			if nth > 0 then
				continue
			end
			local g = part.geometry
			if trace then
				print(g.trace)
				return
			end
			for i = 0, g.panels - 1 do
				local t = {}
				for k = 0, 11 do
					t[k + 1] = string.format("%.3f", buffer.readf32(g.data, i * 80 + k * 4))
				end
				t[13] = tostring(buffer.readf32(g.data, i * 80 + 76))
				print(table.concat(t, " "))
			end
			return
		end
	end
end
