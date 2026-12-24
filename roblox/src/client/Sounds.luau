--!strict
-- What a stadium sounds like: the crowd, as loud as it is large, and what it does when somebody scores.
-- The recordings are from the library Roblox licenses for every game.
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")

local Sounds = {}

local function sound(name: string, id: number, loud: number, looped: boolean): Sound
	local s = Instance.new("Sound")
	s.Name = name
	s.SoundId = "rbxassetid://" .. id
	s.Volume = loud
	s.Looped = looped
	s.Parent = SoundService
	return s
end

local crowd = sound("StadiumCrowd", 9119562234, 0, true)
local cheer = sound("StadiumCheer", 9120974911, 0.9, false)
local whistle = sound("StadiumWhistle", 9118113825, 0.5, false)
--- How loud the crowd is when nothing is happening.
local level = 0

local function fade(to: number, over: number)
	TweenService:Create(crowd, TweenInfo.new(over, Enum.EasingStyle.Sine), { Volume = to }):Play()
end

--- Sets the crowd for a design: none if it has no crowd, and more of it the fuller the stands are.
function Sounds.show(p: any)
	level = if p.crowd.enabled then 0.06 + 0.3 * math.clamp(p.crowd.attendance, 0, 1) else 0
	if level > 0 and not crowd.IsPlaying then
		crowd:Play()
	end
	fade(level, 1.5)
end

--- A goal: the whistle, and the crowd up and then back down.
function Sounds.goal()
	whistle:Play()
	if level <= 0 then
		return
	end
	cheer.Volume = math.clamp(level * 2.6, 0.3, 1)
	cheer:Play()
	fade(math.min(1, level * 2.4), 0.4)
	task.delay(3.5, function()
		fade(level, 2.5)
	end)
end

return Sounds
