import type { Workplace } from '../../shared/workplace.js';
import { workplaceColor } from '../../shared/workplace.js';

/**
 * A workplace's colour dot; the name always stands beside it. `color` replaces the workplace's own,
 * as on a pressed Local chip.
 */
export function PlaceDot({
  workplace,
  large,
  color,
}: {
  workplace: Workplace | undefined;
  large?: boolean;
  color?: string;
}) {
  return (
    <span
      className={large === true ? 'size-2.5 shrink-0 rounded-5' : 'size-2 shrink-0 rounded-4'}
      data-testid="workplace-dot"
      style={{ background: color ?? workplaceColor(workplace?.position ?? 1) }}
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
