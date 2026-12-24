--!strict
--!native
--!optimize 2
-- Takes the place of functions in TypeScriptToLua's own library that differ from JavaScript, or are slow. build.ts puts
-- each one in under its `__TS__` name.
local better = {}

--- The characters of a text. An en dash is one of them, though it takes three bytes.
function better.letters(text: string): { string }
	local list = {}
	for _, code in utf8.codes(text) do
		table.insert(list, utf8.char(code))
	end
	return list
end

--- `Object.assign` and `{...a}`, which pass over what is not there.
function better.ObjectAssign(target: any, ...: any): any
	for i = 1, select("#", ...) do
		local source = (select(i, ...))
		if type(source) == "table" then
			for key, value in source do
				target[key] = value
			end
		end
	end
	return target
end

--- JavaScript keeps equal elements in order when it sorts. `table.sort` does not, and stops on an inconsistent test.
function better.ArraySort(list: { any }, compare: ((self: any, a: any, b: any) -> number)?): { any }
	local n = #list
	local before = compare
		or function(_: any, a: any, b: any): number
			if type(a) == "number" or type(b) == "number" then
				a, b = tostring(a), tostring(b)
			end
			return if a < b then -1 elseif a > b then 1 else 0
		end
	if n <= 12 then
		for i = 2, n do
			local x, j = list[i], i - 1
			while j >= 1 and before(nil, list[j], x) > 0 do
				list[j + 1] = list[j]
				j -= 1
			end
			list[j + 1] = x
		end
		return list
	end
	local from, to, width = list, table.create(n), 1
	while width < n do
		for start = 1, n, 2 * width do
			local middle, last = math.min(start + width, n + 1), math.min(start + 2 * width, n + 1)
			local a, b = start, middle
			for k = start, last - 1 do
				if a < middle and (b >= last or before(nil, from[a], from[b]) <= 0) then
					to[k] = from[a]
					a += 1
				else
					to[k] = from[b]
					b += 1
				end
			end
		end
		from, to = to, from
		width *= 2
	end
	if from ~= list then
		table.move(from, 1, n, 1, list)
	end
	return list
end

return better
