import type { StageModule } from '../shared/contract';
import { lamp } from './lamp';
import { finder } from './finder';
import { log } from './log';
import { badge } from './badge';
import { cabinet } from './cabinet';
import { chart } from './chartSheet';
import { consoleKey } from './console';
import { sounds } from './sounds';
import { tray } from './tray';
import { proxies } from './proxies';

export const objectModules: StageModule[] = [lamp, finder, log, badge, cabinet, chart, consoleKey, tray, proxies, sounds];
