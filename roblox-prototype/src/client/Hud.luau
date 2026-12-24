--!strict
-- The on-screen display: score, clock, messages, kick charge, the touch kick
-- button and test statistics. It only reads simulation state; it never
-- changes it.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Simulation = require(Shared.Simulation)

local Phase = Simulation.Phase
local BallAttribute = Simulation.BallAttribute
local RootAttribute = Simulation.RootAttribute

local Hud = {}

local STATS_WINDOW = 10

local function numberAttribute(instance: Instance, name: string): number
	local value = instance:GetAttribute(name)
	return if typeof(value) == "number" then value else 0
end

local function label(
	parent: Instance,
	name: string,
	size: UDim2,
	position: UDim2,
	anchor: Vector2,
	textSize: number
): TextLabel
	local text = Instance.new("TextLabel")
	text.Name = name
	text.Size = size
	text.Position = position
	text.AnchorPoint = anchor
	text.BackgroundTransparency = 1
	text.Font = Enum.Font.GothamBold
	text.TextSize = textSize
	text.TextColor3 = Color3.new(1, 1, 1)
	text.TextStrokeTransparency = 0.4
	text.Text = ""
	text.Parent = parent
	return text
end

local function formatClock(seconds: number): string
	local whole = math.max(0, math.ceil(seconds))
	return string.format("%d:%02d", whole // 60, whole % 60)
end

function Hud.start(ball: BasePart, touchBinding: InputBinding)
	local player = Players.LocalPlayer
	local playerGui = player:WaitForChild("PlayerGui")

	local gui = Instance.new("ScreenGui")
	gui.Name = "PrototypeHud"
	gui.ResetOnSpawn = false
	gui.Parent = playerGui

	local score = label(gui, "Score", UDim2.fromOffset(400, 36), UDim2.new(0.5, 0, 0, 8), Vector2.new(0.5, 0), 28)
	local clock = label(gui, "Clock", UDim2.fromOffset(200, 24), UDim2.new(0.5, 0, 0, 44), Vector2.new(0.5, 0), 20)
	local message =
		label(gui, "Message", UDim2.fromOffset(600, 60), UDim2.fromScale(0.5, 0.3), Vector2.new(0.5, 0.5), 44)

	local stats = label(gui, "Stats", UDim2.fromOffset(320, 90), UDim2.fromOffset(8, 8), Vector2.zero, 14)
	stats.Font = Enum.Font.Code
	stats.TextXAlignment = Enum.TextXAlignment.Left
	stats.TextYAlignment = Enum.TextYAlignment.Top
	stats.Visible = Config.Debug.ShowStats

	-- Kick charge bar.
	local chargeBack = Instance.new("Frame")
	chargeBack.Name = "Charge"
	chargeBack.Size = UDim2.fromOffset(220, 12)
	chargeBack.Position = UDim2.new(0.5, 0, 1, -70)
	chargeBack.AnchorPoint = Vector2.new(0.5, 1)
	chargeBack.BackgroundColor3 = Color3.fromRGB(30, 30, 30)
	chargeBack.BackgroundTransparency = 0.3
	chargeBack.BorderSizePixel = 0
	chargeBack.Visible = false
	chargeBack.Parent = gui

	local chargeFill = Instance.new("Frame")
	chargeFill.Name = "Fill"
	chargeFill.Size = UDim2.fromScale(0, 1)
	chargeFill.BackgroundColor3 = Color3.fromRGB(255, 200, 60)
	chargeFill.BorderSizePixel = 0
	chargeFill.Parent = chargeBack

	-- Touch kick button, to the left of Roblox's own jump button.
	local kickButton = Instance.new("TextButton")
	kickButton.Name = "KickButton"
	kickButton.Size = UDim2.fromOffset(92, 92)
	kickButton.Position = UDim2.new(1, -120, 1, -110)
	kickButton.AnchorPoint = Vector2.new(1, 1)
	kickButton.BackgroundColor3 = Color3.fromRGB(255, 200, 60)
	kickButton.BackgroundTransparency = 0.25
	kickButton.Font = Enum.Font.GothamBold
	kickButton.TextSize = 20
	kickButton.TextColor3 = Color3.fromRGB(30, 30, 30)
	kickButton.Text = "KICK"
	kickButton.AutoButtonColor = true
	kickButton.Visible = UserInputService.TouchEnabled
	kickButton.Parent = gui

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(1, 0)
	corner.Parent = kickButton

	touchBinding.UIButton = kickButton

	-- Frame-rate statistics over a rolling window.
	local windowTime = 0
	local windowFrames = 0
	local windowWorst = 0
	local shownAverage = 0
	local shownWorst = 0

	RunService.RenderStepped:Connect(function(deltaTime: number)
		local now = time()
		local phase = numberAttribute(ball, BallAttribute.Phase)
		local blue = numberAttribute(ball, BallAttribute.ScoreBlue)
		local orange = numberAttribute(ball, BallAttribute.ScoreOrange)

		score.Text = `BLUE {blue} - {orange} ORANGE`

		if phase == Phase.Waiting then
			clock.Text = ""
			message.Text = if Config.Debug.WallTest then "Wall test" else "Waiting for players"
		elseif phase == Phase.GoalPause then
			clock.Text = formatClock(numberAttribute(ball, BallAttribute.ClockEndsAt) - now)
			local scorer = numberAttribute(ball, BallAttribute.LastScorerSide)
			message.Text = if scorer == -1 then "GOAL - Blue" else "GOAL - Orange"
		elseif phase == Phase.Ended then
			clock.Text = "0:00"
			message.Text = if blue == orange then "Draw" elseif blue > orange then "Blue wins" else "Orange wins"
		else
			clock.Text = formatClock(numberAttribute(ball, BallAttribute.ClockEndsAt) - now)
			message.Text = ""
		end

		-- Charge bar, from the local player's own predicted kick state.
		local entry = Simulation.getPlayer(player.UserId)
		local held = entry ~= nil and entry.root:GetAttribute(RootAttribute.KickHeld) == true
		chargeBack.Visible = held
		if entry and held then
			local started = numberAttribute(entry.root, RootAttribute.KickChargeStart)
			local charge = math.clamp((now - started) / Config.Kick.ChargeTime, 0, 1)
			chargeFill.Size = UDim2.fromScale(charge, 1)
		end

		if Config.Debug.ShowStats then
			windowTime += deltaTime
			windowFrames += 1
			windowWorst = math.max(windowWorst, deltaTime)
			if windowTime >= STATS_WINDOW then
				shownAverage = windowFrames / windowTime
				shownWorst = 1 / windowWorst
				windowTime, windowFrames, windowWorst = 0, 0, 0
			end
			local ping = player:GetNetworkPing() * 1000
			stats.Text = string.format(
				"fps avg %.0f  worst %.0f  (last %ds)\nping %.0f ms\nball %.0f studs/s\nkicks %d  escapes %d",
				shownAverage,
				shownWorst,
				STATS_WINDOW,
				ping,
				ball.AssemblyLinearVelocity.Magnitude,
				numberAttribute(ball, BallAttribute.KickCount),
				numberAttribute(ball, BallAttribute.Escapes)
			)
		end
	end)
end

return Hud
