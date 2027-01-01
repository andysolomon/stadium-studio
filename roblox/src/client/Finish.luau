--!strict
-- What each of the app's finishes is made of here. The app paints every surface a plain colour and lets its own
-- lighting do the rest; Roblox has real materials, so concrete is concrete and glass is glass.
local Finish = {}

export type Look = { material: Enum.Material, transparency: number, reflectance: number, cast: boolean }

local materials: { [string]: Enum.Material } = {
	stone = Enum.Material.Concrete,
	interior = Enum.Material.Plaster,
	metal = Enum.Material.Metal,
	glass = Enum.Material.Glass,
	facade = Enum.Material.SmoothPlastic,
	roof = Enum.Material.SmoothPlastic,
	lamp = Enum.Material.Neon,
	graphic = Enum.Material.SmoothPlastic,
	field = Enum.Material.Grass,
	fabric = Enum.Material.Fabric,
	plastic = Enum.Material.Plastic,
	asphalt = Enum.Material.Asphalt,
	plants = Enum.Material.LeafyGrass,
	window = Enum.Material.Glass,
	water = Enum.Material.Glass,
	context = Enum.Material.Concrete,
	crowd = Enum.Material.SmoothPlastic,
}
--- The patterned surfaces of the interiors, by the name the app gives each. See skinKinds in src/geometry/skins.ts.
local skins: { [string]: Enum.Material } = {
	brick = Enum.Material.Brick,
	block = Enum.Material.Brick,
	tile = Enum.Material.CeramicTiles,
	checker = Enum.Material.CeramicTiles,
	timber = Enum.Material.WoodPlanks,
	boards = Enum.Material.WoodPlanks,
	metal = Enum.Material.DiamondPlate,
	concrete = Enum.Material.Concrete,
	slab = Enum.Material.Concrete,
	polished = Enum.Material.Concrete,
	terrazzo = Enum.Material.Granite,
	paving = Enum.Material.Pavement,
	paint = Enum.Material.Plaster,
	acoustic = Enum.Material.Plaster,
}

--- How a part of the drawing is shown. `p` is the design it belongs to.
function Finish.of(part: any, p: any): Look
	local finish, layer = part.finish, part.layer
	local material = materials[finish] or Enum.Material.SmoothPlastic
	local skin = type(part.map) == "table" and part.map.skin
	if skin then
		material = skins[skin] or material
	end
	local transparency, reflectance = 0, 0
	if finish == "glass" then
		-- The app's glass is 21% there in a suite, 65% on a facade and 48% elsewhere.
		transparency = if layer == "suites" then 0.72 elseif layer == "facade" then 0.35 else 0.5
		reflectance = 0.15
	elseif finish == "window" then
		transparency = 0.2
	elseif finish == "water" then
		transparency = 0.25
		reflectance = 0.3
	elseif finish == "roof" then
		transparency = math.clamp(1 - p.roof.opacity, 0, 0.95)
	elseif finish == "facade" then
		if p.facade.metalness > 0.5 then
			material = Enum.Material.Metal
		elseif string.find(string.lower(part.name or ""), "concrete", 1, true) then
			material = Enum.Material.Concrete
		elseif string.find(string.lower(part.name or ""), "brick", 1, true) then
			material = Enum.Material.Brick
		end
		reflectance = math.clamp(p.facade.metalness * (1 - p.facade.roughness) * 0.4, 0, 0.3)
	elseif finish == "field" and p.sport.kind == "Ice hockey" then
		material = Enum.Material.Ice
	elseif finish == "field" and (p.sport.kind:sub(1, 10) == "Basketball" or p.sport.kind == "Boxing") then
		material = Enum.Material.WoodPlanks
	elseif finish == "field" and p.sport.kind == "Tennis" then
		material = Enum.Material.SmoothPlastic
	end
	-- The app's own rule for what throws a shadow.
	local cast = part.cast
	if cast == nil then
		cast = layer ~= "concourse" and layer ~= "suites"
	end
	if finish == "roof" and p.roof.opacity < 0.65 then
		cast = false
	end
	return { material = material, transparency = transparency, reflectance = reflectance, cast = cast }
end

return Finish
