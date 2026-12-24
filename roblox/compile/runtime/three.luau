--!strict
--!native
--!optimize 2
-- The part of three.js the engine uses to work out what to draw: colours, and the names of a texture's settings.
local lib = require("lualib_bundle")

export type Color = { r: number, g: number, b: number }

local function toLinear(c: number): number
	return if c < 0.04045 then c * 0.0773993808 else (c * 0.9478672986 + 0.0521327014) ^ 2.4
end
local function toScreen(c: number): number
	return if c < 0.0031308 then c * 12.92 else 1.055 * c ^ 0.41666 - 0.055
end

-- Most colours are one of 256 steps, and working one out takes a power.
local linear = table.create(256)
for i = 0, 255 do
	linear[i + 1] = toLinear(i / 255)
end

--- A colour kept as three.js keeps it: linear light, though it is given and named as a screen shows it.
local Color: any = lib.__TS__Class()
Color.name = "Color"
function Color.prototype.____constructor(self: any, r: any, g: number?, b: number?)
	self.r, self.g, self.b = 1, 1, 1
	if g then
		self.r, self.g, self.b = r, g, b
	elseif r ~= nil then
		self:set(r)
	end
end
function Color.prototype.set(self: any, value: any)
	if type(value) == "number" then
		return self:setHex(value)
	elseif type(value) == "string" then
		local digits = value:match("^#(%x+)$")
		if digits and #digits == 3 then
			digits = digits:gsub("%x", "%0%0")
		end
		assert(digits and #digits == 6, "Not a color: " .. value)
		return self:setHex(tonumber(digits, 16))
	end
	return self:copy(value)
end
function Color.prototype.setHex(self: any, hex: number)
	self.r = linear[bit32.extract(hex, 16, 8) + 1]
	self.g = linear[bit32.extract(hex, 8, 8) + 1]
	self.b = linear[bit32.extract(hex, 0, 8) + 1]
	return self
end
function Color.prototype.copy(self: any, other: Color)
	self.r, self.g, self.b = other.r, other.g, other.b
	return self
end
function Color.prototype.clone(self: any)
	return setmetatable({ r = self.r, g = self.g, b = self.b }, Color.prototype)
end
function Color.prototype.multiplyScalar(self: any, k: number)
	self.r *= k
	self.g *= k
	self.b *= k
	return self
end
function Color.prototype.lerp(self: any, other: Color, t: number)
	self.r += (other.r - self.r) * t
	self.g += (other.g - self.g) * t
	self.b += (other.b - self.b) * t
	return self
end
function Color.prototype.getHex(self: any): number
	local function step(c: number): number
		return math.round(math.clamp(toScreen(c), 0, 1) * 255)
	end
	return step(self.r) * 65536 + step(self.g) * 256 + step(self.b)
end
function Color.prototype.getHexString(self: any): string
	return string.format("%06x", self:getHex())
end
--- Lists of numbers for the screen start at 0 here as they do there, so the sums that find a place in one still hold.
function Color.prototype.toArray(self: any, list: any, at: number)
	list[at], list[at + 1], list[at + 2] = self.r, self.g, self.b
	return list
end

--- A picture the engine has drawn. The game makes a Roblox image of its canvas.
local CanvasTexture: any = lib.__TS__Class()
CanvasTexture.name = "CanvasTexture"
function CanvasTexture.prototype.____constructor(self: any, canvas: any)
	self.image = canvas
end

return {
	Color = Color,
	CanvasTexture = CanvasTexture,
	SRGBColorSpace = "srgb",
	RepeatWrapping = 1000,
	toLinear = toLinear,
	toScreen = toScreen,
}
