--!strict
-- Every tunable number in the prototype. Lengths are in studs (1 stud = 28 cm),
-- speeds in studs per second, times in seconds.

local Config = {
	-- Applied to Workspace.Gravity when the server starts. 35 is real-world
	-- gravity at Roblox scale; the engine default is 196.2.
	Gravity = 35,

	Character = {
		WalkSpeed = 16,
		JumpHeight = 2.5,
	},

	-- The pitch runs along X. Blue defends the -X goal, Orange the +X goal.
	-- The floor's top surface is at Y = 0.
	Arena = {
		Length = 110,
		Width = 64,
		Height = 24,
		-- Thick walls stop fast balls passing through between physics steps.
		WallThickness = 4,
		GoalWidth = 11,
		GoalHeight = 7,
		-- Must be greater than WallThickness.
		GoalDepth = 8,
		SurfaceFriction = 0.6,
		SurfaceElasticity = 0.6,
	},

	Ball = {
		Diameter = 2,
		-- 0.01 makes a 2-stud ball weigh about 0.9 kg. A real football would
		-- be about 0.005 at this size.
		Density = 0.01,
		Friction = 0.5,
		Elasticity = 0.7,
		-- Roblox has no air drag or rolling resistance, so the simulation
		-- removes this fraction of speed per second.
		LinearDamping = 0.25,
		AngularDamping = 0.6,
		-- Below both of these the ball is left alone so it can come to rest.
		RestSpeed = 0.3,
		RestSpin = 0.4,
		-- Hard cap on ball speed, whatever caused it.
		MaxSpeed = 150,
	},

	Kick = {
		-- Greatest distance from the character's centre to the ball's centre.
		Reach = 5,
		-- The ball must not be behind the player: dot product of the player's
		-- facing and the direction to the ball must be at least this.
		MinFacingDot = -0.25,
		-- A tap kicks at PassSpeed; holding for ChargeTime reaches ShotSpeed.
		PassSpeed = 45,
		ShotSpeed = 120,
		ChargeTime = 0.6,
		-- Upward part of the kick direction, before normalising.
		PassLift = 0.08,
		ShotLift = 0.35,
		-- Delay between releasing the button and the ball leaving. Other
		-- players' devices learn of the kick during this time.
		WindUp = 0.1,
		Cooldown = 0.35,
	},

	Match = {
		GoalsToWin = 5,
		Duration = 180,
		GoalPause = 2.5,
		EndPause = 6,
		-- 1 lets you test alone. Use 2 or more for real matches.
		MinPlayers = 1,
		TeamSize = 3,
	},

	-- How the visible ball follows the simulated one.
	View = {
		-- A jump larger than this (plus normal travel) is treated as a
		-- correction and smoothed out.
		SnapDistance = 1.5,
		SmoothTime = 0.07,
		-- A jump larger than this is a reset, shown at once.
		TeleportDistance = 25,
		-- Field-of-view change, in degrees, on the kicking player's camera.
		KickFovPunch = 3,
	},

	Debug = {
		-- On-screen frame rate, ping, ball speed and escape count.
		ShowStats = true,
		-- Show the simulated ball in red beside the visible one.
		ShowSimulatedBall = false,
		-- Replaces the match with automatic maximum-speed shots at the walls
		-- and counts how many leave the arena.
		WallTest = false,
		WallTestShots = 400,
		WallTestInterval = 0.75,
	},
}

return Config
