--!strict
-- A small plan of the stadium with the player on it: north at the top, as on the app's own map. The outlines are drawn
-- once for each design; after that only the marker moves.
local Map = {}

type Edge = { x: number, z: number }
--- What the map shows, in metres: the stadium's outline, the edge of the stands round the pitch, and the pitch.
export type Plan = { outer: { Edge }, inner: { Edge }, long: number, wide: number }

local line, grass, accent = Color3.fromRGB(176, 182, 190), Color3.fromRGB(93, 148, 64), Color3.fromRGB(236, 120, 72)
local holder: TextButton
local face: Frame, marker: Frame, caption: TextLabel
local outer: Path2D, inner: Path2D, pitch: Frame, half: Frame
local reach = 100
local folded, hidden = false, false
local size = 128

--- Where a place in the stadium is on the map, as shares of its width and height.
local function spot(x: number, z: number): (number, number)
	return 0.5 - z / reach / 2, 0.5 + x / reach / 2
end

local function ring(path: Path2D, edge: { Edge })
	local points = table.create(#edge)
	for i, p in edge do
		local u, v = spot(p.x, p.z)
		points[i] = Path2DControlPoint.new(UDim2.fromScale(u, v))
	end
	path:SetControlPoints(points)
end

local function lay()
	holder.Visible = not hidden
	face.Visible = not folded
	holder.Text = if folded then "Map" else ""
	holder.Size = if folded then UDim2.fromOffset(64, 40) else UDim2.fromOffset(size, size)
	caption.Visible = not folded and caption.Text ~= ""
end

local function stroke(parent: Instance, color: Color3, thickness: number): Path2D
	local path = Instance.new("Path2D")
	path.Color3 = color
	path.Thickness = thickness
	path.Closed = true
	path.Parent = parent
	return path
end
local function block(parent: Instance, color: Color3): Frame
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	f.BackgroundColor3 = color
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.Position = UDim2.fromScale(0.5, 0.5)
	f.Parent = parent
	return f
end
local function round(of: GuiObject, by: UDim)
	local corner = Instance.new("UICorner")
	corner.CornerRadius = by
	corner.Parent = of
end

--- Makes the map, which stays empty until there is a stadium to show. A tap on it folds it away and brings it back.
function Map.start(gui: ScreenGui, dark: Color3, ink: Color3, font: Font)
	holder = Instance.new("TextButton")
	holder.Name = "Map"
	holder.AnchorPoint = Vector2.new(1, 0)
	holder.BackgroundColor3 = dark
	holder.BackgroundTransparency = 0.25
	holder.AutoButtonColor = false
	holder.TextColor3 = ink
	holder.TextSize = 16
	holder.FontFace = font
	holder.Text = ""
	round(holder, UDim.new(0, 12))
	holder.Activated:Connect(Map.fold)
	face = Instance.new("Frame")
	face.BackgroundTransparency = 1
	face.Size = UDim2.new(1, -16, 1, -16)
	face.Position = UDim2.fromOffset(8, 8)
	face.Parent = holder
	pitch = block(face, grass)
	round(pitch, UDim.new(0, 2))
	half = block(pitch, ink)
	half.BackgroundTransparency = 0.3
	half.Size = UDim2.new(0, 1, 1, 0)
	outer, inner = stroke(face, line, 2), stroke(face, grass, 1.5)
	marker = block(face, accent)
	marker.BackgroundTransparency = 1
	marker.Size = UDim2.fromOffset(0, 0)
	-- A beam that widens nowhere but fades out, to show which way the player looks.
	local beam = block(marker, accent)
	beam.AnchorPoint = Vector2.new(0.5, 1)
	beam.Size = UDim2.fromOffset(14, 30)
	local fade = Instance.new("UIGradient")
	fade.Rotation = 90
	fade.Transparency = NumberSequence.new(1, 0.25)
	fade.Parent = beam
	local dot = block(marker, accent)
	dot.Size = UDim2.fromOffset(10, 10)
	round(dot, UDim.new(0.5, 0))
	local edge = Instance.new("UIStroke")
	edge.Color = ink
	edge.Thickness = 1.5
	edge.Parent = dot
	caption = Instance.new("TextLabel")
	caption.BackgroundColor3 = dark
	caption.BackgroundTransparency = 0.25
	caption.AnchorPoint = Vector2.new(1, 0)
	caption.AutomaticSize = Enum.AutomaticSize.XY
	caption.TextColor3 = ink
	caption.TextSize = 14
	caption.FontFace = font
	caption.Text = ""
	round(caption, UDim.new(0, 8))
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft, pad.PaddingRight, pad.PaddingTop, pad.PaddingBottom = UDim.new(0, 10), UDim.new(0, 10), UDim.new(0, 5), UDim.new(0, 5)
	pad.Parent = caption
	caption.Parent = holder
	lay()
	holder.Parent = gui
end

function Map.show(plan: Plan)
	reach = 1
	for _, p in plan.outer do
		reach = math.max(reach, math.abs(p.x), math.abs(p.z))
	end
	reach *= 1.04
	ring(outer, plan.outer)
	ring(inner, plan.inner)
	-- The pitch runs from west to east, which is across the map.
	pitch.Size = UDim2.fromScale(plan.long / reach / 2, plan.wide / reach / 2)
end

--- Puts the player on the map: where they are in metres, the way they look, and the name of the room they are in.
function Map.at(x: number, z: number, lookX: number, lookZ: number, room: string?)
	if folded or hidden then
		return
	end
	-- Someone beyond the edge is shown on it.
	local most = reach * 0.97
	local k = math.min(1, most / math.max(1, math.abs(x), math.abs(z)))
	marker.Position = UDim2.fromScale(spot(x * k, z * k))
	if math.abs(lookX) + math.abs(lookZ) > 1e-3 then
		marker.Rotation = math.deg(math.atan2(-lookZ, -lookX))
	end
	local words = room or ""
	if caption.Text ~= words then
		caption.Text = words
		caption.Visible = words ~= ""
	end
end

function Map.fold()
	folded = not folded
	lay()
end

--- Out of the way while a menu is open over it.
function Map.hide(on: boolean)
	hidden = on
	lay()
end

--- `below` puts the room's name under the map. Otherwise it is beside it, clear of a phone's jump button.
function Map.place(position: UDim2, wide: number, below: boolean)
	size = wide
	holder.Position = position
	caption.Position = if below then UDim2.new(1, 0, 1, 6) else UDim2.fromOffset(-6, 0)
	lay()
end

return Map
