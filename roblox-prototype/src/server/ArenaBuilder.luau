--!strict
-- Builds the grey arena, the two team spawn pads and the ball from Config.
-- Everything is created when the server starts, so the place file itself can
-- stay empty.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Simulation = require(Shared.Simulation)

local ArenaBuilder = {}

local WALL_COLOR = Color3.fromRGB(150, 150, 150)
local FLOOR_COLOR = Color3.fromRGB(110, 110, 110)
local LINE_COLOR = Color3.fromRGB(225, 225, 225)

export type TeamColors = {
	blue: BrickColor,
	orange: BrickColor,
}

local function block(parent: Instance, name: string, size: Vector3, position: Vector3, color: Color3): Part
	local part = Instance.new("Part")
	part.Name = name
	part.Size = size
	part.Position = position
	part.Anchored = true
	part.Color = color
	part.Material = Enum.Material.SmoothPlastic
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	part.CustomPhysicalProperties =
		PhysicalProperties.new(1, Config.Arena.SurfaceFriction, Config.Arena.SurfaceElasticity, 1, 1)
	part.Parent = parent
	return part
end

-- A painted line: visible, but nothing collides with it.
local function marking(parent: Instance, name: string, size: Vector3, position: Vector3)
	local part = block(parent, name, size, position, LINE_COLOR)
	part.CanCollide = false
	part.CanTouch = false
	part.CanQuery = false
	part.CastShadow = false
end

local function spawnPad(parent: Instance, name: string, side: number, teamColor: BrickColor)
	local pad = Instance.new("SpawnLocation")
	pad.Name = name
	pad.Size = Vector3.new(12, 1, 30)
	pad.Position = Vector3.new(side * Config.Arena.Length * 0.25, 0.5, 0)
	pad.Anchored = true
	pad.CanCollide = false
	pad.CanTouch = false
	pad.CanQuery = false
	pad.Transparency = 1
	pad.Neutral = false
	pad.TeamColor = teamColor
	pad.AllowTeamChangeOnTouch = false
	pad.Parent = parent
end

-- One end of the arena: the end wall with its goal opening, and the goal
-- box behind it. `side` is -1 for the -X end and 1 for the +X end.
local function buildEnd(parent: Instance, side: number, goalColor: Color3)
	local arena = Config.Arena
	local thickness = arena.WallThickness
	local halfLength = arena.Length / 2
	local label = if side == -1 then "Blue" else "Orange"

	-- End wall: one piece either side of the goal and one above it.
	local wallX = side * (halfLength + thickness / 2)
	local segmentWidth = (arena.Width - arena.GoalWidth) / 2
	for _, zSide in { -1, 1 } do
		block(
			parent,
			`{label}EndWall`,
			Vector3.new(thickness, arena.Height, segmentWidth),
			Vector3.new(wallX, arena.Height / 2, zSide * (arena.GoalWidth / 2 + segmentWidth / 2)),
			WALL_COLOR
		)
	end
	block(
		parent,
		`{label}GoalLintel`,
		Vector3.new(thickness, arena.Height - arena.GoalHeight, arena.GoalWidth),
		Vector3.new(wallX, arena.GoalHeight + (arena.Height - arena.GoalHeight) / 2, 0),
		WALL_COLOR
	)

	-- Goal box. The end wall already forms its first `thickness` studs.
	local boxLength = arena.GoalDepth - thickness
	local boxX = side * (halfLength + thickness + boxLength / 2)
	local boxHeight = arena.GoalHeight + thickness
	for _, zSide in { -1, 1 } do
		block(
			parent,
			`{label}GoalSide`,
			Vector3.new(boxLength, boxHeight, thickness),
			Vector3.new(boxX, boxHeight / 2, zSide * (arena.GoalWidth / 2 + thickness / 2)),
			goalColor
		)
	end
	block(
		parent,
		`{label}GoalRoof`,
		Vector3.new(boxLength, thickness, arena.GoalWidth),
		Vector3.new(boxX, arena.GoalHeight + thickness / 2, 0),
		goalColor
	)
	block(
		parent,
		`{label}GoalBack`,
		Vector3.new(thickness, boxHeight, arena.GoalWidth + 2 * thickness),
		Vector3.new(side * (halfLength + arena.GoalDepth + thickness / 2), boxHeight / 2, 0),
		goalColor
	)

	-- Goal line.
	marking(
		parent,
		`{label}GoalLine`,
		Vector3.new(0.5, 0.1, arena.GoalWidth),
		Vector3.new(side * (halfLength - 0.25), 0.05, 0)
	)
end

-- Builds the arena and returns the simulated ball.
function ArenaBuilder.build(teamColors: TeamColors): BasePart
	local arena = Config.Arena
	assert(arena.GoalDepth > arena.WallThickness, "Config.Arena.GoalDepth must be greater than WallThickness")

	local thickness = arena.WallThickness
	local outerLength = arena.Length + 2 * (arena.GoalDepth + thickness)
	local outerWidth = arena.Width + 2 * thickness

	local model = Instance.new("Model")
	model.Name = "Arena"
	-- Persistent models are sent to every device and never streamed out.
	model.ModelStreamingMode = Enum.ModelStreamingMode.Persistent

	block(
		model,
		"Floor",
		Vector3.new(outerLength, thickness, outerWidth),
		Vector3.new(0, -thickness / 2, 0),
		FLOOR_COLOR
	)
	block(
		model,
		"Ceiling",
		Vector3.new(outerLength, thickness, outerWidth),
		Vector3.new(0, arena.Height + thickness / 2, 0),
		WALL_COLOR
	)
	for _, zSide in { -1, 1 } do
		block(
			model,
			"SideWall",
			Vector3.new(outerLength, arena.Height, thickness),
			Vector3.new(0, arena.Height / 2, zSide * (arena.Width / 2 + thickness / 2)),
			WALL_COLOR
		)
	end

	buildEnd(model, -1, teamColors.blue.Color)
	buildEnd(model, 1, teamColors.orange.Color)

	marking(model, "HalfwayLine", Vector3.new(0.5, 0.1, arena.Width), Vector3.new(0, 0.05, 0))

	spawnPad(model, "BlueSpawn", -1, teamColors.blue)
	spawnPad(model, "OrangeSpawn", 1, teamColors.orange)

	model.Parent = workspace

	-- The ball is a plain sphere part: cheaper and steadier than a mesh.
	local ballModel = Instance.new("Model")
	ballModel.Name = "BallModel"
	ballModel.ModelStreamingMode = Enum.ModelStreamingMode.Persistent

	local ball = Instance.new("Part")
	ball.Name = "Ball"
	ball.Shape = Enum.PartType.Ball
	ball.Size = Vector3.one * Config.Ball.Diameter
	ball.Position = Simulation.ballSpawnPosition()
	ball.Color = Color3.fromRGB(255, 80, 80)
	ball.Material = Enum.Material.SmoothPlastic
	ball.TopSurface = Enum.SurfaceType.Smooth
	ball.BottomSurface = Enum.SurfaceType.Smooth
	ball.CastShadow = false
	ball.CustomPhysicalProperties =
		PhysicalProperties.new(Config.Ball.Density, Config.Ball.Friction, Config.Ball.Elasticity, 1, 1)
	ball:SetAttribute(Simulation.BallAttribute.Phase, Simulation.Phase.Waiting)
	ball:SetAttribute(Simulation.BallAttribute.PendingKickAt, 0)
	ball.Parent = ballModel

	ballModel.PrimaryPart = ball
	ballModel.Parent = workspace

	return ball
end

return ArenaBuilder
