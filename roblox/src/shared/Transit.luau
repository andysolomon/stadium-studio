--!strict
--!native
--!optimize 2
-- What carries people between floors without their walking: the lifts, taken from door to door, and the escalators,
-- whose steps move whoever stands on them. Where they are is read from the layout by the app's own code
-- (src/render/transit.ts), so a lift stops and a step moves exactly where the drawing shows one.
local transit = require("../studio/render/transit")

local Transit = {}

--- Where someone stands to take a car, in metres, and the way into the car from there.
export type Stop = { x: number, y: number, z: number, nx: number, nz: number }
--- One car and the floors it opens on, lowest first.
export type Lift = { key: string, stops: { Stop } }
--- A moving stair: the line of its steps on plan from foot to head, the level steps at each end, and the way it runs.
export type Belt = { ax: number, az: number, bx: number, bz: number, low: number, high: number, flat: number, up: boolean }

--- Metres a second.
Transit.speed = transit.beltSpeed :: number
--- How far in front of a door its passenger stands, and how near to that someone has to be to call the car.
Transit.door = transit.door :: { stand: number, reach: number, deep: number }

function Transit.lifts(l: any): { Lift }
	return transit.lifts(nil, l)
end

--- Where somebody at one stop of a lift is at another: in the same place in its car, or in front of its doors.
function Transit.ridden(from: Stop, to: Stop, x: number, z: number): { x: number, z: number, inside: boolean }
	return transit.ridden(nil, from, to, x, z)
end

function Transit.belts(l: any): { Belt }
	return transit.belts(nil, l)
end

--- Whether a level plate of the ground is one of an escalator's steps, and if it is, the way it carries people: metres
--- a second along x and along z, and which escalator. The plate is given by the middle of its top and its two sizes. A
--- step is a metre wide, a foot or more deep and lies across the middle of its machine; the floors and the casing beside
--- it are not, nor is the yellow line across each end.
function Transit.moving(belts: { Belt }, x: number, top: number, z: number, long: number, wide: number): (number?, number?, number?)
	if math.max(long, wide) > 1.3 or math.min(long, wide) < 0.2 then
		return nil, nil, nil
	end
	for i, b in belts do
		local dx, dz = b.bx - b.ax, b.bz - b.az
		local length = math.sqrt(dx * dx + dz * dz)
		local ux, uz = dx / length, dz / length
		local along, across = (x - b.ax) * ux + (z - b.az) * uz, (x - b.ax) * uz - (z - b.az) * ux
		if along < 0 or along > length or math.abs(across) > 0.3 then
			continue
		end
		local share = math.clamp((along - b.flat) / (length - 2 * b.flat), 0, 1)
		-- A step stands up to half a riser above or below the slope through the middle of the flight.
		if math.abs(top - (b.low + (b.high - b.low) * share)) > 0.2 then
			continue
		end
		local way = if b.up then Transit.speed else -Transit.speed
		return ux * way, uz * way, i
	end
	return nil, nil, nil
end

return Transit
