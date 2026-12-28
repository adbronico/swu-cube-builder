import { AccountButton } from './AccountButton.tsx';
import { AspectChoice } from './AspectChoice.tsx';
import { Bases } from './Bases.tsx';
import { CardMix } from './CardMix.tsx';
import { CardTypes } from './CardTypes.tsx';
import { CostCurve } from './CostCurve.tsx';
import { CubeActions } from './CubeActions.tsx';
import { CubeCards } from './CubeCards.tsx';
import { CubeModifications } from './CubeModifications.tsx';
import { Leaders } from './Leaders.tsx';
import { MainDeckTable } from './MainDeckTable.tsx';
import { Targets } from './Targets.tsx';
import { Themes } from './Themes.tsx';

/** The right column. */
export function CubePanel() {
  return (
    <aside id="cube" aria-label="Cube">
      <AccountButton />
      <CubeActions />
      <Targets />
      <AspectChoice />
      <MainDeckTable />
      <Leaders />
      <Bases />
      <CardMix />
      <CardTypes />
      <Themes />
      <CubeModifications />
      <CostCurve />
      <CubeCards />
    </aside>
  );
}
