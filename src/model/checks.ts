/**
 * The building blocks of the project file's schema. Their messages say what a field may hold and never what was there,
 * which can be megabytes of an uploaded picture.
 */
import {Effect,Schema,type Types} from 'effect'

/** What a schema decodes to, open to change. Edits work on a copy of the project in place. */
export type Plain<S extends {readonly Type:unknown}>=Types.DeepMutable<S['Type']>

export const flag=Schema.Boolean
export const n=(minimum:number,maximum:number)=>Schema.Finite.check(Schema.isBetween({minimum,maximum},{message:`Expected a number from ${minimum} to ${maximum}.`}))
export const integer=(minimum:number,maximum:number)=>Schema.Int.check(Schema.isBetween({minimum,maximum},{message:`Expected a whole number from ${minimum} to ${maximum}.`}))
export const color=Schema.String.check(Schema.isPattern(/^#[a-f0-9]{6}$/i,{message:'Expected a color such as #1a2b3c.'}))
/** Counts an emoji as one character. A string no longer than the limit needs no counting, and a local map can be megabytes of it. */
const atMost=(most:number)=>Schema.makeFilter<string>(s=>s.length<=most||s.length<=most*2&&[...s].length<=most,{message:`Expected at most ${most} characters.`})
export const text=(most:number)=>Schema.String.check(atMost(most))
export const named=(most:number)=>text(most).check(Schema.isMinLength(1,{message:'Expected a name.'}))
/** A name without the space around it. */
export const name=Schema.Trim.check(Schema.isMinLength(1,{message:'Expected a name.'}),atMost(70))
export const raster=Schema.String.check(Schema.isMaxLength(2_200_000,{message:'This picture is too large.'}),Schema.isPattern(/^data:image\/(png|webp|jpeg);base64,[a-z0-9+/=]+$/i,{message:'Expected an embedded PNG, WebP or JPEG picture.'}))
export const oneOf=<const L extends ReadonlyArray<string>>(options:L)=>Schema.Literals(options).annotate({message:`Expected one of: ${options.join(', ')}.`})
/** Between `least` and `most` entries. */
export const list=<S extends Schema.Constraint>(item:S,most:number,least=0)=>Schema.Array(item).check(Schema.isBetweenLength(least,most,{message:least?`Expected ${least} to ${most} entries.`:`Expected at most ${most} entries.`}))
/** A field that older files leave out. */
export const since=<S extends Schema.Constraint>(field:S,value:S['Encoded'])=>Schema.withDecodingDefault<S>(Effect.succeed(value))(field)
