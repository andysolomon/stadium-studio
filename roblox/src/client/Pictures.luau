--!strict
-- Paints the pitch. The app draws its field markings into a picture; here the same drawing is painted into Roblox
-- images on the player's device. One image holds at most 1024 by 1024 dots, which is too coarse for a whole pitch,
-- so the pitch is cut into a few pieces with an image each.
local AssetService = game:GetService("AssetService")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Canvas = require(root.shared.Canvas)

local Pictures = {}

export type Tile = { part: any, picture: Content }
type Painted = { key: string, across: number, down: number, images: { Content } }

--- The most dots across one image.
local most = 1024
--- The last pitch painted, kept so that a pitch that has not changed is not painted again.
local kept: Painted? = nil
local busy = false

--- What a pitch's picture depends on, as a line of text: the same text means the same picture.
local function key(part: any, p: any): string
	return HttpService:JSONEncode({ p.sport, p.equipment.brand, p.equipment.name, p.seed, part.map.width, part.map.height })
end

--- A number that changes when the pictures of a drawing would.
function Pictures.stamp(parts: { any }, p: any): number
	local sum = 0
	for _, part in parts do
		if part.finish == "field" and type(part.map) == "table" and part.map.draw then
			local text = key(part, p)
			for i = 1, #text do
				sum = (sum * 31 + string.byte(text, i)) % 2147483647
			end
		end
	end
	return sum
end

--- Whether every panel of a part is a square piece of its picture, which is what cutting needs.
local function plain(g: any): boolean
	for k = 0, g.panels - 1 do
		local at = k * 80
		if buffer.readf32(g.data, at + 76) ~= 4 then
			return false
		end
		for o = 60, 72, 4 do
			local v = buffer.readf32(g.data, at + o)
			if v < -1e-4 or v > 1 + 1e-4 then
				return false
			end
		end
	end
	return true
end

--- The part of a drawing that falls in one piece of its picture, with that piece as its whole picture.
local function cut(part: any, across: number, down: number, i: number, j: number): any
	local g = part.geometry
	local left, right = i / across, (i + 1) / across
	-- The app counts up a surface and a picture's rows run down it.
	local low, high = 1 - (j + 1) / down, 1 - j / down
	local data = buffer.create(g.panels * 80)
	local paints = {}
	local n = 0
	local read, write = buffer.readf32, buffer.writef32
	for k = 0, g.panels - 1 do
		local at = k * 80
		local u0, v0, u1, v1 = read(g.data, at + 60), read(g.data, at + 64), read(g.data, at + 68), read(g.data, at + 72)
		if u0 == u1 or v0 == v1 then
			continue
		end
		local s0, s1 = math.clamp((left - u0) / (u1 - u0), 0, 1), math.clamp((right - u0) / (u1 - u0), 0, 1)
		local t0, t1 = math.clamp((low - v0) / (v1 - v0), 0, 1), math.clamp((high - v0) / (v1 - v0), 0, 1)
		if s0 > s1 then
			s0, s1 = s1, s0
		end
		if t0 > t1 then
			t0, t1 = t1, t0
		end
		if s1 - s0 < 1e-6 or t1 - t0 < 1e-6 then
			continue
		end
		local to = n * 80
		buffer.copy(data, to, g.data, at, 80)
		-- Corners run a, b, c, d about the panel: a to b is across the picture and a to d is up it.
		local spots = { { s0, t0 }, { s1, t0 }, { s1, t1 }, { s0, t1 } }
		for corner, spot in spots do
			local s, t = spot[1], spot[2]
			for axis = 0, 8, 4 do
				local a, b, c, d = read(g.data, at + axis), read(g.data, at + 12 + axis), read(g.data, at + 24 + axis), read(g.data, at + 36 + axis)
				write(data, to + (corner - 1) * 12 + axis, (1 - s) * (1 - t) * a + s * (1 - t) * b + s * t * c + (1 - s) * t * d)
			end
		end
		write(data, to + 60, (u0 + (u1 - u0) * s0 - left) * across)
		write(data, to + 64, (v0 + (v1 - v0) * t0 - low) * down)
		write(data, to + 68, (u0 + (u1 - u0) * s1 - left) * across)
		write(data, to + 72, (v0 + (v1 - v0) * t1 - low) * down)
		n += 1
		paints[n] = g.paints[k + 1]
	end
	local piece = table.clone(part)
	local geometry = table.clone(g)
	geometry.data, geometry.paints, geometry.panels = data, paints, n
	piece.geometry = geometry
	return piece
end

--- A block of dots as something a part can show. Yields while Roblox takes it.
local function image(pixels: buffer, width: number, height: number): Content
	local made: EditableImage? = nil
	for _ = 1, 300 do
		local ok, result = pcall(function()
			return AssetService:CreateEditableImage({ Size = Vector2.new(width, height) })
		end)
		if ok and result then
			made = result
			break
		end
		task.wait(0.1)
	end
	if not made then
		error("This device has no memory left to paint the pitch with.", 0)
	end
	made:WritePixelsBuffer(Vector2.zero, Vector2.new(width, height), pixels)
	-- Kept by the place, the picture no longer counts against what a device allows for pictures being painted.
	local ok, result, content = pcall(function()
		return AssetService:CreateDataModelContentAsync(Content.fromObject(made))
	end)
	if ok and result == Enum.CreateContentResult.Success then
		made:Destroy()
		return content
	end
	return Content.fromObject(made)
end

--- The pitch as pieces, each with its own picture. Nothing for any other part. Yields while it paints.
function Pictures.tiles(part: any, p: any): { Tile }?
	if part.finish ~= "field" or type(part.map) ~= "table" or not part.map.draw then
		return nil
	end
	while busy do
		task.wait()
	end
	busy = true
	local ok, result = pcall(function(): { Tile }
		local map = part.map
		local small = UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
		local whole = math.min(map.width, if small then 2048 else 3072)
		local across = math.ceil(whole / most)
		local down = math.ceil(whole * map.height / map.width / most)
		if not plain(part.geometry) then
			across, down = 1, 1
		end
		local width = math.min(most, math.ceil(whole / across))
		local height = math.clamp(math.ceil(whole * map.height / map.width / down), 1, most)
		local name = key(part, p)
		local painted = kept
		if not painted or painted.key ~= name or painted.across ~= across or painted.down ~= down then
			local images = {}
			for j = 0, down - 1 do
				for i = 0, across - 1 do
					local canvas = Canvas.paint(map, width, height, across, down, i, j, task.wait)
					table.insert(images, image(canvas.pixels, width, height))
				end
			end
			painted = { key = name, across = across, down = down, images = images }
			kept = painted
		end
		local tiles: { Tile } = {}
		for j = 0, down - 1 do
			for i = 0, across - 1 do
				local piece = if across * down == 1 then part else cut(part, across, down, i, j)
				if piece.geometry.panels > 0 then
					table.insert(tiles, { part = piece, picture = painted.images[j * across + i + 1] })
				end
			end
		end
		return tiles
	end)
	busy = false
	if not ok then
		error(result, 0)
	end
	return result
end

return Pictures
