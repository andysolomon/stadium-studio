--!strict
--!native
--!optimize 2
-- Turns what the engine drew into meshes Roblox can show. The engine hands over flat panels, each with its own colour;
-- a mesh here holds at most 20,000 triangles, so a large surface becomes several.
local AssetService = game:GetService("AssetService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Scale = require(root.shared.Scale)
local three = require(root.studio.three)
local Finish = require(script.Parent.Finish)

local Mesher = {}

local K = Scale.metre
local read = buffer.readf32
--- Panels to a mesh: two triangles and four corners each, under Roblox's 20,000 and 60,000.
Mesher.most = 9000

-- A device allows only so much memory for meshes that are still being edited, so few are in hand at a time: each is
-- handed over to the place and let go before the next is begun.
local inHand, atOnce = 0, 3
local function blank(): EditableMesh
	while inHand >= atOnce do
		task.wait()
	end
	inHand += 1
	for _ = 1, 600 do
		local ok, mesh = pcall(function()
			return AssetService:CreateEditableMesh()
		end)
		if ok and mesh then
			return mesh
		end
		task.wait(0.1)
	end
	inHand -= 1
	error("This device has no memory left to draw with.", 0)
end

--- Whether this place may make meshes at all. A published game may not until its owner allows it.
function Mesher.allowed(): (boolean, string?)
	local ok, result = pcall(function()
		local mesh = AssetService:CreateEditableMesh()
		if mesh then
			mesh:Destroy()
		end
	end)
	return ok, if ok then nil else tostring(result)
end

--- A number that changes when a drawing does: how much of it there is, and a sample of where and what colour.
function Mesher.mark(parts: { any }): number
	local sum = #parts
	for _, part in parts do
		local g = part.geometry
		sum = (sum * 131 + g.panels) % 2147483647
		for k = 0, g.panels - 1, 5 do
			local paint = g.paints[k + 1]
			sum = (sum * 31 + (read(g.data, k * 80) + read(g.data, k * 80 + 28)) * 1000 + paint.r * 9973 + paint.b * 7919) % 2147483647
		end
	end
	return sum
end

--- How many triangles a drawing comes to.
function Mesher.triangles(parts: { any }): number
	local n = 0
	for _, part in parts do
		n += part.geometry.panels * 2
	end
	return n
end

local function channel(c: number): number
	return math.clamp(three.toScreen(math.max(0, c)), 0, 1)
end

--- A colour of the app's as Roblox should be given it. Roblox's sun turns anything near white into glare, where the
--- app's lighting eases off at the top, so the lightest colours are brought down and the rest left as they are.
local function shown(paint: any, glowing: boolean): Color3
	local r, g, b = channel(paint.r), channel(paint.g), channel(paint.b)
	local top = math.max(r, g, b)
	if glowing then
		-- What glows is shown brighter than it is painted, and a strong colour runs off the top: amber comes out as
		-- yellow. So a strong one is given darker and paler, and near white is left alone.
		local strong = if top > 0 then math.min(1, (1 - math.min(r, g, b) / top) / 0.6) else 0
		local function glow(c: number): number
			return top * (1 - 0.42 * strong) * (c / math.max(top, 1e-6)) ^ (1 - 0.55 * strong)
		end
		return Color3.new(glow(r), glow(g), glow(b))
	end
	local k = 1 - 0.24 * top ^ 2
	return Color3.new(r * k, g * k, b * k)
end

--- The meshes of one part of the drawing, not yet in the world. Yields while Roblox makes them.
--- `picture` is an image to show on it, where its panels say which piece of the image each takes.
function Mesher.build(part: any, p: any, picture: Content?): { MeshPart }
	local g = part.geometry
	local look = Finish.of(part, p)
	local made: { MeshPart } = {}
	for first = 0, g.panels - 1, Mesher.most do
		local last = math.min(g.panels, first + Mesher.most) - 1
		-- A mesh sits about its own middle, so that what is far from the pitch is as exact as what is on it.
		local x0, y0, z0, x1, y1, z1 = math.huge, math.huge, math.huge, -math.huge, -math.huge, -math.huge
		for k = first, last do
			local at = k * 80
			for corner = 0, 3 do
				local x, y, z = read(g.data, at + corner * 12), read(g.data, at + corner * 12 + 4), read(g.data, at + corner * 12 + 8)
				x0, y0, z0, x1, y1, z1 = math.min(x0, x), math.min(y0, y), math.min(z0, z), math.max(x1, x), math.max(y1, y), math.max(z1, z)
			end
		end
		local mx, my, mz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
		local mesh = blank()
		local colors: { [any]: number } = {}
		for k = first, last do
			local at = k * 80
			local corners = read(g.data, at + 76)
			local paint = g.paints[k + 1]
			local color = colors[paint]
			if not color then
				-- A picture brings its own colours.
				color = mesh:AddColor(if picture then Color3.new(1, 1, 1) else shown(paint, look.material == Enum.Material.Neon), 1)
				colors[paint] = color
			end
			local a = mesh:AddVertex(Vector3.new((read(g.data, at) - mx) * K, (read(g.data, at + 4) - my) * K, (read(g.data, at + 8) - mz) * K))
			local b = mesh:AddVertex(Vector3.new((read(g.data, at + 12) - mx) * K, (read(g.data, at + 16) - my) * K, (read(g.data, at + 20) - mz) * K))
			local c = mesh:AddVertex(Vector3.new((read(g.data, at + 24) - mx) * K, (read(g.data, at + 28) - my) * K, (read(g.data, at + 32) - mz) * K))
			local one = mesh:AddTriangle(a, b, c)
			mesh:SetFaceColors(one, { color, color, color })
			local d, two
			if corners == 4 then
				d = mesh:AddVertex(Vector3.new((read(g.data, at + 36) - mx) * K, (read(g.data, at + 40) - my) * K, (read(g.data, at + 44) - mz) * K))
				two = mesh:AddTriangle(a, c, d)
				mesh:SetFaceColors(two, { color, color, color })
			end
			if picture then
				-- The app's pictures have their first row at the top, as Roblox's do, but count upward on a surface.
				local u0, v0, u1, v1 = read(g.data, at + 60), 1 - read(g.data, at + 64), read(g.data, at + 68), 1 - read(g.data, at + 72)
				local ua, ub, uc = mesh:AddUV(Vector2.new(u0, v0)), mesh:AddUV(Vector2.new(u1, v0)), mesh:AddUV(Vector2.new(u1, v1))
				mesh:SetFaceUVs(one, { ua, ub, uc })
				if two then
					mesh:SetFaceUVs(two, { ua, uc, mesh:AddUV(Vector2.new(u0, v1)) })
				end
			end
		end
		local options = { CollisionFidelity = Enum.CollisionFidelity.Box, RenderFidelity = Enum.RenderFidelity.Precise }
		local meshPart: MeshPart
		-- Kept by the place and not by this script, a mesh takes none of the memory a device allows for ones being edited.
		local ok, result, content = pcall(function()
			return AssetService:CreateDataModelContentAsync(Content.fromObject(mesh))
		end)
		local done, problem = pcall(function()
			if ok and result == Enum.CreateContentResult.Success then
				meshPart = AssetService:CreateMeshPartAsync(content, options)
				mesh:Destroy()
			else
				meshPart = AssetService:CreateMeshPartAsync(Content.fromObject(mesh), options)
			end
		end)
		inHand -= 1
		if not done then
			mesh:Destroy()
			error(problem, 0)
		end
		meshPart.Name = part.name
		meshPart.Anchored = true
		meshPart.CanCollide = false
		meshPart.CanQuery = false
		meshPart.CanTouch = false
		meshPart.DoubleSided = true
		meshPart.Material = look.material
		meshPart.Transparency = look.transparency
		meshPart.Reflectance = look.reflectance
		meshPart.CastShadow = look.cast
		meshPart.Color = Color3.new(1, 1, 1)
		meshPart.Position = Vector3.new(mx, my, mz) * K
		if picture then
			meshPart.TextureContent = picture
		end
		table.insert(made, meshPart)
	end
	return made
end

return Mesher
