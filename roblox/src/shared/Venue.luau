--!strict
-- A venue as the app would draw it: a design, solved, and every piece of it as a job. A piece is drawn when the game has
-- the time and the player is near enough to see it, so a stadium appears a part at a time.
local artwork = require("../studio/engine/artwork")
local bowl = require("../studio/geometry/bowl")
local equipment = require("../studio/geometry/equipment")
local event = require("../studio/geometry/event")
local facade = require("../studio/geometry/facade")
local field = require("../studio/geometry/field")
local interiors = require("../studio/geometry/interiors")
local landmarks = require("../studio/geometry/landmarks")
local lib = require("../studio/lualib_bundle")
local layout = require("../studio/engine/layout")
local naming = require("../studio/geometry/naming")
local plan = require("../studio/engine/plan")
local roof = require("../studio/geometry/roof")
local sculpt = require("../studio/geometry/sculpt")
local seats = require("../studio/geometry/seats")
local signage = require("../studio/geometry/signage")
local structure = require("../studio/geometry/structure")
local surface = require("../studio/geometry/surface")
local teamDraw = require("../studio/geometry/team-draw")
local three = require("../studio/three")
local tunnels = require("../studio/geometry/tunnels")
local undercroft = require("../studio/geometry/undercroft")
local walkout = require("../studio/geometry/walkout")

--- What the compiled engine hands over for each mesh. See src/geometry/types.ts and compile/runtime/geometry/surface.luau.
export type Part = {
	name: string,
	layer: string,
	target: string,
	finish: string,
	part: string?,
	level: number?,
	cast: boolean?,
	plateDepth: number?,
	labels: { any }?,
	map: any,
	--- The clubs and shops of a concourse, furnished to be walked into.
	closeRoom: boolean?,
	geometry: { data: buffer, paints: { { r: number, g: number, b: number } }, panels: number, world: number, lamps: any },
}
export type Spot = { x: number, y: number, z: number }
export type Job = {
	name: string,
	--- Pieces with the same key replace each other when the design changes.
	key: string,
	--- A concourse holds a great many small things that no one outside can make out, so it is also drawn as an outline.
	rooms: boolean,
	--- Points along the piece, in metres, to tell how near a player is.
	line: { Spot },
	draw: (outline: boolean) -> { Part },
}
export type Detail = number
--- A club or a shop someone can walk into, in metres. `door` is the middle of its front and `into` points in from there.
export type Room = {
	deck: string,
	kind: string,
	--- What the venue uses it for, where that is not plain from how it is fitted out: a dressing room is fitted out as a shop is.
	use: string,
	name: string,
	door: Spot,
	into: { x: number, z: number },
	wide: number,
	deep: number,
	high: number,
}

local Venue = {}

--- Works out where everything in a design goes.
function Venue.solve(p: any): any
	return layout.solve(nil, p)
end

--- A sign's lettering as a name to read: "TEAM LA STORE" is Team LA Store.
local function titled(sign: string): string
	return (sign:gsub("%u%u%u+", function(word)
		return word:sub(1, 1) .. word:sub(2):lower()
	end))
end

--- Every club and shop with a door onto a concourse.
function Venue.rooms(p: any, l: any): { Room }
	local look = naming.lookOf(nil, p, l)
	local rooms: { Room } = {}
	for _, d in l.decks do
		local w = l.walks[d.key]
		if not w or not w.hosts or not w.accessible then
			continue
		end
		local sweep = lib.__TS__New(surface.Sweep, l.plan, d.part)
		for _, bay in w.bays do
			if bay.kind ~= "lounge" and bay.kind ~= "shop" then
				continue
			end
			local frame = interiors.bayFrame(nil, sweep, w, bay)
			local door, back = frame:point(0, 0, 0), frame:point(0, bay.depth, 0)
			local x, z = back.x - door.x, back.z - door.z
			local long = math.max(1e-6, math.sqrt(x * x + z * z))
			local place = bay.place ~= nil and look.places[bay.place + 1]
			table.insert(rooms, {
				deck = d.key,
				kind = bay.kind,
				use = if place then place.kind elseif bay.kind == "shop" then "shop" else "club",
				name = if place then place.name else titled(if bay.kind == "shop" then look.shop else look.club),
				door = { x = door.x, y = w.floor, z = door.z },
				into = { x = x / long, z = z / long },
				wide = bay.width,
				deep = bay.depth,
				high = bay.head,
			})
		end
	end
	return rooms
end

--- Where someone sent to a room stands: a step and a half in from its door, on its floor.
function Venue.inside(room: Room): Spot
	return { x = room.door.x + room.into.x * 1.2, y = room.door.y, z = room.door.z + room.into.z * 1.2 }
end

--- Whether a place, in metres, is inside a room.
function Venue.holds(room: Room, x: number, y: number, z: number): boolean
	local dx, dz = x - room.door.x, z - room.door.z
	local v, u = dx * room.into.x + dz * room.into.z, dz * room.into.x - dx * room.into.z
	return y > room.door.y - 0.2 and y < room.door.y + room.high and v > 0 and v < room.deep and math.abs(u) < room.wide / 2
end

--- Points along one of the engine's edges, `up` metres above it.
local function along(l: any, part: string, edge: any, up: number): { Spot }
	local line = {}
	for i = 0, 6 do
		local s = plan.sample(nil, l.plan, part, i / 6, edge)
		table.insert(line, { x = s.x, y = s.y + up, z = s.z })
	end
	return line
end

local STRIDE = 80
local read, write = buffer.readf32, buffer.writef32

--- One model stood at many places, as a single surface. `matrices` holds sixteen numbers for each place, as the app
--- gives them to the graphics card; `tone(i)` is the colour of the i-th, which multiplies the model's own.
local function stamped(model: any, matrices: any, count: number, tone: (i: number) -> any): any
	local panels = model.panels
	local data = buffer.create(math.max(1, count * panels) * STRIDE)
	local paints = table.create(count * panels)
	local n = 0
	for i = 0, count - 1 do
		local m = i * 16
		local xx, xz, yy, zx, zz = matrices[m], matrices[m + 2], matrices[m + 5], matrices[m + 8], matrices[m + 10]
		local ox, oy, oz = matrices[m + 12], matrices[m + 13], matrices[m + 14]
		local shades = tone(i)
		for k = 0, panels - 1 do
			local from, to = k * STRIDE, n * STRIDE
			for corner = 0, 4 do
				local at = from + corner * 12
				local x, y, z = read(model.data, at), read(model.data, at + 4), read(model.data, at + 8)
				-- The fifth is the way the panel faces, which turns but does not move.
				local still = corner == 4
				write(data, to + corner * 12, xx * x + zx * z + (if still then 0 else ox))
				write(data, to + corner * 12 + 4, (if still then y else yy * y + oy))
				write(data, to + corner * 12 + 8, xz * x + zz * z + (if still then 0 else oz))
			end
			buffer.copy(data, to + 60, model.data, from + 60, 20)
			n += 1
			paints[n] = shades[k + 1]
		end
	end
	return { data = data, paints = paints, panels = n, world = 0 }
end

--- The colours of one chair in one seat colour: each of the chair's own paints, tinted.
local function tinted(model: any, r: number, g: number, b: number): { any }
	local shades = table.create(model.panels)
	local known: { [any]: any } = {}
	for k, paint in model.paints do
		local shade = known[paint]
		if not shade then
			shade = { r = paint.r * r, g = paint.g * g, b = paint.b * b }
			known[paint] = shade
		end
		shades[k] = shade
	end
	return shades
end

--- The chairs of one tier, each in its own colour.
function Venue.seats(p: any, l: any, d: any, detail: Detail): { Part }
	local style = d.config.seatStyle or p.seating.style
	local model = seats.chair(nil, style, detail)
	local places = artwork.seatTable(nil, p, l, d)
	local sample = artwork.seatPaint(nil, p, l, d, function() end)
	local seat = { u = 0, v = 0, section = 0, row = 0, index = 0, number = 0 }
	local byTone: { [number]: { any } } = {}
	local geometry = stamped(model, places.matrices, places.count, function(i)
		seat.u, seat.v, seat.index = places.coords[2 * i], places.coords[2 * i + 1], i
		seat.section, seat.row = places.sections[i], places.rows[i]
		seat.number = i - d.rows[seat.row + 1].first
		local tone = sample(nil, seat)
		local shades = byTone[tone]
		if not shades then
			local channel = function(at: number): number
				return three.toLinear(bit32.extract(tone, at, 8) / 255)
			end
			shades = tinted(model, channel(16), channel(8), channel(0))
			byTone[tone] = shades
		end
		return shades
	end)
	return {
		{ name = "Seats", layer = "seats", target = d.key, finish = "plastic", part = d.part, level = d.level, cast = false, geometry = geometry } :: any,
	}
end

--- The people in one tier.
function Venue.crowd(p: any, l: any, d: any, detail: Detail): { Part }
	local quality = math.min(detail, if p.crowd.detail == "High" then 2 elseif p.crowd.detail == "Low" then 0 else 1)
	local places = artwork.seatTable(nil, p, l, d)
	local made = seats.audience(nil, p, d, places, quality)
	local parts: { Part } = {}
	for j, bucket in made.buckets do
		local count = bucket.matrices.length // 16
		if count == 0 then
			continue
		end
		local model = seats.spectatorModel(nil, quality, j - 1)
		local colors = bucket.colors
		local geometry = stamped(model, bucket.matrices, count, function(i)
			return tinted(model, colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2])
		end)
		table.insert(parts, { name = "Supporters", layer = "crowd", target = "crowd", finish = "crowd", part = d.part, level = d.level, cast = false, geometry = geometry } :: any)
	end
	if made.accessories.size > 0 then
		table.insert(
			parts,
			{ name = "Scarves and flags", layer = "crowd", target = "crowd", finish = "crowd", part = d.part, level = d.level, cast = false, geometry = made.accessories:finish() } :: any
		)
	end
	return parts
end

--- Every piece of a venue, in the order the app draws them. `furnished` lays the tables, hangs the pictures and warms the
--- lights of the clubs and shops, for someone near enough to walk in.
function Venue.jobs(p: any, l: any, detail: Detail, furnished: boolean?): { Job }
	local look = naming.lookOf(nil, p, l)
	local title = if p.equipment.name ~= "" then p.equipment.name else p.name
	local signs = signage.signAtlas(nil, look, title, false)
	-- Which piece of the picture is which sign, for painting one of them alone.
	signs.map.cells = signs.cells
	local ctx = {
		p = p,
		l = l,
		q = detail,
		close = furnished == true,
		image = function() end,
		signs = signs,
		words = if detail == 1 then signage.wayfinding(nil, look) else nil,
		skins = function(_: any, kind: string)
			return { skin = kind }
		end,
	}
	local jobs: { Job } = {}
	local middle = { { x = 0, y = 0, z = 0 } }
	local function add(name: string, key: string, line: { Spot }, draw: (outline: boolean) -> { Part }, rooms: boolean?)
		table.insert(jobs, { name = name, key = key, line = line, draw = draw, rooms = rooms == true })
	end
	add("platform", "foundation", middle, function()
		return equipment.platform(nil, ctx, false)
	end)
	add("field", "pitch", middle, function()
		return field.field(nil, ctx)
	end)
	if l.event.active then
		add("event", "event", middle, function()
			return event.eventGeometry(nil, ctx)
		end)
	end
	local drawn = l.plan.venue and l.plan.venue.drawn
	if p.roof.kind == "Freeform" and drawn and drawn.roof then
		add("sculpt", "sculpted roof", middle, function()
			return sculpt.sculptedRoof(nil, ctx)
		end)
	end
	if l.plan.survey and not drawn then
		add("landmark", "landmark", middle, function()
			return landmarks.landmark(nil, ctx)
		end)
	end
	add("equipment", "equipment", middle, function()
		return equipment.equipment(nil, ctx)
	end)
	if p.concourse.undercroft then
		add("undercroft", "event level", middle, function()
			return undercroft.undercroft(nil, ctx)
		end)
	end
	for _, z in l.zones do
		if not z.enabled then
			continue
		end
		if z.extra then
			add("corner", z.part .. " extra", middle, function()
				return structure.cornerFeature(nil, ctx, z)
			end)
			continue
		end
		if #z.decks == 0 then
			continue
		end
		local back = along(l, z.part, z.back, 0)
		add("frame", z.part .. " support", back, function()
			return structure.frame(nil, ctx, z)
		end)
		add("suites", z.part .. " suite", back, function()
			return structure.suites(nil, ctx, z)
		end)
		add("gantry", z.part .. " gantry", back, function()
			return structure.gantry(nil, ctx, z)
		end)
		add("roof", z.part .. " roof", back, function()
			return roof.roof(nil, ctx, z)
		end)
		add("facade", z.part .. " facade", back, function()
			return facade.facade(nil, ctx, z)
		end)
		for _, d in z.decks do
			local front = along(l, z.part, d.front, 0)
			add("bowl", d.key .. " bowl", front, function()
				return bowl.bowl(nil, ctx, d)
			end)
			add("seats", d.key .. " seats", front, function()
				return Venue.seats(p, l, d, detail)
			end)
			if p.crowd.enabled and p.crowd.attendance > 0 then
				add("crowd", d.key .. " audience", front, function()
					return Venue.crowd(p, l, d, detail)
				end)
			end
			local walk = l.walks[d.key]
			if walk then
				local path = along(l, z.part, plan.shifted(nil, walk.inner, 0, walk.floor + 1.5 - walk.inner.y0), 0)
				add("tunnels", d.key .. " tunnels", path, function()
					return tunnels.tunnels(nil, ctx, d)
				end)
				if walk.players then
					-- The teams' rooms spread well to either side of the tunnel, a floor below this concourse.
					local way = table.clone(path)
					if walk.below then
						for _, room in teamDraw.teamVisits(nil, p, l) do
							table.insert(way, room.at)
						end
					end
					add("walkout", d.key .. " players", way, function()
						return walkout.walkout(nil, ctx, d)
					end)
				end
				add("concourse", d.key .. " walk", path, function(outline)
					return structure.concourse(nil, ctx, d, outline)
				end, true)
			end
		end
	end
	return jobs
end

--- Keep walkable assemblies at playing detail. Even a small change of
--- facade subdivision can move a panel across a gate. Close-up jobs also
--- carry the actual posts, stadium turnstiles, stair guards and landings,
--- the rails of the seats, and the press cabin, which has no outline at all.
local occupied = { facade = true, frame = true, walkout = true, landmark = true, tunnels = true, concourse = true, undercroft = true, suites = true, gantry = true, bowl = true }
function Venue.ground(p: any, l: any): { Job }
	local near: { [string]: Job } = {}
	for _, job in Venue.jobs(p, l, 1) do
		if occupied[job.name] then
			near[job.key] = job
		end
	end
	local jobs: { Job } = {}
	for _, job in Venue.jobs(p, l, 0) do
		if job.name ~= "seats" and job.name ~= "crowd" then
			table.insert(jobs, near[job.key] or job)
		end
	end
	return jobs
end

return Venue
