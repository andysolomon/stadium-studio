--!strict
-- Server entry point: checks the place settings, builds the arena, puts
-- players on teams, gives each player a kick input, and starts the
-- simulation.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Teams = game:GetService("Teams")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Simulation = require(Shared.Simulation)
local ArenaBuilder = require(script.Parent.ArenaBuilder)

local BLUE = BrickColor.new("Bright blue")
local ORANGE = BrickColor.new("Bright orange")

-- Place settings -----------------------------------------------------------

if workspace.AuthorityMode ~= Enum.AuthorityMode.Server then
	error(
		"This prototype needs Server Authority. In Studio, select Workspace and set AuthorityMode to Server, "
			.. "then set PhysicsSteppingMethod to Fixed. See README.md.",
		0
	)
end

-- PhysicsSteppingMethod may not be readable from scripts, so this check is
-- best effort and stays silent if the read fails.
local steppingReadable, stepping = pcall(function()
	return (workspace :: any).PhysicsSteppingMethod
end)
if steppingReadable and stepping ~= Enum.PhysicsSteppingMethod.Fixed then
	warn("Workspace.PhysicsSteppingMethod is not Fixed. Fast shots may pass through walls. See README.md.")
end

workspace.Gravity = Config.Gravity

-- Teams --------------------------------------------------------------------

local function createTeam(name: string, color: BrickColor): Team
	local team = Instance.new("Team")
	team.Name = name
	team.TeamColor = color
	-- Players are placed by assignTeam below, to keep the sides even.
	team.AutoAssignable = false
	team.Parent = Teams
	return team
end

local blueTeam = createTeam("Blue", BLUE)
local orangeTeam = createTeam("Orange", ORANGE)

local function assignTeam(player: Player)
	local blueCount = #blueTeam:GetPlayers()
	local orangeCount = #orangeTeam:GetPlayers()
	player.Neutral = false
	player.Team = if blueCount <= orangeCount then blueTeam else orangeTeam
end

local function sideOf(player: Player): number
	return if player.Team == orangeTeam then 1 else -1
end

-- The lowest kick-off slot not used by a team-mate.
local function freeSlot(player: Player, side: number): number
	local used: { [number]: boolean } = {}
	for _, other in Players:GetPlayers() do
		if other ~= player then
			local entry = Simulation.getPlayer(other.UserId)
			if entry and entry.side == side then
				used[entry.slot] = true
			end
		end
	end
	local slot = 1
	while used[slot] do
		slot += 1
	end
	return slot
end

-- Input --------------------------------------------------------------------

local function addBinding(action: InputAction, name: string, keyCode: Enum.KeyCode?): InputBinding
	local binding = Instance.new("InputBinding")
	binding.Name = name
	if keyCode then
		binding.KeyCode = keyCode
	end
	binding.Parent = action
	return binding
end

-- Server Authority reads input through InputActions, and an InputContext has
-- to sit under the Player that owns it.
local function createInputs(player: Player): InputAction
	local folder = Instance.new("Folder")
	folder.Name = "Inputs"

	local context = Instance.new("InputContext")
	context.Name = "Play"
	context.Parent = folder

	local kick = Instance.new("InputAction")
	kick.Name = "Kick"
	kick.Type = Enum.InputActionType.Bool
	kick.Parent = context

	addBinding(kick, "Keyboard", Enum.KeyCode.F)
	addBinding(kick, "Mouse", Enum.KeyCode.MouseLeftButton)
	addBinding(kick, "GamepadFace", Enum.KeyCode.ButtonX)
	addBinding(kick, "GamepadTrigger", Enum.KeyCode.ButtonR2)
	-- The device's own HUD script points this one at its on-screen button.
	addBinding(kick, "Touch", nil)

	folder.Parent = player
	return kick
end

-- Players ------------------------------------------------------------------

local kickActions: { [Player]: InputAction } = {}

local function onCharacterAdded(player: Player, character: Model)
	local root = character:WaitForChild("HumanoidRootPart") :: BasePart
	local humanoid = character:WaitForChild("Humanoid") :: Humanoid
	local kick = kickActions[player]
	if not kick or character.Parent == nil then
		return
	end

	humanoid.UseJumpPower = false
	humanoid.JumpHeight = Config.Character.JumpHeight
	humanoid.WalkSpeed = Config.Character.WalkSpeed

	-- Team colour, since every avatar looks different.
	local teamColor = if player.Team then player.Team.TeamColor.Color else Color3.new(1, 1, 1)
	local highlight = Instance.new("Highlight")
	highlight.Name = "TeamHighlight"
	highlight.FillColor = teamColor
	highlight.FillTransparency = 0.55
	highlight.OutlineColor = teamColor
	highlight.DepthMode = Enum.HighlightDepthMode.Occluded
	highlight.Parent = character

	local side = sideOf(player)
	Simulation.setPlayer(player.UserId, {
		userId = player.UserId,
		side = side,
		slot = freeSlot(player, side),
		root = root,
		kick = kick,
	})
end

local function onPlayerAdded(player: Player)
	assignTeam(player)
	kickActions[player] = createInputs(player)

	player.CharacterAdded:Connect(function(character)
		onCharacterAdded(player, character)
	end)
	player.CharacterRemoving:Connect(function()
		Simulation.setPlayer(player.UserId, nil)
	end)
	if player.Character then
		onCharacterAdded(player, player.Character)
	end
end

local function onPlayerRemoving(player: Player)
	Simulation.setPlayer(player.UserId, nil)
	kickActions[player] = nil
end

-- Start --------------------------------------------------------------------

local ball = ArenaBuilder.build({ blue = BLUE, orange = ORANGE })
Simulation.start(ball)

Players.PlayerAdded:Connect(onPlayerAdded)
Players.PlayerRemoving:Connect(onPlayerRemoving)
for _, player in Players:GetPlayers() do
	task.spawn(onPlayerAdded, player)
end

if Config.Debug.WallTest then
	print("[WallTest] Config.Debug.WallTest is on: the match is replaced by automatic shots at the walls.")
end
