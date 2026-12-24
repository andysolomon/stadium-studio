--!strict
-- The part of Effect's Schema that src/model uses. It checks a design with the app's own limits and messages, which
-- matters more here than in the app: a design may come from another player.
--
-- Every function takes a first argument it ignores, as the compiler passes one to everything it calls.
type Issue = { path: { string | number }, message: string }
type Test = (value: any) -> (boolean, string?)
type Schema = {
	read: (value: any) -> (any, Issue?),
	--- May be left out.
	loose: boolean?,
	fields: { [string]: Schema }?,
	check: (self: Schema, ...any) -> Schema,
	annotate: (self: Schema, { message: string? }) -> Schema,
	mapFields: (self: Schema, change: (self: any, fields: any) -> any) -> Schema,
}

local Schema = {}
local make: (read: (value: any) -> (any, Issue?), extra: { [string]: any }?) -> Schema

local function issue(message: string): Issue
	return { path = {}, message = message }
end

local function inside(key: string | number, found: Issue): Issue
	table.insert(found.path, 1, key)
	return found
end

local methods = {}
methods.__index = methods

function methods.check(self: Schema, ...: any): Schema
	local tests: { { test: Test, message: string? } } = { ... }
	return make(function(value)
		local result, found = self.read(value)
		if found then
			return nil, found
		end
		for _, entry in tests do
			local ok, message = entry.test(result)
			if not ok then
				return nil, issue(entry.message or message or "It is not valid.")
			end
		end
		return result
	end, { loose = self.loose, fields = self.fields })
end

function methods.annotate(self: Schema, note: { message: string? }): Schema
	return make(function(value)
		local result, found = self.read(value)
		if found and #found.path == 0 and note.message then
			found.message = note.message
		end
		return result, found
	end, { loose = self.loose, fields = self.fields })
end

function methods.mapFields(self: Schema, change: (self: any, fields: any) -> any): Schema
	return Schema.Struct(nil, change(nil, self.fields))
end

function make(read, extra)
	local schema: any = extra or {}
	schema.read = read
	return setmetatable(schema, methods) :: any
end

local function plain(kind: string, name: string): Schema
	return make(function(value)
		if type(value) ~= kind then
			return nil, issue("Expected " .. name .. ".")
		end
		return value
	end)
end

Schema.Boolean = plain("boolean", "true or false")
Schema.String = plain("string", "text")
Schema.Finite = make(function(value)
	if type(value) ~= "number" or value ~= value or math.abs(value) == math.huge then
		return nil, issue("Expected a number.")
	end
	return value
end)
Schema.Int = make(function(value)
	if type(value) ~= "number" or value % 1 ~= 0 then
		return nil, issue("Expected a whole number.")
	end
	return value
end)
Schema.Trim = make(function(value)
	if type(value) ~= "string" then
		return nil, issue("Expected text.")
	end
	return (value:match("^%s*(.-)%s*$"))
end)

function Schema.Literal(_: any, wanted: any): Schema
	return make(function(value)
		if value ~= wanted then
			return nil, issue("Expected " .. tostring(wanted) .. ".")
		end
		return value
	end)
end

function Schema.Literals(_: any, options: { string }): Schema
	return make(function(value)
		if not table.find(options, value) then
			return nil, issue("Expected one of: " .. table.concat(options, ", ") .. ".")
		end
		return value
	end)
end

function Schema.Struct(_: any, fields: { [string]: Schema }): Schema
	-- In a fixed order, so the first problem found is always the same one.
	local names = {}
	for name in fields do
		table.insert(names, name)
	end
	table.sort(names)
	return make(function(value)
		if type(value) ~= "table" then
			return nil, issue("Expected an object.")
		end
		local result = {}
		for _, name in names do
			local field, given = fields[name], value[name]
			if given == nil and field.loose then
				continue
			end
			local read, found = field.read(given)
			if found then
				if given == nil then
					found = issue("It is missing.")
				end
				return nil, inside(name, found :: Issue)
			end
			result[name] = read
		end
		return result
	end, { fields = fields })
end

function Schema.Array(_: any, item: Schema): Schema
	return make(function(value)
		if type(value) ~= "table" then
			return nil, issue("Expected a list.")
		end
		local n = #value
		local result = table.create(n)
		for key in value do
			if type(key) ~= "number" or key < 1 or key > n or key % 1 ~= 0 then
				return nil, issue("Expected a list.")
			end
		end
		for i = 1, n do
			local read, found = item.read(value[i])
			if found then
				return nil, inside(i - 1, found)
			end
			result[i] = read
		end
		return result
	end)
end

function Schema.Tuple(_: any, items: { Schema }): Schema
	return make(function(value)
		if type(value) ~= "table" then
			return nil, issue("Expected a list.")
		end
		local result = {}
		for i, item in ipairs(items) do
			local read, found = item.read(value[i])
			if found then
				return nil, inside(i - 1, found)
			end
			result[i] = read
		end
		return result
	end)
end

function Schema.Record(_: any, key: Schema, item: Schema): Schema
	return make(function(value)
		if type(value) ~= "table" then
			return nil, issue("Expected an object.")
		end
		local result = {}
		for name, given in value do
			local readName, badName = key.read(name)
			if badName then
				return nil, inside(tostring(name), badName)
			end
			local read, found = item.read(given)
			if found then
				return nil, inside(tostring(name), found)
			end
			result[readName] = read
		end
		return result
	end)
end

function Schema.optional(_: any, inner: Schema): Schema
	return make(inner.read, { loose = true, fields = inner.fields })
end

--- Luau writes null and "not there" the same way, so a field that may be null may also be left out.
Schema.NullOr = Schema.optional

function Schema.withDecodingDefault(_: any, default: { value: any })
	return function(_: any, inner: Schema): Schema
		return make(function(value)
			if value == nil then
				return default.value
			end
			return inner.read(value)
		end)
	end
end

local function test(fn: Test, note: { message: string? }?)
	return { test = fn, message = note and note.message }
end

function Schema.makeFilter(_: any, fn: (self: any, value: any) -> boolean, note: any)
	return test(function(value)
		return fn(nil, value)
	end, note)
end

function Schema.isBetween(_: any, range: { minimum: number, maximum: number }, note: any)
	return test(function(value)
		return value >= range.minimum and value <= range.maximum
	end, note)
end

function Schema.isMinLength(_: any, least: number, note: any)
	return test(function(value)
		return #value >= least
	end, note)
end

function Schema.isMaxLength(_: any, most: number, note: any)
	return test(function(value)
		return #value <= most
	end, note)
end

function Schema.isBetweenLength(_: any, least: number, most: number, note: any)
	return test(function(value)
		return #value >= least and #value <= most
	end, note)
end

function Schema.isPattern(_: any, pattern: { test: (self: any, text: string) -> boolean }, note: any)
	return test(function(value)
		return pattern:test(value)
	end, note)
end

function Schema.isPropertyNames(_: any, key: Schema, note: any)
	return test(function(value)
		for name in value do
			local _, found = key.read(name)
			if found then
				return false, found.message
			end
		end
		return true
	end, note)
end

function Schema.decodeUnknownResult(_: any, schema: Schema)
	return function(_: any, input: any)
		local value, found = schema.read(input)
		if found then
			return { failure = { issue = found } }
		end
		return { success = value }
	end
end

local Result = {}
function Result.isFailure(_: any, result: { failure: any? }): boolean
	return result.failure ~= nil
end

local SchemaIssue = {}
function SchemaIssue.makeFormatterStandardSchemaV1(_: any, _options: any)
	return function(_: any, found: Issue)
		return { issues = { found } }
	end
end
function SchemaIssue.defaultLeafHook(_: any, found: Issue): string
	return found.message
end

local Struct = {}
function Struct.map(_: any, change: (self: any, field: any) -> any)
	return function(_: any, fields: { [string]: any }): { [string]: any }
		local result = {}
		for name, field in fields do
			result[name] = change(nil, field)
		end
		return result
	end
end

local Effect = {}
function Effect.succeed(_: any, value: any)
	return { value = value }
end

return { Schema = Schema, Result = Result, SchemaIssue = SchemaIssue, Struct = Struct, Effect = Effect }
