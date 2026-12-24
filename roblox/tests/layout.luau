-- Solves every venue and prints what it worked out, one line of JSON each.
local dump = require("./dump")
local layout = require("../src/studio/engine/layout")
local presets = require("../src/studio/model/presets")

for i = 0, #presets.templates - 1 do
	local project = presets.makePreset(nil, i)
	print(dump({ project = project, layout = layout.solve(nil, project) }))
end
