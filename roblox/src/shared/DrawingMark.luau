--!strict
--!native
--!optimize 2
-- A changed landing or door may affect just one panel, or just its Y
-- coordinates. Include every corner, UV, paint and native inscription.
local word = buffer.readu32
local function fold(n: number, v: number): number
	return (n * 65599 + v) % 4294967291
end
local function letters(n: number, text: string): number
	for i = 1, #text do
		n = fold(n, string.byte(text, i))
	end
	return n
end

return function(parts: { any }): number
	local sum = #parts
	for _, part in parts do
		local g = part.geometry
		sum = letters(letters(fold(sum, g.panels), part.name), part.finish)
		for k = 0, g.panels - 1 do
			local at = k * 80
			-- The normal is derived from the corners.
			for offset = at, at + 44, 4 do
				sum = fold(sum, word(g.data, offset))
			end
			for offset = at + 60, at + 76, 4 do
				sum = fold(sum, word(g.data, offset))
			end
			local paint = g.paints[k + 1]
			sum = fold(sum, math.round(paint.r * 65535))
			sum = fold(sum, math.round(paint.g * 65535))
			sum = fold(sum, math.round(paint.b * 65535))
		end
		if part.labels then
			for _, sign in part.labels do
				sum = letters(fold(sum, #sign.text), sign.text)
				sum = fold(sum, if sign.exit then 1 else 0)
				sum = fold(sum, math.round(sign.height * 10000))
				for _, point in { sign.left, sign.right } do
					sum = fold(sum, math.round(point.x * 10000))
					sum = fold(sum, math.round(point.y * 10000))
					sum = fold(sum, math.round(point.z * 10000))
				end
			end
		end
	end
	return sum
end
