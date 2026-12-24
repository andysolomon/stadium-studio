--!strict
-- Device entry point: starts the same simulation the server runs, forces the
-- ball to be predicted, registers the local player's character and input,
-- and starts the ball view and the HUD.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Simulation = require(Shared.Simulation)
local BallView = require(script.Parent.BallView)
local Hud = require(script.Parent.Hud)

local player = Players.LocalPlayer

local ballModel = workspace:WaitForChild("BallModel")
local ball = ballModel:WaitForChild("Ball") :: BasePart

-- By default only objects near the character are predicted. The ball has to
-- be predicted wherever it is, or kicks would wait for the server.
RunService:SetPredictionMode(ball, Enum.PredictionMode.On)

local inputs = player:WaitForChild("Inputs")
local context = inputs:WaitForChild("Play")
local kick = context:WaitForChild("Kick") :: InputAction
local touchBinding = kick:WaitForChild("Touch") :: InputBinding

-- Only the local player is registered here. Other players' inputs are not
-- sent to this device, so their kicks arrive as server corrections.
local function onCharacterAdded(character: Model)
	local root = character:WaitForChild("HumanoidRootPart") :: BasePart
	if character.Parent == nil then
		return
	end
	Simulation.setPlayer(player.UserId, {
		userId = player.UserId,
		-- Side and slot are only used by the server's kick-off code.
		side = 0,
		slot = 1,
		root = root,
		kick = kick,
	})
end

player.CharacterAdded:Connect(onCharacterAdded)
player.CharacterRemoving:Connect(function()
	Simulation.setPlayer(player.UserId, nil)
end)
if player.Character then
	task.spawn(onCharacterAdded, player.Character)
end

Simulation.start(ball)
BallView.start(ball)
Hud.start(ball, touchBinding)

-- A small camera push when this player's own kick lands.
local lastKickCount = ball:GetAttribute(Simulation.BallAttribute.KickCount)
local punch = 0
local baseFieldOfView: number? = nil

RunService.RenderStepped:Connect(function(deltaTime: number)
	local camera = workspace.CurrentCamera
	if not camera then
		return
	end

	local kickCount = ball:GetAttribute(Simulation.BallAttribute.KickCount)
	if kickCount ~= lastKickCount then
		lastKickCount = kickCount
		if ball:GetAttribute(Simulation.BallAttribute.LastKicker) == player.UserId then
			if punch < 0.01 then
				baseFieldOfView = camera.FieldOfView
			end
			punch = Config.View.KickFovPunch
		end
	end

	if baseFieldOfView then
		punch *= math.exp(-deltaTime / 0.08)
		if punch < 0.01 then
			camera.FieldOfView = baseFieldOfView
			baseFieldOfView = nil
			punch = 0
		else
			camera.FieldOfView = baseFieldOfView + punch
		end
	end
end)
