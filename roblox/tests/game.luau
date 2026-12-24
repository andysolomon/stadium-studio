-- Checks the game's own sums from the command line: flight, changes to a design, and collision plates.
local Designs = require("../src/shared/Designs")
local Flight = require("../src/shared/Flight")
local Solid = require("../src/shared/Solid")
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
for _, job in Venue.jobs(p, l, 0) do
	if job.name ~= "seats" and job.name ~= "crowd" then
		for _, part in job.draw(false) do
			table.insert(parts, part)
		end
	end
end
local plates = Solid.plates(parts)
check("Harbor Park has between 20,000 and 60,000 plates", plates.count > 20000 and plates.count < 60000, plates.count .. " and " .. plates.triangleCount .. " triangles")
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
-- The pitch is a floor at the height of the grass.
local pitch = false
for i = 0, plates.count - 1 do
	local at = i * 60
	if f(plates.boxes, at + 28) > 0.99 and f(plates.boxes, at + 36) > 60 and f(plates.boxes, at + 44) > 40 and math.abs(f(plates.boxes, at + 4) + Solid.floor / 2) < 0.05 then
		pitch = true
	end
end
check("the pitch is one of them, with its top at the grass", pitch)

print(if failed == 0 then "all passed" else failed .. " failed")
if failed > 0 then
	error("failed", 0)
end
