--!strict
-- The engine works in metres. Roblox works in studs, and a stud is 28 cm, so a character is the height of a person.
local Scale = {}

Scale.metre = 1 / 0.28
--- What falls at 9.81 m/s² falls at this many studs.
Scale.gravity = 9.81 * Scale.metre

return Scale
