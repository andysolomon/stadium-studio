import type {Context} from '../geometry/types'
import type {SiteConfig} from './data'
import type {SiteStats} from './map'
import {buildGeneratedSite} from './build'

export function generatedSite(ctx:Context,c:SiteConfig,stats:SiteStats){
 return buildGeneratedSite(ctx,c,stats)
}
