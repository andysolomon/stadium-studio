--!strict
-- The light and the air, for each of the app's times of day.
local Lighting = game:GetService("Lighting")

local Sky = {}

type Mood = {
	clock: number,
	brightness: number,
	ambient: Color3,
	outdoor: Color3,
	haze: number,
	density: number,
	air: Color3,
	decay: Color3,
	glare: number,
	exposure: number,
	shadow: number,
}
local function rgb(hex: string): Color3
	return Color3.fromHex(hex)
end
-- Roblox's sun is far stronger than the app's, so daylight is taken down: white concrete in the open should read as
-- concrete and not as glare.
local moods: { [string]: Mood } = {
	Studio = {
		clock = 13.2,
		brightness = 2.6,
		ambient = rgb("#6c6c6c"),
		outdoor = rgb("#808080"),
		haze = 1.2,
		density = 0.22,
		air = rgb("#ece7de"),
		decay = rgb("#b7c8db"),
		glare = 0,
		exposure = -0.3,
		shadow = 0.6,
	},
	Daylight = {
		clock = 14,
		brightness = 3,
		ambient = rgb("#566274"),
		outdoor = rgb("#6e7989"),
		haze = 1.6,
		density = 0.28,
		air = rgb("#ebf1f0"),
		decay = rgb("#5796cf"),
		glare = 0.2,
		exposure = -0.3,
		shadow = 0.8,
	},
	Overcast = {
		clock = 12.5,
		brightness = 1,
		ambient = rgb("#8d939c"),
		outdoor = rgb("#9ca2ac"),
		haze = 2.6,
		density = 0.42,
		air = rgb("#e0e4e4"),
		decay = rgb("#94acbf"),
		glare = 0,
		exposure = -0.2,
		shadow = 0.35,
	},
	["Golden hour"] = {
		clock = 17.35,
		brightness = 3.2,
		ambient = rgb("#615a69"),
		outdoor = rgb("#7a6f75"),
		haze = 2,
		density = 0.33,
		air = rgb("#ffe0b2"),
		decay = rgb("#ffbe77"),
		glare = 0.6,
		exposure = -0.2,
		shadow = 0.8,
	},
	Sunset = {
		clock = 17.95,
		brightness = 2.8,
		ambient = rgb("#534d66"),
		outdoor = rgb("#675c78"),
		haze = 2.3,
		density = 0.36,
		air = rgb("#ffa466"),
		decay = rgb("#ff8e46"),
		glare = 1,
		exposure = -0.1,
		shadow = 0.8,
	},
	Night = {
		clock = 0.4,
		brightness = 1.6,
		ambient = rgb("#7d86a3"),
		outdoor = rgb("#8f99b8"),
		haze = 1.4,
		density = 0.3,
		air = rgb("#324266"),
		decay = rgb("#07112b"),
		glare = 0,
		exposure = 0.25,
		shadow = 0.7,
	},
	Arena = {
		clock = 0.4,
		brightness = 1.2,
		ambient = rgb("#a3a8b8"),
		outdoor = rgb("#aeb3c4"),
		haze = 1.2,
		density = 0.26,
		air = rgb("#3c4861"),
		decay = rgb("#171929"),
		glare = 0,
		exposure = 0.25,
		shadow = 0.6,
	},
	Gallery = {
		clock = 12.6,
		brightness = 2.2,
		ambient = rgb("#7c7a75"),
		outdoor = rgb("#88867f"),
		haze = 1,
		density = 0.2,
		air = rgb("#fcf7ef"),
		decay = rgb("#ccd1d1"),
		glare = 0,
		exposure = -0.3,
		shadow = 0.6,
	},
}

local function one(class: string): any
	local found = Lighting:FindFirstChildOfClass(class)
	if not found then
		found = Instance.new(class)
		found.Parent = Lighting
	end
	return found
end

function Sky.night(p: any): boolean
	return p.lighting.preset == "Night" or p.lighting.preset == "Arena"
end

--- Sets the light for a design.
function Sky.show(p: any)
	local mood = moods[p.lighting.preset] or moods.Daylight
	Lighting.ClockTime = mood.clock
	-- The app turns its sun about the stadium by a number of degrees; the latitude tilts ours the same way.
	Lighting.GeographicLatitude = 20 + 35 * math.sin(math.rad(p.lighting.sun))
	Lighting.Brightness = if p.lighting.shadows then mood.brightness else mood.brightness * 0.8
	Lighting.GlobalShadows = p.lighting.shadows
	Lighting.ShadowSoftness = 0.25
	Lighting.Ambient = mood.ambient
	Lighting.OutdoorAmbient = mood.outdoor
	Lighting.EnvironmentDiffuseScale = 1
	Lighting.EnvironmentSpecularScale = 1
	Lighting.ExposureCompensation = mood.exposure + (p.lighting.exposure - 1) * 1.2
	local air: Atmosphere = one("Atmosphere")
	air.Density = mood.density
	air.Offset = 0.2
	air.Color = mood.air
	air.Decay = mood.decay
	air.Glare = mood.glare
	air.Haze = mood.haze
	local bloom: BloomEffect = one("BloomEffect")
	bloom.Intensity = if Sky.night(p) then 0.9 else 0.35
	bloom.Size = 30
	bloom.Threshold = if Sky.night(p) then 1.1 else 1.6
	local rays: SunRaysEffect = one("SunRaysEffect")
	rays.Intensity = if mood.glare > 0 then 0.08 + 0.1 * mood.glare else 0.03
	rays.Spread = 0.6
	local grade: ColorCorrectionEffect = one("ColorCorrectionEffect")
	grade.Contrast = 0.06
	grade.Saturation = if p.lighting.preset == "Overcast" then -0.12 else 0.04
	grade.TintColor = if p.lighting.preset == "Sunset" then rgb("#fff1e2") elseif p.lighting.preset == "Golden hour" then rgb("#fff6e8") else Color3.new(1, 1, 1)
end

return Sky
