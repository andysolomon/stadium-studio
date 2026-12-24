--!strict
-- Draws the stadium on this player's device. The whole of it appears first in outline, nearest pieces first, and then
-- each piece is drawn again in full as the camera comes near it. When the design changes, only the pieces that came
-- out differently are made again.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local root = ReplicatedStorage:WaitForChild("Stadium")
local Scale = require(root.shared.Scale)
local Venue = require(root.shared.Venue)
local Mesher = require(script.Parent.Mesher)

local Builder = {}

local K = Scale.metre
type Piece = { mark: number, full: boolean, parts: { Instance }, lamps: { any }, triangles: number }
export type Lamp = { at: Vector3, reach: number, power: number, color: Color3 }

local view = Instance.new("Folder")
view.Name = "StadiumView"
view.Parent = workspace
Builder.view = view

local design: any, layout: any
local outline: { Venue.Job }, full: { Venue.Job } = {}, {}
local pieces: { [string]: Piece } = {}
local generation = 0
--- Pieces of this design still to be drawn for the first time, as places in `outline`.
local fresh: { number } = {}
--- A part with a picture, as the pieces it is shown in, each with its own image. Set from Pictures.
Builder.picture = nil :: ((part: any, p: any) -> { { part: any, picture: Content } }?)?
--- A number that changes when the pictures of a drawing would. Set from Pictures.
Builder.stamp = nil :: ((parts: { any }, p: any) -> number)?
--- Called with the meshes of a part once they are in the world, to hang lettering and the like on them.
Builder.dressed = nil :: ((part: any, meshes: { MeshPart }, p: any, l: any) -> { Instance })?
--- How much there is and how far along it is: pieces drawn, pieces in all, triangles shown.
Builder.progress = { done = 0, total = 0, triangles = 0, full = 0 }
Builder.lamps = {} :: { Lamp }
Builder.failed = nil :: string?

--- How near the camera must come, in metres, for a piece to be drawn in full. A phone draws less.
local function near(job: Venue.Job): number
	local small = UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
	local k = if small then 0.45 else 1
	if job.rooms then
		return 70 * k
	elseif job.name == "seats" or job.name == "crowd" then
		return 85 * k
	end
	return 170 * k
end

--- How far a piece is from a place, in metres.
local function distance(job: Venue.Job, from: Vector3): number
	local best = math.huge
	for _, spot in job.line do
		best = math.min(best, (Vector3.new(spot.x, spot.y, spot.z) - from).Magnitude)
	end
	-- Pieces with no place of their own (the pitch, the lights) are as far as the middle is.
	return if #job.line == 0 then from.Magnitude else best
end

local function gather()
	local lamps: { Lamp } = {}
	local triangles, fullCount = 0, 0
	for _, piece in pieces do
		triangles += piece.triangles
		if piece.full then
			fullCount += 1
		end
		for _, lamp in piece.lamps do
			table.insert(lamps, lamp)
		end
	end
	Builder.lamps = lamps
	Builder.progress.triangles = triangles
	Builder.progress.full = fullCount
end

--- Draws one piece and puts it in place of what was there. Yields while its meshes are made.
local function make(job: Venue.Job, wholly: boolean, mark: number?, drawn: { any }?): boolean
	local mine = generation
	local parts = drawn or job.draw(not wholly)
	local made: { Instance } = {}
	local lamps: { any } = {}
	local waiting = 0
	local broken: string? = nil
	for _, part in parts do
		if part.geometry.panels == 0 then
			continue
		end
		waiting += 1
		task.spawn(function()
			local ok, result = pcall(function()
				local tiles = if Builder.picture then Builder.picture(part, design) else nil
				local meshes: { MeshPart } = {}
				if tiles then
					for _, tile in tiles do
						for _, mesh in Mesher.build(tile.part, design, tile.picture) do
							table.insert(meshes, mesh)
						end
					end
				else
					meshes = Mesher.build(part, design, nil)
				end
				for _, mesh in meshes do
					table.insert(made, mesh)
				end
				if Builder.dressed then
					for _, extra in Builder.dressed(part, meshes, design, layout) do
						table.insert(made, extra)
					end
				end
			end)
			if not ok then
				broken = tostring(result)
			end
			waiting -= 1
		end)
		local found = part.geometry.lamps
		if found and found.lamps then
			for _, lamp in found.lamps do
				table.insert(lamps, {
					at = Vector3.new(lamp.x, lamp.y, lamp.z) * K,
					reach = lamp.reach,
					power = lamp.power,
					color = Color3.new(math.clamp(lamp.tone.r ^ 0.45, 0, 1), math.clamp(lamp.tone.g ^ 0.45, 0, 1), math.clamp(lamp.tone.b ^ 0.45, 0, 1)),
				})
			end
		end
	end
	while waiting > 0 do
		task.wait()
	end
	if broken then
		Builder.failed = broken
	end
	if generation ~= mine and not pieces[job.key] then
		-- The design changed while this was drawn, and the piece is no longer part of it.
		for _, instance in made do
			instance:Destroy()
		end
		return false
	end
	local old = pieces[job.key]
	for _, instance in made do
		instance.Parent = view
	end
	if old then
		for _, instance in old.parts do
			instance:Destroy()
		end
	end
	pieces[job.key] = { mark = mark or (if old then old.mark else 0), full = wholly, parts = made, lamps = lamps, triangles = Mesher.triangles(parts) }
	gather()
	return true
end

--- Shows a design. What is already drawn stays until the piece that takes its place is ready.
function Builder.show(p: any)
	generation += 1
	design = p
	layout = Venue.solve(p)
	outline = Venue.jobs(p, layout, 0)
	full = Venue.jobs(p, layout, 1)
	local wanted: { [string]: boolean } = {}
	fresh = {}
	for i, job in outline do
		wanted[job.key] = true
		table.insert(fresh, i)
	end
	for key, piece in pieces do
		if not wanted[key] then
			for _, instance in piece.parts do
				instance:Destroy()
			end
			pieces[key] = nil
		end
	end
	Builder.progress.done, Builder.progress.total = 0, #outline
	gather()
	return layout
end

function Builder.layout(): any
	return layout
end

--- Where the camera is, in metres.
local function eye(): Vector3
	local camera = workspace.CurrentCamera
	return if camera then camera.CFrame.Position / K else Vector3.zero
end

local function step(): boolean
	local from = eye()
	if #fresh > 0 then
		-- The nearest piece not yet looked at since the design changed.
		local best, at = 1, math.huge
		for i, index in fresh do
			local d = distance(outline[index], from)
			if d < at then
				best, at = i, d
			end
		end
		local index = table.remove(fresh, best) :: number
		local job = outline[index]
		local mine = generation
		local drawn = job.draw(true)
		local mark = Mesher.mark(drawn) + (if Builder.stamp then Builder.stamp(drawn, design) else 0)
		local old = pieces[job.key]
		if not old or old.mark ~= mark then
			make(job, false, mark, drawn)
		end
		if generation == mine then
			Builder.progress.done += 1
		end
		return true
	end
	-- Then the nearest piece that is close enough to be drawn in full, and is not.
	local best: number?, at = nil, math.huge
	for i, job in outline do
		local piece = pieces[job.key]
		if piece and not piece.full then
			local d = distance(job, from)
			if d < near(job) and d < at then
				best, at = i, d
			end
		end
	end
	if best then
		make(full[best], true)
		return true
	end
	return false
end

--- Starts the drawing. It goes on for as long as the game does.
function Builder.start()
	task.spawn(function()
		while true do
			local ok, worked = pcall(step)
			if not ok then
				Builder.failed = tostring(worked)
				warn("Stadium Studio: " .. tostring(worked))
				task.wait(1)
			elseif worked then
				RunService.Heartbeat:Wait()
			else
				task.wait(0.25)
			end
		end
	end)
end

return Builder
