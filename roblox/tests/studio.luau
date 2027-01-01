-- Native collision smoke test. Run in Studio with the place's Stadium
-- folders, a fresh WorldModel under a ViewportFrame, and a 1-based
-- preset index or checked project. Nothing is placed in Workspace.
return function(root, server, client, world, selection)
	local access = require(root.studio.engine.access)
	local walkout = require(root.studio.geometry.walkout)
	local section = require(root.studio.engine["walk-section"])
	local Venue = require(root.shared.Venue)
	local Designs = require(root.shared.Designs)
	local Doors = require(root.shared.Doors)
	local Solid = require(root.shared.Solid)
	local Transit = require(root.shared.Transit)
	local K = require(root.shared.Scale).metre
	local collider = require(server.Collider)
	local Signs = require(client.Signs)
	local design = if typeof(selection) == "number" then Designs.open(selection, {}) else Designs.checked(selection)
	local layout = Venue.solve(design)
	local belts = Transit.belts(layout)
	local params = RaycastParams.new()
	params.RespectCanCollide = true
	local issues = {}
	local missed, signs, moving, supports, barriers = 0, 0, 0, 0, 0
	local function problem(what)
		missed += 1
		if #issues < 8 then
			table.insert(issues, what)
		end
	end
	local slice = os.clock()
	for _, job in Venue.ground(design, layout) do
		local parts = job.draw(false)
		local chunk = Instance.new("Model")
		chunk.Name = job.key
		moving += collider(chunk, Solid.plates(parts), if job.rooms then belts else nil)
		for _, part in parts do
			if not part.labels then
				continue
			end
			for _, board in Signs.dress(part, design) do
				local gui = board:FindFirstChildOfClass("SurfaceGui")
				local text = gui and gui:FindFirstChildWhichIsA("TextLabel", true)
				if board.CanCollide or board.CanQuery or board.CanTouch or not text or text.Text == "" then
					problem(job.key .. " invalid sign")
				end
				signs += 1
				board:Destroy()
			end
		end
		chunk.Parent = world
		if os.clock() - slice > 0.025 then
			task.wait()
			slice = os.clock()
		end
	end
	task.wait()
	local function xyz(p)
		return Vector3.new(p.x, p.y, p.z)
	end
	local function test(name, at)
		supports += 1
		local top = world:Raycast((at + Vector3.yAxis * 0.26) * K, -Vector3.yAxis * (0.52 * K), params)
		if not top or top.Normal.Y < 0.58 or math.abs(top.Position.Y / K - at.Y) > 0.14 then
			problem(name .. " floor " .. (if top then string.format("%.3f", top.Position.Y / K - at.Y) else "missing"))
			return
		end
		local lid = world:Raycast(top.Position + Vector3.yAxis * (0.22 * K), Vector3.yAxis * (1.58 * K), params)
		if lid then
			problem(name .. " obstructed by " .. lid.Instance.Parent.Name)
		end
	end
	local function guard(name, a, b)
		barriers += 1
		if not world:Raycast((xyz(a) + Vector3.yAxis * 0.94) * K, (xyz(b) - xyz(a)) * K, params) then
			problem(name .. " missing barrier")
		end
	end
	local function arrival(name, point)
		if not point then
			return
		end
		local at, look = xyz(point.at), xyz(point.look)
		test(name, at)
		local delta = (look - at) * Vector3.new(1, 0, 1)
		if delta.Magnitude < 0.3 then
			problem(name .. " has no direction")
			return
		end
		test(name .. " first step", at + delta.Unit * 0.6)
	end
	arrival("Entrance", access.entryPoint(nil, layout, true))
	arrival("Concourse", access.entryPoint(nil, layout, false))
	arrival("Tunnel", walkout.playersPoint(nil, design, layout))
	for _, room in Doors.rooms(design, layout) do
		arrival(room.name, room)
	end
	for _, lift in Transit.lifts(layout) do
		for _, stop in lift.stops do
			test(lift.key, xyz(stop))
		end
	end
	for _, d in layout.decks do
		local w = layout.walks[d.key]
		if w.lobby then
			for _, t in w.gates do
				local function face(v)
					return section.walkFace(nil, layout.plan, d.part, w, "outer", t, v)
				end
				local f = face(-1)
				test(d.key .. " lobby", Vector3.new(f.x, w.lobby, f.z))
				guard(d.key .. " overlook", f, face(1.5))
			end
		end
		for _, r in w.links or {} do
			local function point(u, v, y)
				return access.linkPoint(nil, layout.plan, d.part, w, r, u, v, y)
			end
			for j, tread in access.linkTreads(nil, w, r) do
				for _, v in { 0.3, 0.5, 0.7 } do
					test(d.key .. " tread " .. j, xyz(point((tread.a + tread.b) / 2, r.depth * v, tread.y)))
				end
			end
			local u = (r.length - r.landing) / 2
			guard(d.key .. " side wall", point(u, -1, w.floor), point(u, 1, w.floor))
		end
	end
	local count = 0
	for _, piece in world:GetChildren() do
		count += #piece:GetChildren()
	end
	world:ClearAllChildren()
	return { name = design.name, parts = count, signs = signs, moving = moving, supports = supports, barriers = barriers, failures = missed, examples = issues }
end
