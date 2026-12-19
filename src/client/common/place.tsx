import type { ReactNode } from 'react';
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

/**
 * The place line under a patient's name: the dot and the workplace's name in small muted text.
 * `as` keeps each caller's element, since a sheet's line is a paragraph and a row's a span.
 */
export function PlaceLine({
  workplace,
  as: Element = 'span',
  children,
}: {
  workplace: Workplace | undefined;
  as?: 'p' | 'span';
  /** What follows the name, as Hoje's " · sem telefone". */
  children?: ReactNode;
}) {
  return (
    <Element className="flex items-center gap-1.5 text-13 text-muted" data-testid="place-line">
      <Place workplace={workplace} />
      {children}
    </Element>
  );
}
