import { readFileSync } from 'node:fs';
import { ESLint, Linter } from 'eslint';
import { expect, it } from 'vitest';

/**
 * The rules that fire on `code` written at `filePath`: the repo's own `no-restricted-imports`
 * options for that path, as `eslint.config.mjs` resolves them, run on their own. The type-aware
 * rules are left out, since they need `code` to be the file's real content.
 */
async function rulesFor(filePath: string, code: string): Promise<(string | null)[]> {
  const config = (await new ESLint().calculateConfigForFile(filePath)) as {
    rules?: Record<string, Linter.RuleEntry>;
  };
  const restricted = config.rules?.['no-restricted-imports'];
  expect(restricted, `no-restricted-imports for ${filePath}`).toBeDefined();
  const messages = new Linter().verify(
    code,
    [{ files: ['**/*.ts'], rules: { 'no-restricted-imports': restricted ?? 'off' } }],
    filePath,
  );
  return messages.map((message) => message.ruleId);
}

it('lint refuses a slice importing another slice and allows common and its own files', async () => {
  const file = 'src/client/features/agenda/rules.ts';
  expect(
    await rulesFor(
      file,
      "import { saveBooking } from '../appointment/api.js';\nvoid saveBooking;\n",
    ),
  ).toContain('no-restricted-imports');
  expect(
    await rulesFor(file, "import { call } from '../../common/api.js';\nvoid call;\n"),
  ).not.toContain('no-restricted-imports');
  expect(
    await rulesFor(file, "import { useBase } from './use-agenda.js';\nvoid useBase;\n"),
  ).not.toContain('no-restricted-imports');
}, 60_000);

it('lint refuses a slice reaching another slice through features/', async () => {
  const file = 'src/client/features/agenda/rules.ts';
  expect(
    await rulesFor(
      file,
      "import { saveBooking } from '../../features/appointment/api.js';\nvoid saveBooking;\n",
    ),
  ).toContain('no-restricted-imports');
  expect(
    await rulesFor(
      file,
      "import { weekOf } from '../../../client/features/agenda/rules.js';\nvoid weekOf;\n",
    ),
  ).toContain('no-restricted-imports');
}, 60_000);

it('lint refuses common importing a slice', async () => {
  expect(
    await rulesFor(
      'src/client/common/api.ts',
      "import { weekSteps } from '../features/agenda/rules.js';\nvoid weekSteps;\n",
    ),
  ).toContain('no-restricted-imports');
}, 60_000);

it('the conventions state the slice rule and where query options live', () => {
  const layout = readFileSync('docs/conventions/layout-and-style.md', 'utf8');
  expect(layout).toMatch(/A client slice imports no other slice/);
  expect(layout).toMatch(/`no-restricted-imports` enforces both directions/);

  const framework = readFileSync('docs/conventions/framework.md', 'utf8');
  expect(framework).toMatch(/one `queryOptions` factory in `client\/common\/<resource>\.ts`/);
  expect(framework).toMatch(/never write a `queryFn`/);
});

it('ADR 0017 records the slice rule and zod/mini, indexed and linked from the conventions', () => {
  const adr = readFileSync('docs/adr/0017-client-slices-apart-and-zod-mini.md', 'utf8');
  expect(adr).toMatch(/^# 0017\. /);
  expect(adr).toMatch(/No client slice imports another/);
  expect(adr).toMatch(/`src\/shared\/` imports `zod\/mini`/);
  expect(adr).toMatch(/## Alternatives considered/);
  expect(readFileSync('docs/adr/README.md', 'utf8')).toContain(
    '[0017](0017-client-slices-apart-and-zod-mini.md)',
  );
  expect(readFileSync('docs/conventions/layout-and-style.md', 'utf8')).toContain(
    '../adr/0017-client-slices-apart-and-zod-mini.md',
  );
});
