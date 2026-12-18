import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type To } from 'react-router';
import { ChevronMark } from './brand.js';

/**
 * Siso's shared pieces (FRY-86): what every slice draws the same way, as components with their
 * variants as props and as whole class strings (AD-046).
 */

/** Each look whole: the danger button's height, radius and size differ from the rest. */
const buttonClass = {
  primary:
    'box-border flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-28 border-none bg-lilac font-body text-17 font-bold text-white no-underline hover:text-white disabled:cursor-default disabled:opacity-60',
  dark: 'box-border flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-28 border-none bg-indigo font-body text-17 font-bold text-white no-underline disabled:cursor-default disabled:opacity-60',
  outline:
    'box-border flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-28 border-1.5 border-border bg-transparent font-body text-17 font-bold text-indigo no-underline disabled:cursor-default disabled:opacity-60',
  google:
    'box-border flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-28 border-1.5 border-border bg-white font-body text-17 font-bold text-indigo no-underline hover:text-indigo disabled:cursor-default disabled:opacity-60',
  danger:
    'box-border flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-24 border-1.5 border-danger-border bg-white font-body text-15 font-bold text-danger no-underline disabled:cursor-default disabled:opacity-60',
  // "Adicionar" beside an input: its own size, and no disabled look (it had none).
  small:
    'min-h-12 cursor-pointer rounded-16 border-none bg-lilac px-4 font-body text-15 font-bold text-white',
} as const;

type ButtonLook = { variant: keyof typeof buttonClass; children: ReactNode };

/** A button, a link to another site (`href`) or a link inside the app (`to`), drawn alike. */
export function Button(
  props: ButtonLook &
    (
      | { href: string }
      | { to: To; state?: unknown }
      | (Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'> & {
          type: 'button' | 'submit';
        })
    ),
) {
  if ('href' in props) {
    return (
      <a className={buttonClass[props.variant]} href={props.href}>
        {props.children}
      </a>
    );
  }
  if ('to' in props) {
    return (
      <Link className={buttonClass[props.variant]} to={props.to} state={props.state}>
        {props.children}
      </Link>
    );
  }
  const { variant, children, ...button } = props;
  return (
    <button {...button} className={buttonClass[variant]}>
      {children}
    </button>
  );
}

/** A white card; its padding and gap by what it holds. */
const cardClass = {
  next: 'flex flex-col gap-2 rounded-24 bg-white p-5',
  settings: 'flex flex-col gap-2 rounded-24 bg-white px-4.5 py-3.5',
  locais: 'flex flex-col gap-1 rounded-24 bg-white px-4.5 py-3.5',
  agenda: 'flex flex-col gap-3 rounded-24 bg-white px-4.5 py-3.5',
} as const;

/** "O que fazer agora" on a refusal (`next`), or a section of Ajustes. */
export function Card({ look, children }: { look: keyof typeof cardClass; children: ReactNode }) {
  return look === 'next' ? (
    <div className={cardClass[look]}>{children}</div>
  ) : (
    <section className={cardClass[look]}>{children}</section>
  );
}

/** A 15 px bold line: a field's label, the refusal's "O que fazer agora", the header's Cancelados. */
export const labelClass = 'text-15 font-bold';

/** A labelled control with its note or error under it; `small` on Ajustes. */
export function Field({
  label,
  htmlFor,
  small = false,
  children,
}: {
  label: string;
  htmlFor: string;
  small?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={small ? 'flex flex-col gap-1' : 'flex flex-col gap-2 pt-2'}>
      <label className={labelClass} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}

/** A text input: `large` on Primeiro uso, keeping its lilac border when focused. */
export const inputClass = {
  normal:
    'box-border min-h-12 rounded-16 border-1.5 border-border bg-lavender px-3.5 font-body text-16 text-indigo focus:border-lilac focus:outline-none',
  large:
    'box-border min-h-14 rounded-20 border-2 border-lilac bg-white px-4.5 font-body text-17 text-indigo focus:border-lilac focus:outline-none',
} as const;

export const selectClass =
  'box-border min-h-12 rounded-16 border-1.5 border-border bg-lavender px-3 font-body text-16 text-indigo';

/** A full-height column: Entrar, Acesso recusado, Primeiro uso and a page still loading. */
export const screenClass = {
  plain:
    'box-border flex min-h-dvh flex-col px-7 pt-14 pb-10 md:mx-auto md:max-w-110 md:justify-center md:gap-10 md:pt-12 md:pb-12',
  // Content on top and actions at the foot on the phone; centred on the desktop.
  split:
    'box-border flex min-h-dvh flex-col justify-between px-7 pt-14 pb-10 md:mx-auto md:max-w-110 md:justify-center md:gap-10 md:pt-12 md:pb-12',
} as const;

/** A signed-in page: the desktop's header over its body. */
export const pageClass =
  'min-h-dvh md:mx-auto md:box-border md:flex md:max-w-360 md:flex-col md:gap-5 md:px-8 md:pt-5 md:pb-8';

export const titleClass = {
  page: 'm-0 font-title text-32 leading-115 font-semibold',
  settings: 'm-0 font-title text-32 leading-110 font-semibold',
} as const;

export const leadClass = 'text-17 leading-150 text-muted';

export const errorClass = 'text-14 text-danger';

/** A small capitalised heading: `m-0` where it is a heading, which has its own margins. */
export const eyebrowClass = {
  heading: 'm-0 text-13 font-bold tracking-eyebrow text-muted uppercase',
  line: 'text-13 font-bold tracking-eyebrow text-muted uppercase',
} as const;

/**
 * Read aloud, never seen: Tailwind's `sr-only` with the margin it moves set back to 0, so an
 * announcer at the page's foot does not change the page's height.
 */
export const hiddenClass = 'sr-only m-0';

/** The way back ("‹ Agenda", "‹ Hoje"). */
export const backClass = 'flex min-h-11 items-center gap-1.5 text-16 font-bold no-underline';

/** One of the round arrows beside a week, month or day. */
export const stepClass =
  'flex size-11 shrink-0 items-center justify-center rounded-22 bg-white text-indigo';

/** The two arrows: to the period before and the one after. */
export function Steps({
  previous,
  next,
}: {
  previous: { to: To; label: string };
  next: { to: To; label: string };
}) {
  return (
    <div className="flex gap-2">
      <Link className={stepClass} to={previous.to} aria-label={previous.label}>
        <ChevronMark direction="left" />
      </Link>
      <Link className={stepClass} to={next.to} aria-label={next.label}>
        <ChevronMark direction="right" />
      </Link>
    </div>
  );
}

/**
 * An option of "Hoje | Semana | Mês" and of the header's switch, the selected one white with
 * índigo text; the others turn índigo under the pointer. The header's are a size larger.
 */
export const optionClass = {
  phone: {
    on: 'flex min-h-10 items-center justify-center rounded-20 bg-white text-15 font-bold text-indigo no-underline',
    off: 'flex min-h-10 items-center justify-center rounded-20 text-15 font-bold text-link no-underline hover:text-indigo',
  },
  desk: {
    on: 'flex min-h-10 items-center justify-center rounded-20 bg-white text-16 font-bold text-indigo no-underline',
    off: 'flex min-h-10 items-center justify-center rounded-20 text-16 font-bold text-link no-underline hover:text-indigo',
  },
} as const;
