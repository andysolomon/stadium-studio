--!strict
-- The synchronised game simulation. The same code runs on the server and on
-- every player's device, 60 times a second, and a device re-runs it when the
-- server corrects a prediction.
--
-- Rules this file follows so that replays give the same result:
--   * All game state is in attributes on the ball or on a character's
--     HumanoidRootPart. Nothing that matters is kept in Luau variables.
--   * Inside the bound function only members marked "Simulation Access" in
--     the Roblox API reference are used. Instances are looked up outside it
--     and handed in through setPlayer.
--   * time() is the only clock.
--   * Goals, the match clock and resets are decided on the server only.

local RunService = game:GetService("RunService")

local Config = require(script.Parent.Config)

export type PlayerEntry = {
	userId: number,
	-- -1 for Blue (defends the -X goal), 1 for Orange.
	side: number,
	-- Kick-off position within the team, counted from 1.
	slot: number,
	root: BasePart,
	kick: InputAction,
}

local Simulation = {}

Simulation.Phase = {
	Waiting = 0,
	Playing = 1,
	GoalPause = 2,
	Ended = 3,
}

-- Attribute names. Ball attributes hold the match; root attributes hold one
-- player's kick input.
Simulation.BallAttribute = {
	Phase = "Phase",
	PhaseEndsAt = "PhaseEndsAt",
	ClockEndsAt = "ClockEndsAt",
	ScoreBlue = "ScoreBlue",
	ScoreOrange = "ScoreOrange",
	LastScorerSide = "LastScorerSide",
	PendingKickAt = "PendingKickAt",
	PendingKickVelocity = "PendingKickVelocity",
	PendingKicker = "PendingKicker",
	KickCount = "KickCount",
	LastKicker = "LastKicker",
	Escapes = "Escapes",
	TestShot = "TestShot",
	TestNextAt = "TestNextAt",
}

Simulation.RootAttribute = {
	KickHeld = "KickHeld",
	KickChargeStart = "KickChargeStart",
	KickReadyAt = "KickReadyAt",
}

local Phase = Simulation.Phase
local BallAttribute = Simulation.BallAttribute
local RootAttribute = Simulation.RootAttribute

local IS_SERVER = RunService:IsServer()
local BALL_RADIUS = Config.Ball.Diameter / 2
local HALF_LENGTH = Config.Arena.Length / 2
local HALF_WIDTH = Config.Arena.Width / 2

-- Not simulation state: a lookup of instances, maintained outside the
-- simulation. The server holds every player; a device holds only its own.
local players: { [number]: PlayerEntry } = {}

local function numberAttribute(instance: Instance, name: string): number
	local value = instance:GetAttribute(name)
	if typeof(value) == "number" then
		return value
	end
	return 0
end

local function lerp(a: number, b: number, t: number): number
	return a + (b - a) * t
end

function Simulation.setPlayer(userId: number, entry: PlayerEntry?)
	players[userId] = entry
end

function Simulation.getPlayer(userId: number): PlayerEntry?
	return players[userId]
end

-- Where the ball rests at kick-off.
function Simulation.ballSpawnPosition(): Vector3
	return Vector3.new(0, BALL_RADIUS + 0.5, 0)
end

-- Where a player stands at kick-off, facing the centre.
function Simulation.kickoffCFrame(side: number, slot: number): CFrame
	local x = side * Config.Arena.Length * 0.25
	local z = (slot - (Config.Match.TeamSize + 1) / 2) * 10
	local position = Vector3.new(x, 3.5, z)
	return CFrame.lookAt(position, position - Vector3.new(side, 0, 0))
end

-- Kick input ---------------------------------------------------------------

-- Reads one player's kick button. Pressing starts a charge; releasing books
-- a kick on the ball, which lands WindUp seconds later.
local function stepPlayer(ball: BasePart, entry: PlayerEntry, now: number, phase: number)
	local root = entry.root
	local held = entry.kick:GetState() == true
	local wasHeld = root:GetAttribute(RootAttribute.KickHeld) == true
	if held == wasHeld then
		return
	end
	root:SetAttribute(RootAttribute.KickHeld, held)

	if held then
		root:SetAttribute(RootAttribute.KickChargeStart, now)
		return
	end

	-- The button was released this step.
	if phase ~= Phase.Playing then
		return
	end
	if now < numberAttribute(root, RootAttribute.KickReadyAt) then
		return
	end
	root:SetAttribute(RootAttribute.KickReadyAt, now + Config.Kick.Cooldown)

	-- One kick can be booked at a time, so the first player to release wins
	-- a contested ball.
	if numberAttribute(ball, BallAttribute.PendingKickAt) > 0 then
		return
	end

	local toBall = ball.Position - root.Position
	if toBall.Magnitude > Config.Kick.Reach then
		return
	end

	local look = root.CFrame.LookVector
	local facing = Vector3.new(look.X, 0, look.Z)
	if facing.Magnitude < 0.001 then
		return
	end
	facing = facing.Unit

	local flatToBall = Vector3.new(toBall.X, 0, toBall.Z)
	if flatToBall.Magnitude > 0.001 and flatToBall.Unit:Dot(facing) < Config.Kick.MinFacingDot then
		return
	end

	local chargeStart = numberAttribute(root, RootAttribute.KickChargeStart)
	local charge = math.clamp((now - chargeStart) / Config.Kick.ChargeTime, 0, 1)
	local speed = lerp(Config.Kick.PassSpeed, Config.Kick.ShotSpeed, charge)
	local lift = lerp(Config.Kick.PassLift, Config.Kick.ShotLift, charge)
	local velocity = (facing + Vector3.new(0, lift, 0)).Unit * speed

	-- The kick is stored on the ball, not on the player, so every device
	-- that predicts the ball can replay it on the same step.
	ball:SetAttribute(BallAttribute.PendingKickVelocity, velocity)
	ball:SetAttribute(BallAttribute.PendingKicker, entry.userId)
	ball:SetAttribute(BallAttribute.PendingKickAt, now + Config.Kick.WindUp)
end

-- Applies a booked kick once its wind-up has passed.
local function stepPendingKick(ball: BasePart, now: number, phase: number)
	local kickAt = numberAttribute(ball, BallAttribute.PendingKickAt)
	if kickAt <= 0 or now < kickAt then
		return
	end
	ball:SetAttribute(BallAttribute.PendingKickAt, 0)

	local velocity = ball:GetAttribute(BallAttribute.PendingKickVelocity)
	if phase ~= Phase.Playing or typeof(velocity) ~= "Vector3" then
		return
	end
	ball.AssemblyLinearVelocity = velocity
	ball.AssemblyAngularVelocity = Vector3.zero
	ball:SetAttribute(BallAttribute.KickCount, numberAttribute(ball, BallAttribute.KickCount) + 1)
	ball:SetAttribute(BallAttribute.LastKicker, numberAttribute(ball, BallAttribute.PendingKicker))
end

-- Ball motion --------------------------------------------------------------

-- Air drag, rolling resistance and the speed cap.
local function stepBallDamping(ball: BasePart, deltaTime: number)
	local velocity = ball.AssemblyLinearVelocity
	local speed = velocity.Magnitude
	if speed > Config.Ball.RestSpeed then
		local kept = math.max(0, 1 - Config.Ball.LinearDamping * deltaTime)
		local newSpeed = math.min(speed * kept, Config.Ball.MaxSpeed)
		ball.AssemblyLinearVelocity = velocity * (newSpeed / speed)
	end

	local spin = ball.AssemblyAngularVelocity
	if spin.Magnitude > Config.Ball.RestSpin then
		local kept = math.max(0, 1 - Config.Ball.AngularDamping * deltaTime)
		ball.AssemblyAngularVelocity = spin * kept
	end
end

local function placeBall(ball: BasePart, position: Vector3)
	ball.CFrame = CFrame.new(position)
	ball.AssemblyLinearVelocity = Vector3.zero
	ball.AssemblyAngularVelocity = Vector3.zero
	ball:SetAttribute(BallAttribute.PendingKickAt, 0)
end

-- 1 if the ball is in the +X goal, -1 if in the -X goal, 0 otherwise. The
-- whole ball must be past the goal line.
local function goalEnd(position: Vector3): number
	if math.abs(position.Z) > Config.Arena.GoalWidth / 2 then
		return 0
	end
	if position.Y > Config.Arena.GoalHeight then
		return 0
	end
	if position.X >= HALF_LENGTH + BALL_RADIUS then
		return 1
	end
	if position.X <= -(HALF_LENGTH + BALL_RADIUS) then
		return -1
	end
	return 0
end

local function hasEscaped(position: Vector3): boolean
	local margin = Config.Arena.WallThickness + 2
	return math.abs(position.X) > HALF_LENGTH + Config.Arena.GoalDepth + margin
		or math.abs(position.Z) > HALF_WIDTH + margin
		or position.Y < -2
		or position.Y > Config.Arena.Height + margin
end

-- Match rules (server only) ------------------------------------------------

local function playerCount(): number
	local count = 0
	for _ in players do
		count += 1
	end
	return count
end

local function setPhase(ball: BasePart, phase: number, endsAt: number)
	ball:SetAttribute(BallAttribute.Phase, phase)
	ball:SetAttribute(BallAttribute.PhaseEndsAt, endsAt)
end

local function kickOff(ball: BasePart)
	placeBall(ball, Simulation.ballSpawnPosition())
	for _, entry in players do
		entry.root.CFrame = Simulation.kickoffCFrame(entry.side, entry.slot)
		entry.root.AssemblyLinearVelocity = Vector3.zero
		entry.root.AssemblyAngularVelocity = Vector3.zero
	end
	setPhase(ball, Phase.Playing, 0)
end

local function startMatch(ball: BasePart, now: number)
	ball:SetAttribute(BallAttribute.ScoreBlue, 0)
	ball:SetAttribute(BallAttribute.ScoreOrange, 0)
	ball:SetAttribute(BallAttribute.LastScorerSide, 0)
	ball:SetAttribute(BallAttribute.ClockEndsAt, now + Config.Match.Duration)
	kickOff(ball)
end

local function stepMatch(ball: BasePart, now: number, phase: number)
	if phase == Phase.Waiting then
		if playerCount() >= Config.Match.MinPlayers then
			startMatch(ball, now)
		end
		return
	end

	if phase == Phase.Playing then
		if playerCount() == 0 then
			setPhase(ball, Phase.Waiting, 0)
			return
		end

		local position = ball.Position
		local scoredIn = goalEnd(position)
		if scoredIn ~= 0 then
			-- A ball in the +X goal is a goal for Blue, who attack that end.
			local scorerSide = -scoredIn
			local scoreName = if scorerSide == -1 then BallAttribute.ScoreBlue else BallAttribute.ScoreOrange
			local score = numberAttribute(ball, scoreName) + 1
			ball:SetAttribute(scoreName, score)
			ball:SetAttribute(BallAttribute.LastScorerSide, scorerSide)
			if score >= Config.Match.GoalsToWin then
				setPhase(ball, Phase.Ended, now + Config.Match.EndPause)
			else
				setPhase(ball, Phase.GoalPause, now + Config.Match.GoalPause)
			end
			return
		end

		if hasEscaped(position) then
			ball:SetAttribute(BallAttribute.Escapes, numberAttribute(ball, BallAttribute.Escapes) + 1)
			placeBall(ball, Simulation.ballSpawnPosition())
			return
		end

		if now >= numberAttribute(ball, BallAttribute.ClockEndsAt) then
			setPhase(ball, Phase.Ended, now + Config.Match.EndPause)
		end
		return
	end

	if now < numberAttribute(ball, BallAttribute.PhaseEndsAt) then
		return
	end
	if phase == Phase.GoalPause then
		kickOff(ball)
	else
		setPhase(ball, Phase.Waiting, 0)
	end
end

-- Wall test (server only) --------------------------------------------------

-- Fires the ball from the centre at maximum speed in a spread of directions
-- and counts the shots that leave the arena.
local function stepWallTest(ball: BasePart, now: number)
	if hasEscaped(ball.Position) then
		ball:SetAttribute(BallAttribute.Escapes, numberAttribute(ball, BallAttribute.Escapes) + 1)
		placeBall(ball, Simulation.ballSpawnPosition())
	end

	local shot = numberAttribute(ball, BallAttribute.TestShot)
	if shot >= Config.Debug.WallTestShots or now < numberAttribute(ball, BallAttribute.TestNextAt) then
		return
	end

	-- The golden angle spreads directions evenly around the arena; the lift
	-- cycles from flat to steep so walls, goals and ceiling are all hit.
	local angle = shot * 2.399963
	local lift = (shot % 7) / 10
	local direction = Vector3.new(math.cos(angle), lift, math.sin(angle)).Unit

	placeBall(ball, Vector3.new(0, 3, 0))
	ball.AssemblyLinearVelocity = direction * Config.Ball.MaxSpeed
	ball:SetAttribute(BallAttribute.TestShot, shot + 1)
	ball:SetAttribute(BallAttribute.TestNextAt, now + Config.Debug.WallTestInterval)

	if shot + 1 == Config.Debug.WallTestShots then
		print(
			`[WallTest] {Config.Debug.WallTestShots} shots fired, {numberAttribute(ball, BallAttribute.Escapes)} left the arena. `
				.. "Wait a few seconds for the last shot, then read Escapes on the ball."
		)
	end
end

-- Entry point --------------------------------------------------------------

-- Binds the simulation. Call once on the server and once on each device,
-- with the same ball.
function Simulation.start(ball: BasePart): RBXScriptConnection
	return RunService:BindToSimulation(function(deltaTime: number)
		local now = time()
		local phase = numberAttribute(ball, BallAttribute.Phase)

		for _, entry in players do
			stepPlayer(ball, entry, now, phase)
		end
		stepPendingKick(ball, now, phase)
		stepBallDamping(ball, deltaTime)

		if IS_SERVER then
			if Config.Debug.WallTest then
				stepWallTest(ball, now)
			else
				stepMatch(ball, now, phase)
			end
		end
	end)
end

return Simulation
