import type { Workplace } from '../../shared/workplace.js';
import { workplaceColor } from '../../shared/workplace.js';
import './place.css';

/** A workplace's colour dot; the name always stands beside it. */
export function PlaceDot({
  workplace,
  large,
}: {
  workplace: Workplace | undefined;
  large?: boolean;
}) {
  return (
    <span
      className={large === true ? 'place-dot place-dot--large' : 'place-dot'}
      data-testid="workplace-dot"
      style={{ background: workplaceColor(workplace?.position ?? 1) }}
    />
  );
}

/** A workplace's dot and name, as rows and sheets show where an appointment is. */
export function Place({ workplace }: { workplace: Workplace | undefined }) {
  return (
    <>
      <PlaceDot workplace={workplace} />
      {workplace?.name}
    </>
  );
}
