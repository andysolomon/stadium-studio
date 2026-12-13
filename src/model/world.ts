import {z} from 'zod'

/** Settings for a procedurally generated surrounding. Every illustrative environment is one of these recipes. */
export const streetPatterns=['Grid','Organic','Radial','Superblock','Rural'] as const
export const waterBodies=['None','River','Canals','Lake','Coast'] as const
export const terrains=['Flat','Hills','Mountains','Mesa'] as const
export const climates=['Temperate','Autumn','Winter','Arid','Tropical'] as const
export const architectures=['Mixed','Brick','Glass','Concrete','Stucco','Timber','Industrial'] as const
export type StreetPattern=typeof streetPatterns[number]
export type WaterBody=typeof waterBodies[number]
export type Terrain=typeof terrains[number]
export type Climate=typeof climates[number]
export type Architecture=typeof architectures[number]

const n=(min:number,max:number)=>z.number().min(min).max(max)
export const worldSchema=z.object({
 streets:z.enum(streetPatterns),
 block:n(36,220),
 height:n(3,160),
 towers:n(0,1),
 green:n(0,1),
 parking:n(0,1),
 water:z.enum(waterBodies),
 terrain:z.enum(terrains),
 climate:z.enum(climates),
 architecture:z.enum(architectures),
 sports:z.boolean(),
 rail:z.boolean(),
 /** Fraction of the plaza cells paved as public squares rather than built on. */
 plazas:n(0,1).default(.08),
 /** Open fields and meadow with no city fabric at all, apart from approach roads. */
 open:z.boolean().default(false),
})
export type World=z.infer<typeof worldSchema>
export const defaultWorld:World={streets:'Grid',block:84,height:18,towers:.15,green:.2,parking:.25,water:'None',terrain:'Flat',climate:'Temperate',architecture:'Mixed',sports:false,rail:false,plazas:.08,open:false}
