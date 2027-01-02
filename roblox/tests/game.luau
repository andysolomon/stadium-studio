-- Checks the game's own sums from the command line: flight, changes to a design, collision plates and escalator steps.
local Arrival = require("../src/shared/Arrival")
local Designs = require("../src/shared/Designs")
local drawingMark = require("../src/shared/DrawingMark")
local Flight = require("../src/shared/Flight")
local Solid = require("../src/shared/Solid")
local Transit = require("../src/shared/Transit")
local Venue = require("../src/shared/Venue")
local dump = require("./dump")

local failed = 0
local function check(name: string, ok: boolean, detail: any?)
	if not ok then
		failed += 1
	end
	print((if ok then "ok   " else "FAIL ") .. name .. (if detail ~= nil then "  " .. tostring(detail) else ""))
end
local function raises(fn: () -> ()): string?
	local ok, message = pcall(fn)
	return if ok then nil else tostring(message)
end

-- Flight.
local ball = Flight.ball("Soccer")
local vacuum = Flight.shot(ball, 30, math.rad(45), nil, true)
local real = Flight.shot(ball, 30, math.rad(45))
check("no air: a 30 m/s shot at 45 degrees goes v²/g", math.abs(vacuum.range - 900 / 9.81) < 0.5, vacuum.range)
check("air: the same shot goes 45 to 65 m", real.range > 45 and real.range < 65, real.range)
check("air: it lands slower than it left", real.speed < 30 and real.speed > 15, real.speed)
local curled = Flight.shot(ball, 28, math.rad(18), { 0, 60, 0 })
local other = Flight.shot(ball, 28, math.rad(18), { 0, -60, 0 })
check("spin about the upright axis bends a 28 m/s free kick 2 to 9 m", math.abs(curled.drift) > 2 and math.abs(curled.drift) < 9, curled.drift)
check("and the other way with the other spin", math.abs(curled.drift + other.drift) < 1e-6 and curled.drift * other.drift < 0)
-- The ball goes along +Z, so its top moves back when it turns about -X.
local back = Flight.shot(ball, 28, math.rad(18), { -60, 0, 0 })
local top = Flight.shot(ball, 28, math.rad(18), { 60, 0, 0 })
check("backspin carries further than topspin", back.range > top.range + 10, back.range .. " against " .. top.range)
check("a tennis ball is slowed more than a football", Flight.shot(Flight.ball("Tennis"), 30, math.rad(45)).range < real.range)
check("every sport has a ball", Flight.ball("Basketball · NBA").name == "Basketball" and Flight.ball("Athletics").name == "Football")

-- Designs.
local choices = Designs.choices()
check("25 venues to choose from", #choices == 25, #choices)
local p = Designs.open(1)
check("the first is Harbor Park, and it passes the app's rules", p.name == "Harbor Park" and Designs.checked(Designs.copy(p)).name == "Harbor Park")
local all = true
for i = 1, #choices do
	local reason = raises(function()
		Designs.checked(Designs.copy(Designs.open(i)))
	end)
	if reason then
		all = false
		print("     ", choices[i].name, reason)
	end
end
check("every venue passes the app's rules", all)
local domed = Designs.apply(p, { kind = "set", path = { "roof", "kind" }, value = "Dome" })
check("a roof can be changed, and the design it came from is left alone", domed.roof.kind == "Dome" and p.roof.kind == "Perimeter")
check("a roof that does not exist is refused", raises(function()
	Designs.apply(p, { kind = "set", path = { "roof", "kind" }, value = "Balloon" } :: any)
end) ~= nil)
check("a path that is not on the list is refused", raises(function()
	Designs.apply(p, { kind = "set", path = { "seed" }, value = 5 } :: any)
end) ~= nil)
check("a colour must be a colour", raises(function()
	Designs.apply(p, { kind = "set", path = { "equipment", "brand" }, value = "red" } :: any)
end) ~= nil)
local grown = Designs.apply(p, { kind = "rows", tier = 1, by = 6 })
local before, after = Venue.solve(p).total, Venue.solve(grown).total
check("six more rows in the lower tier seat more people", after > before, before .. " -> " .. after)
local three = Designs.apply(p, { kind = "tiers", count = 3 })
check("a third tier can be added", #three.stands.north.tiers == 3 and Venue.solve(three).total > before)
local ice = Designs.apply(p, { kind = "set", path = { "sport", "kind" }, value = "Ice hockey" })
check("the sport can be changed, and the bowl closes in round it", ice.sport.kind == "Ice hockey" and ice.sport.length < 70 and Venue.solve(ice).total > 0)
local bad = Designs.copy(p)
bad.roof.clearance = 900
local why = raises(function()
	Designs.checked(bad)
end)
check("a design that breaks the app's rules is refused, in words", why ~= nil and why:find("roof.clearance") ~= nil, why)
check("a venue past the end of the list is refused", raises(function()
	Designs.apply(p, { kind = "venue", index = 99 })
end) ~= nil)

-- Plates.
local l = Venue.solve(p)
local parts = {}
local rooms = 0
for _, job in Venue.ground(p, l) do
	local drawn = job.draw(false)
	for _, part in drawn do
		table.insert(parts, part)
	end
	if job.rooms then
		rooms += Solid.plates(drawn).count
	end
end
local exits, arrows = 0, 0
for _, part in parts do
	for _, sign in part.labels or {} do
		if sign.exit then
			exits += 1
		end
		if sign.text:find("◀") or sign.text:find("▶") then
			arrows += 1
		end
	end
end
check("native lettering includes exits and ground-level directions", exits >= 8 and arrows >= 8, exits .. " exits, " .. arrows .. " directions")
local plates = Solid.plates(parts)
check("Harbor Park has between 60,000 and 110,000 plates", plates.count > 60000 and plates.count < 110000, plates.count .. " and " .. plates.triangleCount .. " triangles")
check("its concourses are made close up, with their stairs and the walls of their rooms", rooms > 15000, rooms)
local level, square = true, true
local f = buffer.readf32
for i = 0, plates.count - 1 do
	local at = i * 60
	local ux, uy, uz, nx, ny, nz =
		f(plates.boxes, at + 12), f(plates.boxes, at + 16), f(plates.boxes, at + 20), f(plates.boxes, at + 24), f(plates.boxes, at + 28), f(plates.boxes, at + 32)
	if math.abs(ux * nx + uy * ny + uz * nz) > 1e-3 or math.abs(ux * ux + uy * uy + uz * uz - 1) > 1e-3 then
		square = false
	end
	if f(plates.boxes, at + 36) <= 0 or f(plates.boxes, at + 44) <= 0 then
		level = false
	end
end
check("every plate has a length and a width, and runs square to the way it faces", level and square)
check("the same drawing gives the same mark", Solid.mark(plates) == Solid.mark(Solid.plates(parts)))
local tiny = { count = 1, triangleCount = 1, boxes = buffer.create(60), triangles = buffer.create(40) }
local original = Solid.mark(tiny)
local changed = 0
for i = 0, 21 do
	local buf = if i < 12 then tiny.boxes else tiny.triangles
	local at = (if i < 12 then i else i - 12) * 4
	buffer.writef32(buf, at, 3.5)
	if Solid.mark(tiny) ~= original then
		changed += 1
	end
	buffer.writef32(buf, at, 0)
end
check("moving any box axis, size, centre or triangle coordinate or depth invalidates the solid", changed == 22, changed)
-- The pitch is a floor at the height of the grass.
local pitch = false
for i = 0, plates.count - 1 do
	local at = i * 60
	if f(plates.boxes, at + 28) > 0.99 and f(plates.boxes, at + 36) > 60 and f(plates.boxes, at + 44) > 40 and math.abs(f(plates.boxes, at + 4) + Solid.floor / 2) < 0.05 then
		pitch = true
	end
end
check("the pitch is one of them, with its top at the grass", pitch)

-- Plates from single panels. A panel faces the way its first, second and last corners turn.
local function drawn(list: { { { number } } }): { any }
	local data = buffer.create(#list * 80)
	for i, corners in list do
		local at = (i - 1) * 80
		for corner = 1, 4 do
			for axis = 1, 3 do
				buffer.writef32(data, at + (corner - 1) * 12 + (axis - 1) * 4, corners[math.min(corner, #corners)][axis])
			end
		end
		local a, b, d = corners[1], corners[2], corners[#corners]
		local ux, uy, uz, vx, vy, vz = b[1] - a[1], b[2] - a[2], b[3] - a[3], d[1] - a[1], d[2] - a[2], d[3] - a[3]
		local nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
		local size = math.sqrt(nx * nx + ny * ny + nz * nz)
		buffer.writef32(data, at + 48, nx / size)
		buffer.writef32(data, at + 52, ny / size)
		buffer.writef32(data, at + 56, nz / size)
		buffer.writef32(data, at + 76, #corners)
	end
	return { { name = "Test", layer = "concourse", finish = "stone", geometry = { data = data, panels = #list } } }
end
local function floor(long: number, wide: number): { { number } }
	return { { 0, 0, 0 }, { 0, 0, long }, { wide, 0, long }, { wide, 0, 0 } }
end
-- A small edit in the middle of a large draw must invalidate its
-- cached visual even when the outline and most paint stay the same.
local panels = drawn(table.create(123, floor(3, 4)))
local panel = panels[1]
panel.geometry.paints = table.create(123, { r = 1, g = 1, b = 0 })
local sign = { text = "LIFTS", left = { x = 0, y = 1, z = 2 }, right = { x = 3, y = 1, z = 2 }, height = 0.3, exit = false }
panel.labels = { sign }
local before = drawingMark(panels)
buffer.writef32(panel.geometry.data, 59 * 80 + 28, 0.1)
check("moving one corner vertically changes the drawing", before ~= drawingMark(panels))
buffer.writef32(panel.geometry.data, 59 * 80 + 28, 0)
panel.geometry.paints[60] = { r = 1, g = 0.7, b = 0 }
check("changing green alone changes the drawing", before ~= drawingMark(panels))
panel.geometry.paints[60] = panel.geometry.paints[1]
check("undo restores the same drawing", before == drawingMark(panels))
sign.text = "STAIRS"
check("relettering a board changes the drawing", before ~= drawingMark(panels))
sign.text = "LIFTS"
sign.left.y += 0.1
check("moving the lettering affects the cache independently of the geometry", before ~= drawingMark(panels))

local glass = Solid.plates(drawn({
	{ { 0, 0, 0 }, { 0, 0, 3 }, { 0, 1, 3 }, { 0, 1, 0 } },
	{ { 0.025, 0, 0 }, { 0.025, 1, 0 }, { 0.025, 1, 3 }, { 0.025, 0, 3 } },
}))
check(
	"a sheet of glass with two faces is one plate about its middle, not one behind each face",
	glass.count == 1 and math.abs(f(glass.boxes, 0) - 0.0125) < 1e-4 and math.abs(f(glass.boxes, 40) - Solid.wall / 2) < 1e-4,
	glass.count .. " plates, the first at x " .. f(glass.boxes, 0) .. ", " .. f(glass.boxes, 40) .. " thick"
)
local trim = Solid.plates(drawn({ { { 0, 0, 0 }, { 0, 5, 10 }, { 0, 5.2, 10 }, { 0, 0.2, 0 } } }))
local guard = Solid.plates(drawn({ { { 0, 0, 0 }, { 0, 5, 10 }, { 0, 6, 10 }, { 0, 1, 0 } } }))
check("the side of a sloping trim a hand tall is no wall, and a sloping guard a metre tall is", trim.count == 0 and guard.count == 1, trim.count .. " and " .. guard.count)
local shallow = drawn({ floor(4, 3), { { 0, 0, 0 }, { 0, 0, 4 }, { 3, 0, 6 }, { 3, 0, 0 } } })
shallow[1].plateDepth = 0.14
local roof = Solid.plates(shallow)
check(
	"a thin roof keeps its drawn soffit across both halves of a skewed panel",
	roof.count == 1
		and math.abs(f(roof.boxes, 4) + 0.07) < 1e-5
		and math.abs(f(roof.boxes, 40) - 0.14) < 1e-5
		and roof.triangleCount == 2
		and math.abs(f(roof.triangles, 36) - 0.14) < 1e-5
		and math.abs(f(roof.triangles, 76) - 0.14) < 1e-5
)
local skew = Solid.plates(drawn({ { { 0, 0, 0 }, { 0, 0, 4 }, { 3, 0, 6 }, { 3, 0, 0 } } }))
check(
	"a floor that is not square is made as its two halves, and a square one as a box",
	skew.count == 0 and skew.triangleCount == 2 and Solid.plates(drawn({ floor(4, 3) })).count == 1
)
local strips = Solid.plates(drawn({ floor(3, 0.05), floor(0.5, 0.05), floor(5, 0.005), floor(30, 0.03) }))
check("a long strip the width of a handrail is kept, and so is a sliver of floor; a scrap and a hairline are not", strips.count == 2, strips.count)

-- A ceiling, and the sides of a tunnel, which are drawn in narrow slices where its roof comes down.
local function ceiling(long: number, wide: number): { { number } }
	return { { 0, 3, 0 }, { wide, 3, 0 }, { wide, 3, long }, { 0, 3, long } }
end
-- A lift door, 0.59 m wide and 5 cm thick, and the jamb beside it: two thin faces each, front and back.
local function leaf(from: number, to: number, front: number, back: number)
	return { { from, 0, front }, { to, 0, front }, { to, 2.2, front }, { from, 2.2, front } }, { { to, 0, back }, { from, 0, back }, { from, 2.2, back }, { to, 2.2, back } }
end
local jambFront, jambBack = leaf(0.6, 0.69, 0.06, -0.08)
local doorFront, doorBack = leaf(0, 0.59, 0.02, -0.02)
check("a lift door stays shut beside its jamb", Solid.plates(drawn({ jambFront, jambBack, doorFront, doorBack })).count == 1)
local petal = { { 0, 3, 0 }, { 0, 3, 4 }, { 3, 4.5, 4 } }
local roofing, awning = drawn({ petal }), drawn({ petal })
roofing[1].layer = "roof"
check("a sloping three-sided panel holds people where it is part of a roof", Solid.plates(roofing).triangleCount == 1 and Solid.plates(awning).triangleCount == 0)
local lid = Solid.plates(drawn({ ceiling(4, 3) }))
check(
	"a ceiling stops a head where it is drawn, with its plate above it",
	lid.count == 1 and math.abs(f(lid.boxes, 4) - 3 - Solid.ceiling / 2) < 1e-5 and math.abs(f(lid.boxes, 40) - Solid.ceiling) < 1e-5,
	lid.count .. " plates"
)
local skewed = Solid.plates(drawn({ { { 0, 3, 0 }, { 3, 3, 0 }, { 3, 3, 6 }, { 0, 3, 4 } } }))
check("a ceiling that is not square is its two halves, raised by their own thickness", skewed.triangleCount == 2 and math.abs(f(skewed.triangles, 4) - 3 - Solid.ceiling) < 1e-5)
check("the underside of a beam is no ceiling", Solid.plates(drawn({ ceiling(4, 0.3) })).count == 0)
local slab = Solid.plates(drawn({ ceiling(4, 3), { { 0, 3.3, 0 }, { 0, 3.3, 4 }, { 3, 3.3, 4 }, { 3, 3.3, 0 } } }))
check("a slab is one plate, not one for its floor and one for its underside", slab.count == 1, slab.count .. " plates")
local slice = { { { 0, 0, 0 }, { 0, 0, 0.43 }, { 0, 3, 0.43 }, { 0, 3, 0 } } }
local side = drawn(slice)
side[1].name, side[1].layer = "Tunnel structure", "stands"
local bare = drawn(slice)
bare[1].layer = "stands"
check("a narrow slice of a tunnel's side is a wall, and one of trim is not", Solid.plates(side).count == 1 and Solid.plates(bare).count == 0)
local low = { { { 0, 0, 0 }, { 0, 0, 0.43 }, { 0, 1.5, 0.43 }, { 0, 1.5, 0 } } }
check("a narrow pier on a concourse is a wall where it is as tall as a person", Solid.plates(drawn(slice)).count == 1 and Solid.plates(drawn(low)).count == 0)

-- Arrival. People come in on the street, which is the top of the plinth and can be well above a field sunk into the ground.
local plan = require("../src/studio/engine/plan")
for i = 1, #choices do
	local design = Designs.open(i)
	local solved = Venue.solve(design)
	local street = plan.gradeOf(nil, solved.plan)
	if street < 0.5 and i ~= 1 then
		continue
	end
	local at = Arrival.place(design, solved)
	local out = math.sqrt(at.x * at.x + at.z * at.z)
	-- What the server makes solid there: a floor plate or a level triangle with its top under their feet.
	local ground = {}
	for _, job in Venue.jobs(design, solved, 0) do
		if job.name == "platform" then
			for _, part in job.draw(false) do
				table.insert(ground, part)
			end
		end
	end
	local made = Solid.plates(ground)
	local solid = false
	for k = 0, made.count - 1 do
		local b = k * 60
		local cx, cy, cz, ux, uz, ny = f(made.boxes, b), f(made.boxes, b + 4), f(made.boxes, b + 8), f(made.boxes, b + 12), f(made.boxes, b + 20), f(made.boxes, b + 28)
		local along, across = (at.x - cx) * ux + (at.z - cz) * uz, (at.x - cx) * uz - (at.z - cz) * ux
		if ny > 0.99 and math.abs(along) <= f(made.boxes, b + 36) / 2 and math.abs(across) <= f(made.boxes, b + 44) / 2 and math.abs(cy + Solid.floor / 2 - (at.y - 0.4)) < 0.2 then
			solid = true
		end
	end
	for k = 0, made.triangleCount - 1 do
		local t = k * 40
		local ax, ay, az, bx, bz, cx, cz =
			f(made.triangles, t),
			f(made.triangles, t + 4),
			f(made.triangles, t + 8),
			f(made.triangles, t + 12),
			f(made.triangles, t + 20),
			f(made.triangles, t + 24),
			f(made.triangles, t + 32)
		local s1 = (bx - ax) * (at.z - az) - (bz - az) * (at.x - ax)
		local s2 = (cx - bx) * (at.z - bz) - (cz - bz) * (at.x - bx)
		local s3 = (ax - cx) * (at.z - cz) - (az - cz) * (at.x - cx)
		if ((s1 >= 0 and s2 >= 0 and s3 >= 0) or (s1 <= 0 and s2 <= 0 and s3 <= 0)) and math.abs(ay - (at.y - 0.4)) < 0.2 then
			solid = true
		end
	end
	check(
		choices[i].name .. ": people arrive standing on the street, outside the wall, on solid ground",
		-- On level ground the land itself is under them, beyond the plinth.
		math.abs(at.y - (street + 0.4)) < 0.2 and out > 40 and at.reach >= out and (solid or street < 0.5),
		string.format(
			"street %.1f m, feet at %.2f m, %.0f m out%s",
			street,
			at.y - 0.4,
			out,
			if solid then ", on the plinth" elseif street < 0.5 then ", on the land beyond the plinth" else ", nothing solid under them"
		)
	)
end

-- Escalators: which blocks of the ground are their steps. Two machines side by side, ten metres long and four high.
local pair: { Transit.Belt } = {
	{ ax = 0, az = 0, bx = 10, bz = 0, low = 0, high = 4, flat = 1, up = true },
	{ ax = 0, az = 1.6, bx = 10, bz = 1.6, low = 0, high = 4, flat = 1, up = false },
}
local vx, vz, which = Transit.moving(pair, 5, 2.1, 0, 1.008, 0.35)
check("a step half way up an escalator carries people up it at 0.5 m/s", vx == 0.5 and vz == 0 and which == 1)
vx, vz, which = Transit.moving(pair, 5, 1.9, 1.6, 0.35, 1.008)
check("the machine beside it runs the other way", vx == -0.5 and vz == 0 and which == 2)
check("the level steps at its foot and its head move too", Transit.moving(pair, 0.2, 0, 0, 1.008, 0.4) == 0.5 and Transit.moving(pair, 9.8, 4, 0, 1.008, 0.4) == 0.5)
check("the floor it stands on does not", Transit.moving(pair, 0.5, 0, 0, 6, 3) == nil)
check("nor the floor past its end", Transit.moving(pair, -0.4, 0, 0, 1.008, 0.4) == nil and Transit.moving(pair, 10.4, 4, 0, 1.008, 0.4) == nil)
check("nor the casing beside its steps", Transit.moving(pair, 5, 2.1, 0.6, 1.008, 0.35) == nil)
check("nor a step of the flight over it", Transit.moving(pair, 5, 5, 0, 1.008, 0.35) == nil)
check("nor the yellow line across its end", Transit.moving(pair, 0.03, 0.02, 0, 1.24, 0.09) == nil)

print(if failed == 0 then "all passed" else failed .. " failed")
if failed > 0 then
	error("failed", 0)
end
