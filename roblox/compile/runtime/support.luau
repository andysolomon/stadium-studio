--!strict
--!native
--!optimize 2
-- What JavaScript has and Luau has not. The compiler sends these calls here; see plugin.ts.
local lib = require("lualib_bundle")

type Fn = (self: any, value: any, index: number, list: any) -> any

local js = {}

-- What the engine reads from the browser it was written for. There is no document, which the engine checks for.
js.globalThis = {
	crypto = {
		randomUUID = function(): string
			local digits = {}
			for i = 1, 32 do
				digits[i] = string.format("%x", math.random(0, 15))
			end
			return table.concat(digits)
		end,
	},
}
js.Date = {
	now = function(): number
		return os.time() * 1000
	end,
}
js.document = nil :: any

--- A list of numbers of a fixed length, which starts at 0 here as it does there.
local function numbers(name: string)
	local class = lib.__TS__Class()
	class.name = name
	function class.prototype.____constructor(self: any, from: any)
		if type(from) == "number" then
			for i = 0, from - 1 do
				self[i] = 0
			end
			self.length = from
		else
			for i, x in ipairs(from) do
				self[i - 1] = x
			end
			self.length = #from
		end
	end
	function class.from(_: any, source: any, change: any)
		return lib.__TS__New(class, lib.__TS__ArrayFrom(source, change))
	end
	--- Part of the list, as a list of its own.
	function class.prototype.subarray(self: any, from: number, to: number?)
		local last = to or self.length
		local part = setmetatable({ length = last - from }, class.prototype)
		for i = from, last - 1 do
			part[i - from] = self[i]
		end
		return part
	end
	function class.prototype.set(self: any, source: any, at: number?)
		local start = at or 0
		if source.length then
			for i = 0, source.length - 1 do
				self[start + i] = source[i]
			end
		else
			for i, x in ipairs(source) do
				self[start + i - 1] = x
			end
		end
	end
	function class.prototype.fill(self: any, value: number)
		for i = 0, self.length - 1 do
			self[i] = value
		end
		return self
	end
	class.prototype[lib.Symbol.iterator] = function(self: any)
		local i = -1
		return {
			next = function()
				i += 1
				return { done = i >= self.length, value = self[i] }
			end,
		}
	end
	return class
end
js.Float64Array = numbers("Float64Array")
js.Float32Array = numbers("Float32Array")
js.Uint8Array = numbers("Uint8Array")

--- Whether JavaScript would take a value as true: 0, "" and NaN are false there.
function js.truthy(x: any): boolean
	return x and x ~= 0 and x ~= "" and x == x and true or false
end

function js.truthySelf(_: any, x: any): boolean
	return js.truthy(x)
end

--- A plain function in the shape the compiled code calls: with a first argument that means nothing. The larger or the
--- lesser of two takes both.
function js.callback(fn: (...number) -> number)
	return function(_: any, x: number, y: number?): number
		return if y == nil then fn(x) else fn(x, y)
	end
end

function js.hypot(x: number, y: number, z: number?): number
	if z then
		return math.sqrt(x * x + y * y + z * z)
	end
	return math.sqrt(x * x + y * y)
end

function js.sign(x: number): number
	return if x > 0 then 1 elseif x < 0 then -1 else x
end

function js.cbrt(x: number): number
	return if x < 0 then -((-x) ^ (1 / 3)) else x ^ (1 / 3)
end

-- JavaScript's results are signed, and bit32's are not.
local function signed(x: number): number
	return if x >= 2147483648 then x - 4294967296 else x
end
function js.band(a: number, b: number): number
	return signed(bit32.band(a, b))
end
function js.bor(a: number, b: number): number
	return signed(bit32.bor(a, b))
end
function js.bxor(a: number, b: number): number
	return signed(bit32.bxor(a, b))
end
function js.lshift(a: number, n: number): number
	return signed(bit32.lshift(a, bit32.band(n, 31)))
end
function js.arshift(a: number, n: number): number
	return signed(bit32.arshift(a, bit32.band(n, 31)))
end
function js.bnot(a: number): number
	return signed(bit32.bnot(a))
end

--- The low 32 bits of a product, as a signed number. A Luau number holds only 53 bits of the full one.
function js.imul(a: number, b: number): number
	a, b = bit32.band(a, 0xFFFFFFFF), bit32.band(b, 0xFFFFFFFF)
	local low = bit32.band(a, 0xFFFF) * b
	local high = bit32.band(bit32.rshift(a, 16) * bit32.band(b, 0xFFFF), 0xFFFF)
	return signed((low + high * 65536) % 4294967296)
end

--- How many characters a text has, not how many bytes.
function js.length(text: string): number
	return utf8.len(text) or #text
end

--- A whole number with commas at the thousands.
function js.grouped(x: number): string
	local text = tostring(math.floor(math.abs(x) + 0.5))
	local grouped = text:reverse():gsub("(%d%d%d)", "%1,"):reverse():gsub("^,", "")
	return (x < 0 and "-" or "") .. grouped
end

function js.findLast(list: { any }, fn: Fn): any
	for i = #list, 1, -1 do
		if fn(nil, list[i], i - 1, list) then
			return list[i]
		end
	end
	return nil
end

function js.findLastIndex(list: { any }, fn: Fn): number
	for i = #list, 1, -1 do
		if fn(nil, list[i], i - 1, list) then
			return i - 1
		end
	end
	return -1
end

function js.structuredClone(x: any): any
	if type(x) ~= "table" then
		return x
	end
	local copy = table.create(#x)
	for k, v in x do
		copy[k] = js.structuredClone(v)
	end
	return copy
end

--- Text that is the same for two values that are the same. The engine uses it only to compare, so keys come in any fixed order.
function js.stringify(x: any): string
	if type(x) ~= "table" then
		return if type(x) == "string" then string.format("%q", x) else tostring(x)
	end
	local parts = {}
	if #x > 0 then
		for i, v in ipairs(x) do
			parts[i] = js.stringify(v)
		end
		return "[" .. table.concat(parts, ",") .. "]"
	end
	local keys = {}
	for k in x do
		table.insert(keys, tostring(k))
	end
	table.sort(keys)
	for i, k in keys do
		parts[i] = k .. ":" .. js.stringify(x[k])
	end
	return "{" .. table.concat(parts, ",") .. "}"
end

local parts = { north = true, south = true, east = true, west = true, ne = true, se = true, sw = true, nw = true }
--- Regular expressions beyond a choice of words, each written out by hand under its own source.
local patterns: { [string]: (s: string) -> boolean } = {
	["^#[a-f0-9]{6}$"] = function(s)
		return s:match("^#%x%x%x%x%x%x$") ~= nil
	end,
	["^data:image\\/(png|webp|jpeg);base64,[a-z0-9+/=]+$"] = function(s)
		local kind = s:match("^data:image/(%a+);base64,[%w+/=]+$")
		return kind == "png" or kind == "webp" or kind == "jpeg"
	end,
	["^(north|south|east|west|ne|se|sw|nw)(:[0-3](:[0-9]{1,2})?)?$"] = function(s)
		local part, rest = s:match("^(%a+)(.*)$")
		return parts[part] == true and (rest == "" or rest:match("^:[0-3]$") or rest:match("^:[0-3]:%d%d?$")) ~= nil
	end,
}
--- A regular expression: one of those above, or a choice of plain words, each of which may have to come at the end.
function js.words(source: string, flags: string): any
	local known = patterns[source]
	if known then
		return {
			test = function(_: any, s: string): boolean
				return known(s)
			end,
		}
	end
	assert(not source:find("[%^%[%]%(%)%*%+%?%.\\{}]"), "Write /" .. source .. "/ out by hand in support.luau.")
	local ignoreCase = flags:find("i") ~= nil
	local list = {}
	for word in source:gmatch("[^|]+") do
		local ending = word:sub(-1) == "$"
		local plain = if ending then word:sub(1, -2) else word
		table.insert(list, { text = if ignoreCase then plain:lower() else plain, ending = ending })
	end
	return {
		test = function(_: any, s: string): boolean
			local text = if ignoreCase then s:lower() else s
			for _, word in list do
				if word.ending then
					if text:sub(-#word.text) == word.text then
						return true
					end
				elseif text:find(word.text, 1, true) then
					return true
				end
			end
			return false
		end,
	}
end

return js
