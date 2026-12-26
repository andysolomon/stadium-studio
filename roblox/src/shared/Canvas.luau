--!strict
--!native
--!optimize 2
-- A painter that stands in for the browser's canvas. The app draws its pitch markings with canvas calls (rectangles,
-- lines, arcs); this takes the same calls and fills in a block of pixels, which the game shows as a Roblox image.
-- It paints one window of a larger picture at a time, so a pitch can be made of several images and stay sharp.
-- Lettering is not painted: Roblox has no way to draw text into an image. Where it would go is written down instead, for
-- live text to be hung there.
local Canvas = {}
Canvas.__index = Canvas

local floor, ceil, min, max, abs, sqrt, cos, sin, pi = math.floor, math.ceil, math.min, math.max, math.abs, math.sqrt, math.cos, math.sin, math.pi

type State = { a: number, b: number, c: number, d: number, e: number, f: number, fill: any, stroke: any, width: number, clip: buffer? }

--- A colour as the app writes it: #rgb, #rrggbb, #rrggbbaa or rgba(r,g,b,a). Red, green and blue to 255, and how solid from 0 to 1.
local known: { [string]: { number } } = {}
local function parse(color: any): { number }
	if type(color) ~= "string" then
		return { 0, 0, 0, 0 }
	end
	local found = known[color]
	if found then
		return found
	end
	local r, g, b, a = 0, 0, 0, 1
	local hex = color:match("^#(%x+)$")
	if hex and #hex == 3 then
		r, g, b = tonumber(hex:sub(1, 1), 16) * 17, tonumber(hex:sub(2, 2), 16) * 17, tonumber(hex:sub(3, 3), 16) * 17
	elseif hex and #hex >= 6 then
		r, g, b = tonumber(hex:sub(1, 2), 16), tonumber(hex:sub(3, 4), 16), tonumber(hex:sub(5, 6), 16)
		if #hex == 8 then
			a = tonumber(hex:sub(7, 8), 16) / 255
		end
	else
		local x, y, z, w = color:match("^rgba?%(%s*([%d.]+)%s*,%s*([%d.]+)%s*,%s*([%d.]+)%s*,?%s*([%d.]*)%s*%)$")
		if x then
			r, g, b, a = tonumber(x) or 0, tonumber(y) or 0, tonumber(z) or 0, tonumber(w) or 1
		end
	end
	found = { r, g, b, a }
	known[color] = found
	return found
end

--- A painter for the window `width` by `height` whose corner is at `left`, `top` of a picture `wholeWidth` by `wholeHeight`.
function Canvas.new(width: number, height: number, wholeWidth: number?, wholeHeight: number?, left: number?, top: number?)
	local self = setmetatable({}, Canvas)
	self.width, self.height = width, height
	self.pixels = buffer.create(width * height * 4)
	-- What the drawing code reads to size itself.
	self.canvas = { width = wholeWidth or width, height = wholeHeight or height }
	self.left, self.top = left or 0, top or 0
	self.state = { a = 1, b = 0, c = 0, d = 1, e = -(left or 0), f = -(top or 0), fill = "#000000", stroke = "#000000", width = 1 } :: State
	self.stack = {} :: { State }
	self.path = {} :: { { number } }
	self.coverage = table.create(width + 2, 0)
	self.fillStyle, self.strokeStyle, self.lineWidth = "#000000", "#000000", 1
	-- Painting stops for a breath now and then, when asked to, so that a game goes on running while it is done.
	self.pause, self.since, self.ops = nil :: (() -> ())?, os.clock(), 0
	self.font, self.textAlign, self.textBaseline, self.letterSpacing, self.lineCap, self.lineJoin, self.filter = "", "start", "alphabetic", "0px", "butt", "miter", "none"
	--- Where lettering is written down, when it is wanted. See `Canvas.fillText`.
	self.words = nil :: { any }?
	return self
end

function Canvas.save(self: any)
	local s = table.clone(self.state)
	s.fill, s.stroke, s.width = self.fillStyle, self.strokeStyle, self.lineWidth
	table.insert(self.stack, s)
end
function Canvas.restore(self: any)
	local s = table.remove(self.stack)
	if s then
		self.state = s
		self.fillStyle, self.strokeStyle, self.lineWidth = s.fill, s.stroke, s.width
	end
end
function Canvas.transform(self: any, a: number, b: number, c: number, d: number, e: number, f: number)
	local s = self.state
	s.a, s.b, s.c, s.d, s.e, s.f = s.a * a + s.c * b, s.b * a + s.d * b, s.a * c + s.c * d, s.b * c + s.d * d, s.a * e + s.c * f + s.e, s.b * e + s.d * f + s.f
end
function Canvas.translate(self: any, x: number, y: number)
	self:transform(1, 0, 0, 1, x, y)
end
function Canvas.scale(self: any, x: number, y: number)
	self:transform(x, 0, 0, y, 0, 0)
end
function Canvas.rotate(self: any, angle: number)
	self:transform(cos(angle), sin(angle), -sin(angle), cos(angle), 0, 0)
end

--- Blends a row of how much of each pixel is covered, from `x0` to `x1`, in one colour.
local function blend(self: any, y: number, x0: number, x1: number, color: { number })
	local pixels, coverage, clip = self.pixels, self.coverage, self.state.clip
	local r, g, b, solid = color[1], color[2], color[3], color[4]
	local row = y * self.width
	for x = x0, x1 do
		local cover = coverage[x + 1]
		if cover > 0 then
			coverage[x + 1] = 0
			local alpha = min(1, cover) * solid
			if clip then
				alpha *= buffer.readu8(clip, row + x) / 255
			end
			local at = (row + x) * 4
			if alpha >= 0.999 then
				buffer.writeu32(pixels, at, 0xFF000000 + floor(b) * 65536 + floor(g) * 256 + floor(r))
			elseif alpha > 0.002 then
				local keep = 1 - alpha
				buffer.writeu8(pixels, at, floor(buffer.readu8(pixels, at) * keep + r * alpha + 0.5))
				buffer.writeu8(pixels, at + 1, floor(buffer.readu8(pixels, at + 1) * keep + g * alpha + 0.5))
				buffer.writeu8(pixels, at + 2, floor(buffer.readu8(pixels, at + 2) * keep + b * alpha + 0.5))
				buffer.writeu8(pixels, at + 3, 255)
			end
		end
	end
end

--- Fills the shapes whose corners are given, in pixels of this window. A point is inside where an odd number of
--- edges lie to its left, which is also right for a ring drawn as two outlines.
local function breathe(self: any)
	self.ops += 1
	if self.pause and self.ops % 32 == 0 and os.clock() - self.since > 0.005 then
		self.pause()
		self.since = os.clock()
	end
end

local function fillShapes(self: any, shapes: { { number } }, color: { number }, into: buffer?)
	breathe(self)
	local width, height = self.width, self.height
	local top, bottom, leftmost, rightmost = math.huge, -math.huge, math.huge, -math.huge
	for _, shape in shapes do
		for i = 1, #shape, 2 do
			leftmost, rightmost = min(leftmost, shape[i]), max(rightmost, shape[i])
			top, bottom = min(top, shape[i + 1]), max(bottom, shape[i + 1])
		end
	end
	if bottom <= 0 or top >= height or rightmost <= 0 or leftmost >= width then
		return
	end
	local coverage = self.coverage
	local y0, y1 = max(0, floor(top)), min(height - 1, ceil(bottom) - 1)
	local crossings: { number } = {}
	-- Tall shapes are sampled four times a row, which is what smooths a sloping edge.
	local samples = 4
	for y = y0, y1 do
		local low, high = width, -1
		for sample = 0, samples - 1 do
			local sy = y + (sample + 0.5) / samples
			table.clear(crossings)
			for _, shape in shapes do
				local n = #shape
				local px, py = shape[n - 1], shape[n]
				for i = 1, n, 2 do
					local qx, qy = shape[i], shape[i + 1]
					if (py <= sy and qy > sy) or (qy <= sy and py > sy) then
						table.insert(crossings, px + (sy - py) / (qy - py) * (qx - px))
					end
					px, py = qx, qy
				end
			end
			table.sort(crossings)
			for i = 1, #crossings - 1, 2 do
				local from, to = max(0, crossings[i]), min(width, crossings[i + 1])
				if to > from then
					local first, last = floor(from), min(width - 1, floor(to))
					low, high = min(low, first), max(high, last)
					if first == last then
						coverage[first + 1] += (to - from) / samples
					else
						coverage[first + 1] += (first + 1 - from) / samples
						for x = first + 1, last - 1 do
							coverage[x + 1] += 1 / samples
						end
						coverage[last + 1] += (to - last) / samples
					end
				end
			end
		end
		if high >= low then
			if into then
				for x = low, high do
					buffer.writeu8(into, y * width + x, floor(min(1, coverage[x + 1]) * 255 + 0.5))
					coverage[x + 1] = 0
				end
			else
				blend(self, y, low, high, color)
			end
		end
	end
end

local function point(s: State, x: number, y: number): (number, number)
	return s.a * x + s.c * y + s.e, s.b * x + s.d * y + s.f
end

function Canvas.fillRect(self: any, x: number, y: number, w: number, h: number)
	breathe(self)
	local s: State = self.state
	local color = parse(self.fillStyle)
	if color[4] <= 0 then
		return
	end
	if s.b == 0 and s.c == 0 and not s.clip and color[4] >= 0.999 then
		-- A plain block of solid colour, which is most of a pitch: whole pixels are copied a row at a time.
		local x0, y0 = point(s, x, y)
		local x1, y1 = point(s, x + w, y + h)
		if x0 > x1 then
			x0, x1 = x1, x0
		end
		if y0 > y1 then
			y0, y1 = y1, y0
		end
		local ix0, iy0, ix1, iy1 = max(0, ceil(x0)), max(0, ceil(y0)), min(self.width, floor(x1)), min(self.height, floor(y1))
		if ix1 - ix0 >= 8 and iy1 - iy0 >= 8 then
			local pixels = self.pixels
			local value = 0xFF000000 + floor(color[3]) * 65536 + floor(color[2]) * 256 + floor(color[1])
			local first = (iy0 * self.width + ix0) * 4
			for i = 0, ix1 - ix0 - 1 do
				buffer.writeu32(pixels, first + i * 4, value)
			end
			for row = iy0 + 1, iy1 - 1 do
				buffer.copy(pixels, (row * self.width + ix0) * 4, pixels, first, (ix1 - ix0) * 4)
			end
			-- Then the part-covered pixels round its edge.
			local function edge(ax: number, ay: number, bx: number, by: number)
				if bx > ax and by > ay then
					fillShapes(self, { { ax, ay, bx, ay, bx, by, ax, by } }, color)
				end
			end
			edge(x0, y0, x1, iy0)
			edge(x0, iy1, x1, y1)
			edge(x0, iy0, ix0, iy1)
			edge(ix1, iy0, x1, iy1)
			return
		end
	end
	local ax, ay = point(s, x, y)
	local bx, by = point(s, x + w, y)
	local cx, cy = point(s, x + w, y + h)
	local dx, dy = point(s, x, y + h)
	fillShapes(self, { { ax, ay, bx, by, cx, cy, dx, dy } }, color)
end

function Canvas.beginPath(self: any)
	self.path = {}
end
function Canvas.moveTo(self: any, x: number, y: number)
	local px, py = point(self.state, x, y)
	table.insert(self.path, { px, py })
end
function Canvas.lineTo(self: any, x: number, y: number)
	local px, py = point(self.state, x, y)
	local last = self.path[#self.path]
	if not last then
		last = {}
		table.insert(self.path, last)
	end
	table.insert(last, px)
	table.insert(last, py)
end
function Canvas.closePath(self: any)
	local last = self.path[#self.path]
	if last then
		(last :: any).closed = true
	end
end
function Canvas.rect(self: any, x: number, y: number, w: number, h: number)
	self:moveTo(x, y)
	self:lineTo(x + w, y)
	self:lineTo(x + w, y + h)
	self:lineTo(x, y + h)
	self:closePath()
end
--- How many straight pieces a curve of this radius is drawn with, so that none shows as a corner.
local function pieces(self: any, radius: number, sweep: number): number
	local s: State = self.state
	local size = radius * sqrt(max(abs(s.a * s.d - s.b * s.c), 1e-9))
	return math.clamp(ceil(abs(sweep) / (2 * pi) * max(12, size * 2.2)), 2, 400)
end
function Canvas.arc(self: any, x: number, y: number, radius: number, from: number, to: number, backward: boolean?)
	local sweep = to - from
	if not backward and sweep < 0 then
		sweep = sweep % (2 * pi)
	elseif backward and sweep > 0 then
		sweep = sweep % (2 * pi) - 2 * pi
	end
	if abs(to - from) >= 2 * pi then
		sweep = if backward then -2 * pi else 2 * pi
	end
	local n = pieces(self, radius, sweep)
	for i = 0, n do
		local angle = from + sweep * i / n
		if i == 0 and #self.path == 0 then
			self:moveTo(x + cos(angle) * radius, y + sin(angle) * radius)
		else
			self:lineTo(x + cos(angle) * radius, y + sin(angle) * radius)
		end
	end
	if abs(sweep) >= 2 * pi - 1e-9 then
		self:closePath()
	end
end
function Canvas.ellipse(self: any, x: number, y: number, rx: number, ry: number, turn: number, from: number, to: number)
	self:save()
	self:translate(x, y)
	self:rotate(turn)
	self:scale(rx, ry)
	self:arc(0, 0, 1, from, to)
	self:restore()
end
function Canvas.roundRect(self: any, x: number, y: number, w: number, h: number, radius: number)
	local r = min(radius, abs(w) / 2, abs(h) / 2)
	self:moveTo(x + r, y)
	self:lineTo(x + w - r, y)
	self:arc(x + w - r, y + r, r, -pi / 2, 0)
	self:lineTo(x + w, y + h - r)
	self:arc(x + w - r, y + h - r, r, 0, pi / 2)
	self:lineTo(x + r, y + h)
	self:arc(x + r, y + h - r, r, pi / 2, pi)
	self:lineTo(x, y + r)
	self:arc(x + r, y + r, r, pi, pi * 1.5)
	self:closePath()
end

function Canvas.fill(self: any)
	local shapes = {}
	for _, sub in self.path do
		if #sub >= 6 then
			table.insert(shapes, sub)
		end
	end
	if #shapes > 0 then
		fillShapes(self, shapes, parse(self.fillStyle))
	end
end
--- Keeps what is painted from here on inside the path. `restore` lets it out again.
function Canvas.clip(self: any)
	local mask = buffer.create(self.width * self.height)
	local shapes = {}
	for _, sub in self.path do
		if #sub >= 6 then
			table.insert(shapes, sub)
		end
	end
	fillShapes(self, shapes, { 0, 0, 0, 1 }, mask)
	local old = self.state.clip
	if old then
		for i = 0, self.width * self.height - 1 do
			buffer.writeu8(mask, i, floor(buffer.readu8(mask, i) * buffer.readu8(old, i) / 255))
		end
	end
	self.state.clip = mask
end
function Canvas.stroke(self: any)
	local s: State = self.state
	local color = parse(self.strokeStyle)
	-- The line is as wide on the picture as the drawing's own scale makes it.
	local half = self.lineWidth * sqrt(max(abs(s.a * s.d - s.b * s.c), 1e-12)) / 2
	for _, sub in self.path do
		local n = #sub // 2
		local closed = (sub :: any).closed
		for i = 1, if closed then n else n - 1 do
			local j = i % n + 1
			local ax, ay, bx, by = sub[i * 2 - 1], sub[i * 2], sub[j * 2 - 1], sub[j * 2]
			local dx, dy = bx - ax, by - ay
			local length = sqrt(dx * dx + dy * dy)
			if length > 1e-9 then
				dx, dy = dx / length, dy / length
				-- Each piece reaches half a width past its ends, which squares off a corner and closes a curve.
				local ex, ey = dx * min(half, length), dy * min(half, length)
				local nx, ny = -dy * half, dx * half
				fillShapes(self, { { ax - ex + nx, ay - ey + ny, bx + ex + nx, by + ey + ny, bx + ex - nx, by + ey - ny, ax - ex - nx, ay - ey - ny } }, color)
			end
		end
	end
end
function Canvas.strokeRect(self: any, x: number, y: number, w: number, h: number)
	local path = self.path
	self.path = {}
	self:rect(x, y, w, h)
	self:stroke()
	self.path = path
end

-- What the app draws that is not painted here.
--- `words`, when there is a list to write it in, takes each line of lettering in dots of this window: its middle or its
--- start, how tall it is, the most room it may take and its colour.
function Canvas.fillText(self: any, text: string, x: number, y: number, most: number?)
	local list = self.words
	if not list then
		return
	end
	local s = self.state
	local size = tonumber(string.match(self.font, "([%d.]+)px")) or 0
	local px, py = s.a * x + s.c * y + s.e, s.b * x + s.d * y + s.f
	if px < 0 or py < 0 or px > self.width or py > self.height then
		return
	end
	local k = math.sqrt(s.a * s.a + s.b * s.b)
	table.insert(list, { text = text, x = px, y = py, size = size * k, most = (most or self.canvas.width) * k, align = self.textAlign, color = parse(self.fillStyle) })
end
function Canvas.strokeText() end
function Canvas.drawImage() end
function Canvas.measureText(): any
	return { width = 0, actualBoundingBoxAscent = 0, actualBoundingBoxDescent = 0 }
end
function Canvas.quadraticCurveTo(self: any, _cx: number, _cy: number, x: number, y: number)
	self:lineTo(x, y)
end
function Canvas.bezierCurveTo(self: any, _ax: number, _ay: number, _bx: number, _by: number, x: number, y: number)
	self:lineTo(x, y)
end

--- Paints one window of a picture the engine handed over. `tilesX` by `tilesY` windows make up the whole of it.
--- `pause` is called every few thousandths of a second of work, to let whatever else is going on have its turn.
function Canvas.paint(picture: any, width: number, height: number, tilesX: number, tilesY: number, i: number, j: number, pause: (() -> ())?): any
	local c = Canvas.new(width, height, width * tilesX, height * tilesY, i * width, j * height)
	c.pause = pause
	picture.draw(nil, c)
	return c
end

--- Paints one piece of a picture, `scale` dots to each of its own, and gives back the lettering that goes on it.
--- The piece is given as the app gives a sign: left, bottom, right, top, as shares of the whole, counting up.
function Canvas.piece(picture: any, cell: { number }, scale: number, pause: (() -> ())?): (any, { any })
	local whole, tall = picture.width * scale, picture.height * scale
	local width, height = math.max(1, math.round((cell[3] - cell[1]) * whole)), math.max(1, math.round((cell[4] - cell[2]) * tall))
	local c = Canvas.new(width, height, whole, tall, cell[1] * whole, (1 - cell[4]) * tall)
	local words: { any } = {}
	c.pause, c.words = pause, words
	picture.draw(nil, c)
	return c, words
end

return Canvas
