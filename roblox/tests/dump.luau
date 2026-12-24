--!strict
-- Writes a value from the compiled engine as JSON, for the tests to hold against the app's own.
local function dump(x: any, out: { string }, above: { [any]: boolean })
	local kind = type(x)
	if kind == "number" then
		table.insert(out, if x ~= x then '"NaN"' elseif math.abs(x) == math.huge then (if x > 0 then '"Infinity"' else '"-Infinity"') else string.format("%.12g", x))
	elseif kind == "string" then
		table.insert(out, '"' .. x:gsub('[%c"\\]', function(c)
			return string.format("\\u%04x", c:byte())
		end) .. '"')
	elseif kind == "boolean" then
		table.insert(out, tostring(x))
	elseif kind ~= "table" then
		table.insert(out, "null")
	elseif above[x] then
		table.insert(out, '"loop"')
	else
		above[x] = true
		if x[1] ~= nil and x.length == nil then
			for i, value in ipairs(x) do
				table.insert(out, if i == 1 then "[" else ",")
				dump(value, out, above)
			end
			table.insert(out, "]")
		else
			table.insert(out, "{")
			local first = true
			for key, value in x do
				if type(value) == "function" then
					continue
				end
				if not first then
					table.insert(out, ",")
				end
				first = false
				dump(tostring(key), out, above)
				table.insert(out, ":")
				dump(value, out, above)
			end
			table.insert(out, "}")
		end
		above[x] = nil
	end
end

return function(x: any): string
	local out: { string } = {}
	dump(x, out, {})
	return table.concat(out)
end
