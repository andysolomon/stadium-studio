-- Solves every venue and prints what it worked out, one line of JSON each.
local dump = require("./dump")
local access = require("../src/studio/engine/access")
local walkout = require("../src/studio/geometry/walkout")
local layout = require("../src/studio/engine/layout")
local presets = require("../src/studio/model/presets")

for i = 0, #presets.templates - 1 do
	local project = presets.makePreset(nil, i)
	local l = layout.solve(nil, project)
	print(dump({
		project = project,
		layout = l,
		entrance = access.entryPoint(nil, l, true),
		concourse = access.entryPoint(nil, l, false),
		tunnel = walkout.playersPoint(nil, project, l),
	}))
end
