-- Logic tests for src/shared/Simulation.luau, run outside Roblox with Lune:
--
--     lune run tests/simulation.test.luau
--
-- Roblox's engine is replaced by small fakes: a clock, a RunService that
-- captures the bound function, and tables standing in for the ball and the
-- characters. There is no physics here beyond "position += velocity * dt",
-- so these tests cover the rules (kicks, goals, match flow), not the feel.

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local roblox = require("@lune/roblox") :: any

local Vector3 = roblox.Vector3
local CFrame = roblox.CFrame

local STEP = 1 / 60

local function loadModule(path: string, environment: { [string]: any }): any
	local chunk = luau.load(fs.readFile(path), { debugName = path, environment = environment })
	return chunk()
end

local Config = loadModule("src/shared/Config.luau", {})

-- A fresh simulation with its own clock and fake engine.
local function newWorld(isServer: boolean)
	local world = { now = 100 }
	local bound: ((number) -> ())?

	local runService = {
		IsServer = function()
			return isServer
		end,
		BindToSimulation = function(_, callback)
			bound = callback
			return {}
		end,
	}

	local Simulation = loadModule("src/shared/Simulation.luau", {
		game = {
			GetService = function()
				return runService
			end,
		},
		script = { Parent = { Config = Config } },
		require = function(module)
			return module
		end,
		time = function()
			return world.now
		end,
		Vector3 = Vector3,
		CFrame = CFrame,
	})

	local function withAttributes(object)
		local attributes = {}
		object.GetAttribute = function(_, name)
			return attributes[name]
		end
		object.SetAttribute = function(_, name, value)
			attributes[name] = value
		end
		return object
	end

	local ball = withAttributes({
		Position = Simulation.ballSpawnPosition(),
		CFrame = CFrame.new(Simulation.ballSpawnPosition()),
		AssemblyLinearVelocity = Vector3.zero,
		AssemblyAngularVelocity = Vector3.zero,
	})
	ball:SetAttribute("Phase", Simulation.Phase.Waiting)

	function world.addPlayer(userId: number, side: number, slot: number)
		local action = { held = false }
		function action:GetState()
			return self.held
		end
		local root = withAttributes({
			Position = Vector3.zero,
			CFrame = CFrame.new(),
			AssemblyLinearVelocity = Vector3.zero,
			AssemblyAngularVelocity = Vector3.zero,
		})
		Simulation.setPlayer(userId, { userId = userId, side = side, slot = slot, root = root, kick = action })
		return root, action
	end

	-- Stands a player `distance` studs behind the ball on the X axis, facing +X.
	function world.standBehindBall(root, distance: number)
		local position = ball.Position - Vector3.new(distance, 0, 0)
		root.Position = position
		root.CFrame = CFrame.lookAt(position, position + Vector3.new(1, 0, 0))
	end

	function world.step(count: number?)
		for _ = 1, count or 1 do
			-- A write to CFrame moves the part, as it does in the engine.
			local before = ball.CFrame
			assert(bound, "Simulation.start was not called")(STEP)
			if ball.CFrame ~= before then
				ball.Position = ball.CFrame.Position
			end
			ball.Position += ball.AssemblyLinearVelocity * STEP
			ball.CFrame = CFrame.new(ball.Position)
			world.now += STEP
		end
	end

	function world.placeBall(position)
		ball.Position = position
		ball.CFrame = CFrame.new(position)
		ball.AssemblyLinearVelocity = Vector3.zero
	end

	world.ball = ball
	world.Simulation = Simulation
	Simulation.start(ball)
	return world
end

local passed = 0
local failed = 0

local function test(name: string, body: () -> ())
	local ok, problem = pcall(body)
	if ok then
		passed += 1
		print("  ok    " .. name)
	else
		failed += 1
		print("  FAIL  " .. name .. "\n        " .. tostring(problem))
	end
end

local function expect(condition: boolean, message: string)
	if not condition then
		error(message, 2)
	end
end

local function near(a: number, b: number, tolerance: number): boolean
	return math.abs(a - b) <= tolerance
end

local function stepsFor(seconds: number): number
	return math.ceil(seconds / STEP) + 1
end

print("Simulation logic tests")

test("a match starts when enough players are present", function()
	local world = newWorld(true)
	world.step()
	expect(world.ball:GetAttribute("Phase") == world.Simulation.Phase.Waiting, "should wait with no players")

	local root = world.addPlayer(1, -1, 1)
	world.step()
	expect(world.ball:GetAttribute("Phase") == world.Simulation.Phase.Playing, "should be playing")
	expect(
		world.ball:GetAttribute("ScoreBlue") == 0 and world.ball:GetAttribute("ScoreOrange") == 0,
		"score should be 0-0"
	)
	expect(root.CFrame.Position.X < 0, "Blue should kick off in the -X half")
	expect(root.CFrame.LookVector.X > 0.9, "Blue should face the centre")
end)

test("a tap books a kick that lands after the wind-up at pass speed", function()
	local world = newWorld(true)
	local root, action = world.addPlayer(1, -1, 1)
	world.step()
	world.standBehindBall(root, 3)

	action.held = true
	world.step()
	action.held = false
	world.step()
	expect(world.ball:GetAttribute("PendingKickAt") > 0, "a kick should be booked")
	expect(world.ball.AssemblyLinearVelocity.Magnitude == 0, "the ball should not move during the wind-up")

	world.step(stepsFor(Config.Kick.WindUp))
	local velocity = world.ball.AssemblyLinearVelocity
	expect(near(velocity.Magnitude, Config.Kick.PassSpeed, 2), `speed was {velocity.Magnitude}`)
	expect(velocity.X > 0 and math.abs(velocity.Z) < 0.01, "the ball should travel the way the player faces")
	expect(world.ball:GetAttribute("KickCount") == 1, "KickCount should be 1")
	expect(world.ball:GetAttribute("LastKicker") == 1, "LastKicker should be the player")
	expect(world.ball:GetAttribute("PendingKickAt") == 0, "the booking should be cleared")
end)

test("holding the button for the full charge time gives shot speed", function()
	local world = newWorld(true)
	local root, action = world.addPlayer(1, -1, 1)
	world.step()
	world.standBehindBall(root, 3)

	action.held = true
	world.step(stepsFor(Config.Kick.ChargeTime))
	action.held = false
	world.step(1 + stepsFor(Config.Kick.WindUp))
	local velocity = world.ball.AssemblyLinearVelocity
	expect(near(velocity.Magnitude, Config.Kick.ShotSpeed, 4), `speed was {velocity.Magnitude}`)
	expect(velocity.Y > 0, "a shot should lift")
end)

test("no kick when the ball is out of reach or behind the player", function()
	local world = newWorld(true)
	local root, action = world.addPlayer(1, -1, 1)
	world.step()

	world.standBehindBall(root, Config.Kick.Reach + 1)
	action.held = true
	world.step()
	action.held = false
	world.step()
	expect(world.ball:GetAttribute("PendingKickAt") == 0, "out of reach should not book a kick")

	world.step(stepsFor(Config.Kick.Cooldown))
	-- Stand in front of the ball, facing away from it.
	local position = world.ball.Position + Vector3.new(3, 0, 0)
	root.Position = position
	root.CFrame = CFrame.lookAt(position, position + Vector3.new(1, 0, 0))
	action.held = true
	world.step()
	action.held = false
	world.step()
	expect(world.ball:GetAttribute("PendingKickAt") == 0, "a ball behind the player should not be kicked")
end)

test("the cooldown blocks a second kick", function()
	local world = newWorld(true)
	local root, action = world.addPlayer(1, -1, 1)
	world.step()
	world.standBehindBall(root, 3)

	action.held = true
	world.step()
	action.held = false
	world.step(1 + stepsFor(Config.Kick.WindUp))
	expect(world.ball:GetAttribute("KickCount") == 1, "first kick should land")

	world.placeBall(world.Simulation.ballSpawnPosition())
	world.standBehindBall(root, 3)
	action.held = true
	world.step()
	action.held = false
	world.step()
	expect(world.ball:GetAttribute("PendingKickAt") == 0, "second kick inside the cooldown should be ignored")
end)

test("only one of two players releasing together gets the ball", function()
	local world = newWorld(true)
	local rootA, actionA = world.addPlayer(1, -1, 1)
	local rootB, actionB = world.addPlayer(2, 1, 1)
	world.step()
	world.standBehindBall(rootA, 3)
	world.standBehindBall(rootB, 2)

	actionA.held, actionB.held = true, true
	world.step()
	actionA.held, actionB.held = false, false
	world.step(1 + stepsFor(Config.Kick.WindUp))
	expect(world.ball:GetAttribute("KickCount") == 1, "exactly one kick should land")
end)

test("a ball past the +X goal line scores for Blue and play restarts", function()
	local world = newWorld(true)
	world.addPlayer(1, -1, 1)
	world.step()

	world.placeBall(Vector3.new(Config.Arena.Length / 2 + Config.Ball.Diameter / 2 + 0.5, 1, 0))
	world.step()
	expect(world.ball:GetAttribute("ScoreBlue") == 1, "Blue should have 1")
	expect(world.ball:GetAttribute("ScoreOrange") == 0, "Orange should have 0")
	expect(world.ball:GetAttribute("Phase") == world.Simulation.Phase.GoalPause, "should pause after a goal")

	world.step()
	expect(world.ball:GetAttribute("ScoreBlue") == 1, "a goal should be counted once")

	world.step(stepsFor(Config.Match.GoalPause))
	expect(world.ball:GetAttribute("Phase") == world.Simulation.Phase.Playing, "play should restart")
	expect(world.ball.Position.Magnitude < 3, "the ball should be back at the centre")
end)

test("a ball beside or above the goal mouth is not a goal", function()
	local world = newWorld(true)
	world.addPlayer(1, -1, 1)
	world.step()

	local x = Config.Arena.Length / 2 + Config.Ball.Diameter / 2 + 0.5
	world.placeBall(Vector3.new(x, 1, Config.Arena.GoalWidth / 2 + 1))
	world.step()
	world.placeBall(Vector3.new(-x, Config.Arena.GoalHeight + 1, 0))
	world.step()
	expect(
		world.ball:GetAttribute("ScoreBlue") == 0 and world.ball:GetAttribute("ScoreOrange") == 0,
		"no goal expected"
	)
end)

test("the match ends at the goal limit and then starts again", function()
	local world = newWorld(true)
	world.addPlayer(1, -1, 1)
	world.step()

	local inOrangeGoal = Vector3.new(-(Config.Arena.Length / 2 + Config.Ball.Diameter / 2 + 0.5), 1, 0)
	for goal = 1, Config.Match.GoalsToWin do
		world.placeBall(inOrangeGoal)
		world.step()
		if goal < Config.Match.GoalsToWin then
			world.step(stepsFor(Config.Match.GoalPause))
		end
	end
	expect(world.ball:GetAttribute("ScoreOrange") == Config.Match.GoalsToWin, "Orange should reach the limit")
	expect(world.ball:GetAttribute("Phase") == world.Simulation.Phase.Ended, "the match should end")

	world.step(stepsFor(Config.Match.EndPause) + 2)
	expect(world.ball:GetAttribute("Phase") == world.Simulation.Phase.Playing, "a new match should start")
	expect(world.ball:GetAttribute("ScoreOrange") == 0, "the score should reset")
end)

test("the match ends when the clock runs out", function()
	local world = newWorld(true)
	world.addPlayer(1, -1, 1)
	world.step()
	world.now += Config.Match.Duration
	world.step()
	expect(world.ball:GetAttribute("Phase") == world.Simulation.Phase.Ended, "the match should end on time")
end)

test("a ball outside the arena is counted and put back", function()
	local world = newWorld(true)
	world.addPlayer(1, -1, 1)
	world.step()
	world.placeBall(Vector3.new(0, -20, 0))
	world.step()
	expect(world.ball:GetAttribute("Escapes") == 1, "the escape should be counted")
	expect(world.ball.Position.Magnitude < 3, "the ball should be back at the centre")
end)

test("ball speed is capped and damped", function()
	local world = newWorld(true)
	world.addPlayer(1, -1, 1)
	world.step()
	world.ball.AssemblyLinearVelocity = Vector3.new(0, 0, 500)
	world.step()
	expect(world.ball.AssemblyLinearVelocity.Magnitude <= Config.Ball.MaxSpeed + 0.001, "speed should be capped")

	world.placeBall(world.Simulation.ballSpawnPosition())
	world.ball.AssemblyLinearVelocity = Vector3.new(0, 0, 20)
	world.step(30)
	local speed = world.ball.AssemblyLinearVelocity.Magnitude
	expect(speed < 20 and speed > 15, `speed after half a second was {speed}`)
end)

test("a device books its own kick but never decides the match", function()
	local world = newWorld(false)
	local root, action = world.addPlayer(1, 0, 1)
	world.step()
	expect(world.ball:GetAttribute("Phase") == world.Simulation.Phase.Waiting, "a device must not start a match")

	-- The server's phase arrives by replication.
	world.ball:SetAttribute("Phase", world.Simulation.Phase.Playing)
	world.standBehindBall(root, 3)
	action.held = true
	world.step()
	action.held = false
	world.step(1 + stepsFor(Config.Kick.WindUp))
	expect(world.ball:GetAttribute("KickCount") == 1, "the device should predict its own kick")

	world.placeBall(Vector3.new(Config.Arena.Length / 2 + 3, 1, 0))
	world.step()
	expect(world.ball:GetAttribute("ScoreBlue") == nil, "a device must not award a goal")
end)

print(`\n{passed} passed, {failed} failed`)
if failed > 0 then
	error("simulation tests failed", 0)
end
