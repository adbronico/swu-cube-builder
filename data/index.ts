// Written by scripts/update-cards.ts. Do not edit.
import type { CardSet } from '../src/types.ts';
import sor from './sor.json' with { type: 'json' };
import shd from './shd.json' with { type: 'json' };
import twi from './twi.json' with { type: 'json' };
import jtl from './jtl.json' with { type: 'json' };
import lof from './lof.json' with { type: 'json' };
import ibh from './ibh.json' with { type: 'json' };
import sec from './sec.json' with { type: 'json' };
import law from './law.json' with { type: 'json' };
import ts26 from './ts26.json' with { type: 'json' };
import ash from './ash.json' with { type: 'json' };
import hmw from './hmw.json' with { type: 'json' };
import ic27 from './ic27.json' with { type: 'json' };

export const updated = '2026-12-24';
/** Every set, oldest first. */
export const cardSets: CardSet[] = [sor, shd, twi, jtl, lof, ibh, sec, law, ts26, ash, hmw, ic27];
