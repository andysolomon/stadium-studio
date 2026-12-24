--!strict
--!native
-- How a ball flies: the air slows it by the square of its speed, and spin pulls it sideways (the Magnus force), as
-- they do a real ball. Sizes, weights and coefficients are those of the real things. All in metres, kilograms and
-- seconds; the server turns the result into studs.
local Flight = {}

export type Ball = {
	name: string,
	--- Metres.
	radius: number,
	--- Kilograms.
	mass: number,
	--- How much the air drags on it: about 0.25 for a football at speed, 0.5 for a smooth sphere.
	drag: number,
	--- How strongly spin turns into sideways force.
	lift: number,
	--- How much of its speed it keeps when it bounces, and how much the ground grips it.
	bounce: number,
	grip: number,
	--- The fastest a player can send it, in metres a second.
	power: number,
	--- A puck slides, it does not fly.
	flat: boolean?,
}

Flight.air = 1.225

local balls: { [string]: Ball } = {
	Soccer = { name = "Football", radius = 0.11, mass = 0.43, drag = 0.25, lift = 1, bounce = 0.62, grip = 0.55, power = 32 },
	["American football"] = { name = "Football", radius = 0.085, mass = 0.41, drag = 0.19, lift = 0.5, bounce = 0.5, grip = 0.6, power = 30 },
	Basketball = { name = "Basketball", radius = 0.12, mass = 0.62, drag = 0.47, lift = 0.6, bounce = 0.78, grip = 0.8, power = 16 },
	["Ice hockey"] = { name = "Puck", radius = 0.06, mass = 0.165, drag = 0.4, lift = 0.1, bounce = 0.25, grip = 0.03, power = 40, flat = true },
	Tennis = { name = "Tennis ball", radius = 0.0335, mass = 0.058, drag = 0.55, lift = 1.2, bounce = 0.74, grip = 0.6, power = 50 },
	Boxing = { name = "Medicine ball", radius = 0.14, mass = 3, drag = 0.47, lift = 0.2, bounce = 0.3, grip = 0.9, power = 9 },
}

--- The ball a sport is played with.
function Flight.ball(sport: string): Ball
	if sport:sub(1, 10) == "Basketball" then
		return balls.Basketball
	end
	return balls[sport] or balls.Soccer
end

--- What the air does to a ball moving at `v` and spinning at `w` (radians a second): its acceleration, without gravity.
function Flight.air_(ball: Ball, vx: number, vy: number, vz: number, wx: number, wy: number, wz: number): (number, number, number)
	local speed = math.sqrt(vx * vx + vy * vy + vz * vz)
	if speed < 1e-3 then
		return 0, 0, 0
	end
	local area = math.pi * ball.radius * ball.radius
	local drag = 0.5 * Flight.air * ball.drag * area / ball.mass * speed
	-- Lift grows with spin until the ball turns about as fast as it travels, and then no further.
	local spin = math.sqrt(wx * wx + wy * wy + wz * wz)
	local turn = 0
	if spin > 1e-3 then
		local ratio = math.min(0.3, ball.lift * ball.radius * spin / speed)
		turn = 0.5 * Flight.air * ratio * area / ball.mass * speed / spin
	end
	return turn * (wy * vz - wz * vy) - drag * vx, turn * (wz * vx - wx * vz) - drag * vy, turn * (wx * vy - wy * vx) - drag * vz
end
Flight.acceleration = Flight.air_

export type Shot = { range: number, height: number, time: number, drift: number, speed: number }

--- Follows a ball from the ground until it comes down again: how far it went, how high, and how far spin carried it aside.
function Flight.shot(ball: Ball, speed: number, angle: number, spin: { number }?, still: boolean?): Shot
	local w = spin or { 0, 0, 0 }
	local x, y, z = 0, 0, 0
	local vx, vy, vz = 0, speed * math.sin(angle), speed * math.cos(angle)
	local t, top, dt = 0, 0, 1 / 240
	repeat
		local ax, ay, az = 0, 0, 0
		if not still then
			ax, ay, az = Flight.air_(ball, vx, vy, vz, w[1], w[2], w[3])
		end
		vx, vy, vz = vx + ax * dt, vy + (ay - 9.81) * dt, vz + az * dt
		x, y, z = x + vx * dt, y + vy * dt, z + vz * dt
		top = math.max(top, y)
		t += dt
	until y <= 0 or t > 30
	return { range = z, height = top, time = t, drift = x, speed = math.sqrt(vx * vx + vy * vy + vz * vz) }
end

--- Where a player's aim sends the ball: how fast, and with what spin. `power` and `curl` run from 0 to 1 and -1 to 1.
function Flight.kick(ball: Ball, power: number, curl: number): (number, number)
	local p = math.clamp(power, 0.05, 1)
	return ball.power * (0.25 + 0.75 * p), math.clamp(curl, -1, 1) * 70 * p
end

return Flight
