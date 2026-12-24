--!strict
-- src/geometry/canvas.ts, written by hand. Nothing is painted here: the game paints a picture when a surface that shows
-- it is about to be seen, a little each frame. See client/Pictures.
export type Picture = { width: number, height: number, draw: (self: any, c: any) -> () }

local canvas = {}

function canvas.paintCanvas(_: any, width: number, height: number, draw: (self: any, c: any) -> ()): Picture
	return { width = math.ceil(width), height = math.ceil(height), draw = draw }
end

return canvas
