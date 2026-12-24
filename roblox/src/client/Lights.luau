--!strict
-- Hangs real lights where the engine put lamps. A concourse has hundreds, so only the ones round the player are lit,
-- and they move with them.
local RunService = game:GetService("RunService")

local Lights = {}

local most = 18
local holder = Instance.new("Part")
holder.Name = "StadiumLights"
holder.Anchored = true
holder.Transparency = 1
holder.CanCollide = false
holder.CanQuery = false
holder.CanTouch = false
holder.Size = Vector3.one
local pool: { { at: Attachment, light: PointLight } } = {}

--- Starts lighting the lamps `lamps()` gives, nearest the camera first.
function Lights.start(lamps: () -> { any })
	holder.Parent = workspace
	for i = 1, most do
		local at = Instance.new("Attachment")
		at.Parent = holder
		local light = Instance.new("PointLight")
		light.Enabled = false
		light.Shadows = i <= 4
		light.Parent = at
		pool[i] = { at = at, light = light }
	end
	local waited = 0
	RunService.Heartbeat:Connect(function(dt: number)
		waited += dt
		if waited < 0.4 then
			return
		end
		waited = 0
		local camera = workspace.CurrentCamera
		if not camera then
			return
		end
		local from = camera.Focus.Position
		local near: { { lamp: any, far: number } } = {}
		for _, lamp in lamps() do
			local far = (lamp.at - from).Magnitude
			if far < 170 then
				table.insert(near, { lamp = lamp, far = far })
			end
		end
		table.sort(near, function(a, b)
			return a.far < b.far
		end)
		for i, slot in pool do
			local found = near[i]
			if found then
				slot.at.WorldPosition = found.lamp.at
				slot.light.Range = math.clamp(found.lamp.reach * 3.57, 12, 60)
				slot.light.Brightness = math.clamp(found.lamp.power * 0.3, 0.15, 0.9)
				slot.light.Color = found.lamp.color
				slot.light.Enabled = true
			else
				slot.light.Enabled = false
			end
		end
	end)
end

return Lights
