/** Everything personal on the desk: records, turntable, manga and the Webb model. */
import type { StageModule } from '../shared/contract';
import { vinyl } from './vinyl';
import { turntable } from './turntable';
import { manga } from './manga';
import { webb } from './webb';

export const collectionModules: StageModule[] = [vinyl, turntable, manga, webb];
