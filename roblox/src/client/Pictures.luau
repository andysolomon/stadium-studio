--!strict
-- Paints the pitch, and the signs and framed pictures of the clubs and shops. The app draws them into pictures; here
-- the same drawing is painted into Roblox images on the player's device. One image holds at most 1024 by 1024 dots, which is too coarse for a whole pitch,
-- so the pitch is cut into a few pieces with an image each.
local AssetService = game:GetService("AssetService")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Canvas = require(root.shared.Canvas)

local Pictures = {}

--- `words` is the lettering that goes on a sign, for live text to be hung on it: see Signs.letter.
export type Tile = { part: any, picture: Content, words: { any }?, size: Vector2? }
type Sign = { picture: Content, words: { any }, size: Vector2 }
type Painted = { key: string, across: number, down: number, images: { Content } }

--- The most dots across one image.
local most = 1024
--- The last pitch painted, kept so that a pitch that has not changed is not painted again.
local kept: Painted? = nil
local busy = false
--- The signs painted for the design in hand, by name, and what they were painted for.
local signs: { [string]: Sign } = {}
local signsFor = ""

local function breathe()
	task.wait()
end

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
		error("This device has no memory left to paint with.", 0)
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

--- The signs of a drawing one by one, each with only its own piece of the picture they share.
local function split(part: any): { [string]: any }
	local g, read = part.geometry, buffer.readf32
	local byName: { [string]: { number } } = {}
	for k = 0, g.panels - 1 do
		local u = (read(g.data, k * 80 + 60) + read(g.data, k * 80 + 68)) / 2
		local v = (read(g.data, k * 80 + 64) + read(g.data, k * 80 + 72)) / 2
		for name, cell in part.map.cells do
			if type(cell) == "table" and u > cell[1] and u < cell[3] and v > cell[2] and v < cell[4] then
				byName[name] = byName[name] or {}
				table.insert(byName[name], k)
				break
			end
		end
	end
	local pieces: { [string]: any } = {}
	for name, list in byName do
		local cell = part.map.cells[name]
		local wide, tall = cell[3] - cell[1], cell[4] - cell[2]
		local data, paints = buffer.create(#list * 80), table.create(#list)
		for n, k in list do
			local to = (n - 1) * 80
			buffer.copy(data, to, g.data, k * 80, 80)
			for _, o in { 60, 68 } do
				buffer.writef32(data, to + o, (read(g.data, k * 80 + o) - cell[1]) / wide)
				buffer.writef32(data, to + o + 4, (read(g.data, k * 80 + o + 4) - cell[2]) / tall)
			end
			paints[n] = g.paints[k + 1]
		end
		local piece = table.clone(part)
		piece.geometry = { data = data, paints = paints, panels = #list, world = 0 }
		pieces[name] = piece
	end
	return pieces
end

--- The signs and framed pictures of the clubs and shops. Each is painted once for a design, however many walls it hangs on.
local function hung(part: any, p: any): { Tile }
	while busy do
		task.wait()
	end
	busy = true
	local ok, result = pcall(function(): { Tile }
		local what = HttpService:JSONEncode({
			interiors = p.interiors,
			look = p.concourse.look,
			survey = p.layout.survey,
			equipment = p.equipment,
			sport = p.sport.kind,
			name = p.name,
			seed = p.seed,
		})
		if what ~= signsFor then
			signs, signsFor = {}, what
		end
		local tiles: { Tile } = {}
		for name, piece in split(part) do
			local sign = signs[name]
			if not sign then
				local canvas, words = Canvas.piece(part.map, part.map.cells[name], 2, breathe)
				sign = { picture = image(canvas.pixels, canvas.width, canvas.height), words = words, size = Vector2.new(canvas.width, canvas.height) }
				signs[name] = sign
			end
			table.insert(tiles, { part = piece, picture = sign.picture, words = sign.words, size = sign.size })
		end
		return tiles
	end)
	busy = false
	if not ok then
		error(result, 0)
	end
	return result
end

--- The pitch as pieces, or the signs of a furnished room, each with its own picture. Nothing for any other part. Yields
--- while it paints.
function Pictures.tiles(part: any, p: any): { Tile }?
	if part.closeRoom and part.finish == "graphic" and type(part.map) == "table" and part.map.cells then
		return hung(part, p)
	end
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
					local canvas = Canvas.paint(map, width, height, across, down, i, j, breathe)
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
