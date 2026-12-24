--!strict
-- Draws the ball the player sees. The simulated ball is hidden, because the
-- server sometimes corrects its predicted position and it would visibly snap.
-- The visible ball follows it exactly in normal play and glides back after a
-- correction.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)

local BallView = {}

local function createVisual(diameter: number): (Part, Part)
	local sphere = Instance.new("Part")
	sphere.Name = "BallVisual"
	sphere.Shape = Enum.PartType.Ball
	sphere.Size = Vector3.one * diameter
	sphere.Color = Color3.fromRGB(245, 245, 245)
	sphere.Material = Enum.Material.SmoothPlastic
	sphere.TopSurface = Enum.SurfaceType.Smooth
	sphere.BottomSurface = Enum.SurfaceType.Smooth

	-- A dark band so that spin can be seen. A cylinder's axis is its X axis.
	local band = Instance.new("Part")
	band.Name = "BallVisualBand"
	band.Shape = Enum.PartType.Cylinder
	band.Size = Vector3.new(diameter * 0.18, diameter * 1.02, diameter * 1.02)
	band.Color = Color3.fromRGB(40, 40, 40)
	band.Material = Enum.Material.SmoothPlastic

	for _, part in { sphere, band } do
		part.Anchored = true
		part.CanCollide = false
		part.CanTouch = false
		part.CanQuery = false
		part.Massless = true
		part.Parent = workspace
	end
	return sphere, band
end

function BallView.start(ball: BasePart)
	local sphere, band = createVisual(Config.Ball.Diameter)

	if Config.Debug.ShowSimulatedBall then
		ball.LocalTransparencyModifier = 0.5
	else
		ball.LocalTransparencyModifier = 1
	end

	-- The gap between where the ball is drawn and where it is simulated.
	-- Zero in normal play; set when a correction arrives, then decays.
	local offset = Vector3.zero
	local lastPosition = ball.Position
	local lastVelocity = ball.AssemblyLinearVelocity

	RunService.RenderStepped:Connect(function(deltaTime: number)
		local position = ball.Position
		local velocity = ball.AssemblyLinearVelocity

		-- Where plain motion would have put the ball this frame. A bounce
		-- can differ from that by up to twice the distance travelled, so
		-- that much is allowed before a jump counts as a correction.
		local expected = lastPosition + lastVelocity * deltaTime
		local jump = position - expected
		local allowed = Config.View.SnapDistance + 2 * lastVelocity.Magnitude * deltaTime

		if jump.Magnitude > Config.View.TeleportDistance then
			offset = Vector3.zero
		elseif jump.Magnitude > allowed then
			-- Keep drawing the ball where it was, and close the gap below.
			offset -= jump
		end

		if offset.Magnitude > 0.01 then
			offset *= math.exp(-deltaTime / Config.View.SmoothTime)
		else
			offset = Vector3.zero
		end

		local drawn = ball.CFrame.Rotation + (position + offset)
		sphere.CFrame = drawn
		band.CFrame = drawn

		lastPosition = position
		lastVelocity = velocity
	end)
end

return BallView
