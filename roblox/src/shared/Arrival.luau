--!strict
-- Where a new player stands: on the street outside the south stand. The street is the top of the plinth, which in a venue
-- whose field is sunk into the ground is well above the field, and does not reach equally far on every side.
local Venue = require("./Venue")
local plan = require("../studio/engine/plan")

local Arrival = {}

local read = buffer.readf32

export type Place = {
	--- Where to stand, in metres.
	x: number,
	y: number,
	z: number,
	--- How far the plinth and this place reach from the middle of the field.
	reach: number,
}

--- The level panels of the top of the plinth, each as its corners on plan and then its height, and how far they reach.
local function plinth(design: any, layout: any): ({ { number } }, number)
	local tops: { { number } } = {}
	local reach = layout.radius
	local street = plan.gradeOf(nil, layout.plan)
	for _, job in Venue.jobs(design, layout, 0) do
		if job.name ~= "platform" then
			continue
		end
		for _, part in job.draw(true) do
			local g = part.geometry
			for k = 0, g.panels - 1 do
				local at = k * 80
				local corners = if read(g.data, at + 76) == 3 then 3 else 4
				local top: { number } = {}
				local low, high = math.huge, -math.huge
				for corner = 0, corners - 1 do
					local x, y, z = read(g.data, at + corner * 12), read(g.data, at + corner * 12 + 4), read(g.data, at + corner * 12 + 8)
					reach = math.max(reach, math.sqrt(x * x + z * z))
					low, high = math.min(low, y), math.max(high, y)
					table.insert(top, x)
					table.insert(top, z)
				end
				-- The coping of the parapet round a raised street is level too, and nobody arrives on top of it.
				if high - low < 0.05 and high < street + 0.3 then
					table.insert(top, high)
					table.insert(tops, top)
				end
			end
		end
	end
	return tops, reach
end

--- The height of the highest of those panels over a place, or nothing where none is.
local function under(tops: { { number } }, x: number, z: number): number?
	local best: number? = nil
	for _, top in tops do
		local corners = (#top - 1) // 2
		local turn, inside = 0, true
		for i = 0, corners - 1 do
			local j = (i + 1) % corners
			local ax, az, bx, bz = top[i * 2 + 1], top[i * 2 + 2], top[j * 2 + 1], top[j * 2 + 2]
			local side = (bx - ax) * (z - az) - (bz - az) * (x - ax)
			if side ~= 0 then
				if turn == 0 then
					turn = if side > 0 then 1 else -1
				elseif (side > 0) ~= (turn > 0) then
					inside = false
					break
				end
			end
		end
		if inside and (not best or top[#top] > best) then
			best = top[#top]
		end
	end
	return best
end

--- Where to arrive at a venue: 26 m out from the wall of the south stand, or as far out as the street reaches where the
--- field lies below it, and standing on whatever ground is there.
function Arrival.place(design: any, layout: any): Place
	local back = 0
	for _, zone in layout.zones do
		if zone.part == "south" and zone.back then
			back = zone.back.d0
		end
	end
	local tops, reach = plinth(design, layout)
	local street = plan.gradeOf(nil, layout.plan)
	local near = back + design.facade.offset
	local at: any, ground: number? = nil, nil
	for d = near + 26, near + 6, -2 do
		at = plan.sample(nil, layout.plan, "south", 0.5, plan.flat(nil, d, 0))
		ground = under(tops, at.x, at.z)
		if ground and street >= 0.5 then
			-- Clear of the parapet at the edge of the street.
			local beyond = plan.sample(nil, layout.plan, "south", 0.5, plan.flat(nil, d + 1.5, 0))
			ground = under(tops, beyond.x, beyond.z) and ground
		end
		if ground or street < 0.5 then
			break
		end
	end
	return { x = at.x, y = math.max(0, ground or 0) + 0.4, z = at.z, reach = math.max(reach, math.sqrt(at.x * at.x + at.z * at.z) + 6) }
end

return Arrival
