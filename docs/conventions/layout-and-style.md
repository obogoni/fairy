# Repo layout and code style

Why: [ADR 0001](../adr/0001-react-spa-with-json-api.md), [ADR 0002](../adr/0002-nestjs-for-the-api.md), [ADR 0025](../adr/0025-tailwind-with-a-siso-only-theme.md).

## Stack

- TypeScript everywhere, compiled: the Nest CLI builds the server, Vite builds the client.
- Node Active LTS, pinned in `.nvmrc` and `package.json` `engines`.
- pnpm, one package, no workspaces. The lockfile is committed.

## Layout

```
src/
  server/
    main.ts             bootstraps Nest
    app.module.ts       imports every slice module
    common/             global guard, filter, interceptor, decorators
    db/                 DbModule: pool, Drizzle, TenantDb; generated/ from drizzle-kit pull
    features/<slice>/   <slice>.module.ts, .controller.ts, .service.ts
  client/
    main.tsx
    common/             API client, brand marks, header: used by more than one slice
    features/<slice>/   screens and hooks of one slice
  shared/               Zod schemas and types used by both sides
db/migrations/          NNNN_name.sql (migrations-and-ids.md)
ops/                    cloud-init, Ansible, Terraform, Grafana exports
scripts/                admin commands
tests/e2e/              Playwright
```

- Group code by slice (`tenant`, `workplace`, `appointment`, `agenda`), not by layer.
- `client/` and `server/` never import each other. Both may import `shared/`.
- A client slice imports no other slice: it may import `client/common/` and its own files, and `common/` imports no slice. What two slices use moves to `common/`; only `main.tsx` puts slices together, through its routes. ESLint's `no-restricted-imports` enforces both directions ([ADR 0017](../adr/0017-client-slices-apart-and-zod-mini.md)).
- Schemas in `shared/` import `zod/mini`, not `zod`, to keep the client bundle small; server-only code keeps `zod` ([ADR 0017](../adr/0017-client-slices-apart-and-zod-mini.md)).
- Unit and integration tests sit next to the code they test.

## Style

- TypeScript `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- ESLint `typescript-eslint` `strict-type-checked` and Prettier defaults. No style debates beyond what they enforce.
- File names are kebab-case. Server files use Nest's suffixes (`tenant.service.ts`).
- Only the server's `tsconfig` enables `experimentalDecorators` and `emitDecoratorMetadata`.
- Code, comments and commits are in English. User-facing text is in PT-BR and lives only in the client.
- Commits use Conventional Commits. Branches are named `<type>/<issue>-<slug>`.

## Styling

Why: [ADR 0025](../adr/0025-tailwind-with-a-siso-only-theme.md) and [ADR 0026](../adr/0026-legacy-stylesheets-in-a-layer-below-utilities.md). `pnpm lint` enforces what a rule can check; the rest is review.

- Style with Tailwind utilities on the element. `src/client/siso.css` is the client's only stylesheet, imported by `main.tsx` alone; new UI adds none.
- Tailwind's Preflight resets every element in the `base` layer. Above it in the same layer sit Siso's page defaults: `html` at `line-height: normal`, Nunito, índigo on lavender, and links in `link` colour, underlined, índigo under the pointer. Preflight's WebKit-only rules are set back to the browser's own, so an iPhone draws what the Chromium pictures show (AD-061).
- Every element is `border-box`. Where a size is meant for the content with padding or a border outside it, write `box-content` beside it (`box-content max-w-75 px-3.5`).
- Siso's values live only in the theme, `src/client/siso.css`: colours by name (`bg-indigo`, `text-sun`), sizes, radii and line heights by their value (`text-15`, `rounded-22`, `leading-135`). A value outside it, an arbitrary value (`p-[13px]`), `!important` or an opacity modifier (`bg-indigo/40`) fails lint. A value Siso lacks is added to the theme, not worked around.
- Phone first: the phone's class, then `md:` beside it for 768 px and up (`gap-3 md:gap-4`). That is the one breakpoint between phone and desktop. `lg` (1100 px) only tightens the desktop at its narrow widths, written `max-lg:` beside the desktop's class (`px-3 max-lg:px-2`, AD-051).
- A class name is written whole. Never build one from pieces (`` `month__day--${shade}` ``): map each case to its full string, so lint and search find every use.
- Class strings live where lint reads them: `className`, `cx()`, or a `const` named `className`, `classes` or ending in `Class` (`const dayClass = { busy: '…' }`). Lint reads a variable's declaration only, so a class assigned later is never checked: pick it in one expression.
- A class string written a third time becomes a component with its variants as props, as `Toast` in `features/agenda/toast-view.tsx` did.
- What every slice draws alike lives in `src/client/common/ui.tsx`: `Button`, `Field`, `Card`, `Steps`, and `*Class` constants such as `errorClass` and `hiddenClass` (text read aloud, never seen: `sr-only` keeps a `-1px` margin otherwise, AD-053).
- `hover:` is the plain `:hover`, on a touch screen too, as the stylesheets wrote it (AD-052).
- A `hover:` copy of a class already in the string (`text-white hover:text-white`) changes nothing, since a utility already beats the base layer's `a:hover`: `pnpm lint` rejects it. A copy beside the same kind of class under another variant (`text-white md:text-indigo hover:text-white`) is allowed, as it can matter there.
