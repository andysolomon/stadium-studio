--!strict
-- Keeps the camera on the player's side of the walls. What is drawn cannot be touched and what can be touched is not
-- seen, and Roblox's own camera looks past anything unseen: left to it, the camera backs through the wall behind the
-- player and shows the frame of the building. So once it has been placed each frame, it is brought in to the first wall,
-- floor or ceiling between the player and it.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Scale = require(root.shared.Scale)

local Sight = {}

local K = Scale.metre
--- How far the camera stands off what stops it, in studs, so that its near edge does not cut through.
local clear = 0.9
--- A rail, a counter or a balustrade does not hide the player. What stands lower than this, in metres, is looked over.
local low = 1.35
--- How many such things may stand between the player and the camera.
local most = 12
--- Nearer than this, in studs, the player's own body would fill the view.
local close = 2.4

--- How tall a block stands, in studs, whichever way it is turned.
local function height(part: BasePart): number
	local size, frame = part.Size, part.CFrame
	return math.abs(frame.RightVector.Y) * size.X + math.abs(frame.UpVector.Y) * size.Y + math.abs(frame.LookVector.Y) * size.Z
end

--- Whether a block is something to stay in front of: a wall, or a piece of floor or ceiling, and not a rail.
function Sight.blocks(part: BasePart): boolean
	if height(part) >= low * K then
		return true
	end
	-- Of what is not tall, a floor or a ceiling is broad both ways. A plate is thin along one side.
	local size = part.Size
	local least = math.min(size.X, size.Y, size.Z)
	local broad = size.X + size.Y + size.Z - least - math.max(size.X, size.Y, size.Z)
	local up = if least == size.X then part.CFrame.RightVector elseif least == size.Y then part.CFrame.UpVector else part.CFrame.LookVector
	return math.abs(up.Y) > 0.5 and broad >= 0.3 * K
end

--- How far the view is open from a place toward another, in studs.
function Sight.open(from: Vector3, to: Vector3, solid: Instance): number
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { solid }
	local way = to - from
	local whole = way.Magnitude
	if whole < 1e-3 then
		return whole
	end
	local unit = way.Unit
	local gone = 0
	for _ = 1, most do
		local hit = workspace:Raycast(from + unit * gone, unit * (whole + clear - gone), params)
		if not hit then
			return whole
		end
		gone += hit.Distance
		if Sight.blocks(hit.Instance :: BasePart) then
			return math.min(whole, math.max(gone - clear, 0.1))
		end
		-- On past the rail. A ray that starts inside a block does not meet it again.
		gone += 0.05
		if gone >= whole then
			return whole
		end
	end
	return whole
end

function Sight.start()
	local player = Players.LocalPlayer
	local hidden = false
	RunService:BindToRenderStep("StadiumSight", Enum.RenderPriority.Camera.Value + 1, function()
		local camera = workspace.CurrentCamera
		local world = workspace:FindFirstChild("Stadium")
		local solid = world and world:FindFirstChild("Solid")
		if not camera or not solid or camera.CameraType == Enum.CameraType.Scriptable then
			return
		end
		local focus, at = camera.Focus.Position, camera.CFrame.Position
		local whole = (at - focus).Magnitude
		-- Seen through the player's own eyes there is nothing between.
		if whole < 1 then
			hidden = false
			return
		end
		local open = Sight.open(focus, at, solid)
		if open < whole then
			camera.CFrame = camera.CFrame.Rotation + focus + (at - focus).Unit * open
		end
		-- Roblox fades the body by where it had put the camera, so the body is faded again for where it is now.
		local character = player.Character
		if character and (open < close or hidden) then
			hidden = open < close
			for _, part in character:GetDescendants() do
				if part:IsA("BasePart") or part:IsA("Decal") then
					(part :: any).LocalTransparencyModifier = if hidden then 1 else 0
				end
			end
		end
	end)
end

return Sight
