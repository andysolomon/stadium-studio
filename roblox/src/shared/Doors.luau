--!strict
-- The doors that swing or slide, the lift cars behind them, and the rooms of the teams, read from the layout by the app's own code (src/geometry/doors.ts and
-- team-draw.ts). A leaf is never solid: it gives way to whoever comes to it, so nobody has to wait for it or be caught.
local doors = require("../studio/geometry/doors")
local surface = require("../studio/geometry/surface")
local teamDraw = require("../studio/geometry/team-draw")
local Venue = require("./Venue")

local Doors = {}

type Spot = Venue.Spot
--- One opening, in metres: its middle on the floor, the way through it, and the leaves that hang in it.
export type Door = { x: number, y: number, z: number, nx: number, nz: number, wide: number, high: number, leaves: number, tone: any, deck: string, slide: boolean? }
--- Where a leaf is hinged, and the way it lies when it is shut.
export type Leaf = { x: number, y: number, z: number, ax: number, az: number, wide: number, side: number }
--- One box of a lift car, in metres: its middle across the doorway, its foot, its middle in from the front, and its size.
export type Box = { x: number, y: number, z: number, dx: number, dy: number, dz: number, tone: any, solid: boolean?, lit: boolean? }
--- A room of the teams' that someone can be sent to.
export type Visit = { kind: string, name: string, door: Spot, at: Spot, look: Spot, corners: { Spot }, high: number }

Doors.thick = doors.swing.thick :: number
--- What a lift car is made of.
Doors.car = doors.carBoxes :: { Box }

function Doors.of(p: any, l: any): { Door }
	return doors.doorsOf(nil, p, l)
end

--- The leaves of a door: one, or a pair that meets in the middle.
function Doors.leaves(door: Door): { Leaf }
	local out: { Leaf } = {}
	for i = 0, door.leaves - 1 do
		table.insert(out, doors.leafOf(nil, door, i))
	end
	return out
end

--- The foot of a leaf, counted from one, when its door has opened this far, and the way it lies from there.
function Doors.at(door: Door, leaf: number, angle: number): { x: number, y: number, z: number, ax: number, az: number }
	return doors.leafAt(nil, door, leaf - 1, angle)
end

--- Where the car behind a lift door stands, in studs. Its boxes are measured from here, in metres.
function Doors.carFrame(door: Door, metre: number): CFrame
	local at = doors.carAt(nil, door)
	return CFrame.fromMatrix(Vector3.new(at.x, at.y, at.z) * metre, Vector3.new(at.ax, 0, at.az), Vector3.yAxis)
end

--- The colour of a door, or of a box of a car, as the engine keeps colours.
function Doors.tone(of: { tone: any }): { r: number, g: number, b: number }
	return surface.rgb(nil, of.tone)
end

--- The angle a door is at after `seconds` more, with people's feet at these places. The first who is near enough has it.
function Doors.turn(door: Door, angle: number, feet: { Vector3 }, seconds: number): number
	local to = 0
	for _, at in feet do
		to = doors.pushed(nil, door, at.X, at.Y, at.Z, angle)
		if to ~= 0 then
			break
		end
	end
	local after = angle + (to - angle) * (1 - math.exp(-doors.swing.rate * seconds))
	return if math.abs(to - after) < 0.004 then to else after
end

--- The teams' rooms, or none where the teams still come down from a concourse.
function Doors.rooms(p: any, l: any): { Visit }
	return teamDraw.teamVisits(nil, p, l)
end

--- Whether a place, in metres, is inside one of them.
function Doors.holds(room: Visit, x: number, y: number, z: number): boolean
	local a, b, d = room.corners[1], room.corners[2], room.corners[4]
	local ux, uz, vx, vz = b.x - a.x, b.z - a.z, d.x - a.x, d.z - a.z
	local u, v = ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz), ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)
	return y > a.y - 0.2 and y < a.y + room.high and u > 0 and u < 1 and v > 0 and v < 1
end

return Doors
