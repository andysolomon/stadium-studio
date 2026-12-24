--!strict
-- The stadium everyone in a server shares: which venues there are to choose from, and the changes a player may make to
-- one. Every change is checked by the web app's own rules before it is kept, so a design made here opens there and a
-- design saved there, dropped in the `designs` folder, opens here.
local presets = require("../studio/model/presets")
local project = require("../studio/model/project")

local Designs = {}

export type Choice = { name: string, about: string, capacity: number? }
export type Edit = { kind: "venue", index: number } | { kind: "set", path: { string }, value: any } | { kind: "tiers", count: number } | { kind: "rows", tier: number, by: number }

local function without(list: { string }, ...: string): { string }
	local gone, out = { ... }, {}
	for _, x in list do
		if not table.find(gone, x) then
			table.insert(out, x)
		end
	end
	return out
end
local function names(map: { [string]: any }): { string }
	local out = {}
	for name in map do
		table.insert(out, name)
	end
	table.sort(out)
	return out
end

--- What can be set outright, by where it is in a design: a list of choices, "color", "flag", or the least and most of a number.
local settable: { [string]: any } = {
	["roof.kind"] = without(project.roofTypes, "Surveyed", "Freeform"),
	["roof.opacity"] = { 0.1, 1 },
	["roof.color"] = "color",
	["facade.style"] = project.facadeStyles,
	["facade.color"] = "color",
	["facade.accent"] = "color",
	["structure.style"] = project.frameTypes,
	["structure.concrete"] = "color",
	["layout.shape"] = without(project.shapes, "Custom", "Surveyed", "Freeform"),
	["sport.kind"] = names(project.sports),
	["sport.color"] = "color",
	["sport.stripes"] = "flag",
	["seating.style"] = project.seatStyles,
	["seating.pattern.kind"] = without(project.patternTypes, "Lettering", "Image"),
	["seating.pattern.primary"] = "color",
	["seating.pattern.secondary"] = "color",
	["equipment.brand"] = "color",
	["equipment.board"] = { "None", "End board", "Corner", "Center hung", "Cylinder", "Halo", "Traditional", "Freestanding" },
	["equipment.lights"] = "flag",
	["equipment.flags"] = "flag",
	["lighting.preset"] = project.lights,
	["crowd.enabled"] = "flag",
	["crowd.attendance"] = { 0, 1 },
}
Designs.settable = settable

--- A copy that shares nothing with what it was made from.
local function copy(x: any): any
	if type(x) ~= "table" then
		return x
	end
	local out = table.clone(x)
	for key, value in out do
		out[key] = copy(value)
	end
	return out
end
Designs.copy = copy

--- The venues that come with the game, and then the designs in the `designs` folder.
function Designs.choices(own: { any }?): { Choice }
	local list: { Choice } = {}
	for _, recipe in presets.templates do
		table.insert(list, { name = recipe.name, about = recipe.subtitle, capacity = recipe.target })
	end
	for _, design in own or {} do
		table.insert(list, { name = tostring(design.name), about = "Made in Stadium Studio" })
	end
	return list
end

--- The design a choice stands for. Raises what is wrong with a design from the folder, if anything is.
function Designs.open(index: number, own: { any }?): any
	local count = #presets.templates
	if index <= count then
		return presets.makePreset(nil, index - 1)
	end
	local design = (own or {})[index - count]
	assert(design, "There is no such venue.")
	return Designs.checked(copy(design))
end

--- The design as the web app's rules read it. Raises a plain sentence where it breaks one.
function Designs.checked(design: any): any
	local ok, result = pcall(project.readProject, nil, design)
	if not ok then
		error(if type(result) == "table" then tostring(result.message) else tostring(result), 0)
	end
	return result
end

local function allowed(rule: any, value: any): boolean
	if rule == "color" then
		return type(value) == "string" and value:match("^#%x%x%x%x%x%x$") ~= nil
	elseif rule == "flag" then
		return type(value) == "boolean"
	elseif type(rule[1]) == "number" then
		return type(value) == "number" and value == value and value >= rule[1] and value <= rule[2]
	end
	return type(value) == "string" and table.find(rule, value) ~= nil
end

--- A design with one change made to it. The design given is left as it was. Raises a plain sentence where the change
--- is not one a player may make, or the result breaks the app's rules.
function Designs.apply(design: any, edit: Edit, own: { any }?): any
	if type(edit) ~= "table" then
		error("That is not a change.", 0)
	end
	if edit.kind == "venue" then
		if type(edit.index) ~= "number" or edit.index % 1 ~= 0 or edit.index < 1 or edit.index > #Designs.choices(own) then
			error("There is no such venue.", 0)
		end
		return Designs.open(edit.index, own)
	end
	local p = copy(design)
	if edit.kind == "set" then
		if type(edit.path) ~= "table" or #edit.path > 4 then
			error("That cannot be changed here.", 0)
		end
		for _, key in edit.path do
			if type(key) ~= "string" then
				error("That cannot be changed here.", 0)
			end
		end
		local where = table.concat(edit.path, ".")
		local rule = settable[where]
		if not rule or not allowed(rule, edit.value) then
			error("That cannot be changed here.", 0)
		end
		if where == "sport.kind" then
			presets.setSport(nil, p, edit.value, true)
		elseif where == "layout.shape" then
			p.layout.survey, p.layout.form = nil, nil
			presets.setShape(nil, p, edit.value)
		else
			local at = p
			for i = 1, #edit.path - 1 do
				at = at[edit.path[i]]
			end
			at[edit.path[#edit.path]] = edit.value
		end
	elseif edit.kind == "tiers" then
		if type(edit.count) ~= "number" or edit.count % 1 ~= 0 or edit.count < 1 or edit.count > 4 then
			error("A stand has one to four tiers.", 0)
		end
		for _, side in project.sides do
			presets.setTierCount(nil, p.stands[side], edit.count)
		end
	elseif edit.kind == "rows" then
		if type(edit.tier) ~= "number" or type(edit.by) ~= "number" or edit.by % 1 ~= 0 or math.abs(edit.by) > 10 then
			error("That cannot be changed here.", 0)
		end
		local changed = false
		for _, side in project.sides do
			local tier = p.stands[side].tiers[edit.tier]
			if tier and not tier.locked and not p.stands[side].locked then
				tier.rows = math.clamp(tier.rows + edit.by, 1, 100)
				tier.landing = math.min(tier.landing, tier.rows)
				tier.portalRow = math.clamp(tier.portalRow, 1, tier.rows)
				changed = true
			end
		end
		if not changed then
			error("This venue has no such tier to change.", 0)
		end
		p.layout.mode = "Geometry"
	else
		error("That is not a change.", 0)
	end
	return Designs.checked(p)
end

return Designs
