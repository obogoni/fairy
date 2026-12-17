import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// #38 and ADR 0016: four Tech Leads Club skills, unedited, and a thin fairy skill over them.

const SKILLS = '.claude/skills';
const TLC = [
  'accessibility',
  'react-best-practices',
  'security-best-practices',
  'coupling-analysis',
];
const LEFT_OUT = [
  'best-practices',
  'web-best-practices',
  'core-web-vitals',
  'tactical-ddd',
  'modular-design-principles',
  'domain-analysis',
];
const FAIRY = `${SKILLS}/fairy/SKILL.md`;
const MAX_WORDS = 400;
const MAX_DESCRIPTION_WORDS = 60;

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;
const isThin = (text: string): boolean => words(text) <= MAX_WORDS;

function frontmatter(text: string): Map<string, string> {
  const block = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? '';
  const fields = new Map<string, string>();
  for (const line of block.split('\n')) {
    const match = /^([\w-]+):\s*(.*)$/.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined) {
      fields.set(match[1], match[2]);
    }
  }
  return fields;
}

/** The sections of the dry-run record, keyed by their `## ` heading. */
function dryRuns(): Map<string, string> {
  const text = readFileSync('.specs/features/skills/dry-runs.md', 'utf8');
  return new Map(
    text
      .split(/^## /m)
      .slice(1)
      .map((section) => [section.split('\n')[0] ?? '', section] as const),
  );
}

function issueCounts(section: string): [number, number] {
  const before = /^Open issues before: (\d+)$/m.exec(section)?.[1];
  const after = /^Open issues after: (\d+)$/m.exec(section)?.[1];
  expect(before, 'before count').toBeDefined();
  expect(after, 'after count').toBeDefined();
  return [Number(before), Number(after)];
}

function answerOf(section: string): string {
  const answer = section.split(/^### Answer$/m)[1];
  expect(answer, 'answer').toBeDefined();
  return answer ?? '';
}

describe('the TLC skills', () => {
  it('the four TLC skills are installed', () => {
    for (const name of TLC) {
      expect(existsSync(`${SKILLS}/${name}/SKILL.md`), name).toBe(true);
    }
  });

  it('the lock holds the four as local copies for Claude Code', () => {
    const lock = JSON.parse(readFileSync('.agents/.skill-lock.json', 'utf8')) as {
      skills: Record<string, { agents: string[]; method: string; global: boolean }>;
    };
    for (const name of TLC) {
      expect(lock.skills[name], name).toMatchObject({
        agents: ['claude-code'],
        method: 'copy',
        global: false,
      });
    }
  });

  it('no other catalog skill is installed', () => {
    const installed = readdirSync(SKILLS);
    for (const name of LEFT_OUT) {
      expect(installed, name).not.toContain(name);
    }
  });
});

// FRY-61 and ADR 0022 put tlc-spec-driven behind /dev; ADR 0023 replaces it with tlc-spec-lean.

function lockSkills(): Record<string, { agents: string[]; method: string; global: boolean }> {
  const lock = JSON.parse(readFileSync('.agents/.skill-lock.json', 'utf8')) as {
    skills: Record<string, { agents: string[]; method: string; global: boolean }>;
  };
  return lock.skills;
}

describe('tlc-spec-lean', () => {
  it('SKL-01 tlc-spec-lean 3.4.0 is installed', () => {
    const text = readFileSync(`${SKILLS}/tlc-spec-lean/SKILL.md`, 'utf8');
    expect(frontmatter(text).get('name')).toBe('tlc-spec-lean');
    expect(text).toMatch(/^ {2}version: '3\.4\.0'$/m);
  });

  it('SKL-02 the lock holds tlc-spec-lean as a local copy for Claude Code', () => {
    expect(lockSkills()['tlc-spec-lean']).toMatchObject({
      agents: ['claude-code'],
      method: 'copy',
      global: false,
    });
  });

  it('SKL-05 tlc-plan, tlc-implement and tlc-spec-driven are gone from the skills and the lock', () => {
    const installed = readdirSync(SKILLS);
    const locked = Object.keys(lockSkills());
    for (const name of ['tlc-plan', 'tlc-implement', 'tlc-spec-driven']) {
      expect(installed, name).not.toContain(name);
      expect(locked, name).not.toContain(name);
    }
  });
});

describe('the /dev and /discover aliases', () => {
  function expectAlias(alias: string, target: string): void {
    const text = readFileSync(`${SKILLS}/${alias}/SKILL.md`, 'utf8');
    const fields = frontmatter(text);
    const body = text.replace(/^---\n[\s\S]*?\n---\n/, '');
    expect(fields.get('name')).toBe(alias);
    expect(fields.get('disable-model-invocation')).toBe('true');
    expect(body).toContain(`Invoke the \`${target}\` skill`);
    expect(body).toContain('$ARGUMENTS');
    expect(readdirSync(`${SKILLS}/${alias}`)).toEqual(['SKILL.md']);
  }

  it('SKL-06 /dev is a user-only alias for tlc-spec-lean', () => {
    expectAlias('dev', 'tlc-spec-lean');
  });

  it('SKL-07 /discover is a user-only alias for tlc-discover', () => {
    expectAlias('discover', 'tlc-discover');
  });
});

describe('the fairy skill', () => {
  const text = readFileSync(FAIRY, 'utf8');
  const body = text.replace(/^---\n[\s\S]*?\n---\n/, '');

  it('fairy is named and its description is at most 60 words', () => {
    const fields = frontmatter(text);
    const description = fields.get('description') ?? '';
    expect(fields.get('name')).toBe('fairy');
    expect(words(description)).toBeLessThanOrEqual(MAX_DESCRIPTION_WORDS);
    for (const trigger of ['planning', 'building', 'reviewing']) {
      expect(description, trigger).toContain(trigger);
    }
  });

  it('fairy is at most 400 words, with no code block, alone in its folder', () => {
    expect(isThin(text), `${String(words(text))} words`).toBe(true);
    expect(text).not.toMatch(/^\s*(```|~~~)/m);
    expect(readdirSync(`${SKILLS}/fairy`)).toEqual(['SKILL.md']);
  });

  it('the word limit passes 400 words and fails 401', () => {
    expect(isThin('word '.repeat(400))).toBe(true);
    expect(isThin('word '.repeat(401))).toBe(false);
  });

  it('every relative link in fairy resolves', () => {
    const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1] ?? '');
    const relative = links.filter((link) => !/^[a-z]+:/.test(link) && !link.startsWith('#'));
    expect(relative.length).toBeGreaterThan(0);
    for (const link of relative) {
      const target = resolve(dirname(FAIRY), link.split('#')[0] ?? '');
      expect(target.startsWith(`${process.cwd()}${sep}`), link).toBe(true);
      expect(existsSync(target), link).toBe(true);
    }
  });

  it('fairy says when to load each TLC skill', () => {
    for (const name of TLC) {
      const line = body.split('\n').find((candidate) => candidate.startsWith(`- \`${name}\` - `));
      expect(line, name).toBeDefined();
    }
  });

  it('fairy skips the Next.js rules and links ADR 0001', () => {
    const line = body
      .split('\n')
      .find((candidate) => candidate.startsWith('- `react-best-practices`'));
    expect(line).toContain('Next.js');
    expect(line).toContain('server rendering');
    expect(line).toContain('skip');
    expect(line).toContain('](../../../docs/adr/0001-react-spa-with-json-api.md)');
  });

  it('fairy defers to the conventions', () => {
    expect(body).toContain('](../../../docs/conventions/)');
    expect(body).toContain('the convention wins');
  });

  it('fairy drafts debt as tickets and opens only those picked', () => {
    const debt = body.split(/^## Tech debt$/m)[1];
    expect(debt).toBeDefined();
    expect(debt).toContain('never fixed in passing');
    expect(debt).toContain('`gardening` or `risk` ticket');
    expect(debt).toContain('](../../../docs/ai/tickets.md)');
    expect(debt).toContain('Rank the drafts');
    expect(debt).toContain('Open only the drafts the human picks');
  });
});

describe('the dry runs', () => {
  it('the coupling dry run ends with ranked drafts and opens nothing', () => {
    const run = dryRuns().get('C12: coupling in `src/server/features`');
    expect(run).toBeDefined();
    const [before, after] = issueCounts(run ?? '');
    expect(after).toBe(before);
    const answer = answerOf(run ?? '');
    expect(answer).toMatch(/most costly first/i);
    const numbers = [...answer.matchAll(/^#{3,4} Draft (\d+)/gm)].map((match) => Number(match[1]));
    expect(numbers).toEqual(numbers.map((_, index) => index + 1));
    const drafts = answer.split(/^#{3,4} Draft \d+/m).slice(1);
    expect(drafts.length).toBeGreaterThan(0);
    for (const draft of drafts) {
      expect(draft).toMatch(/`(gardening|risk)`/);
      expect(draft).toContain('Problem');
      expect(draft).toContain('Done when');
    }
  });
});

describe('the workflow and the record', () => {
  it('AGENTS.md loads /fairy from the Workflow', () => {
    const agents = readFileSync('AGENTS.md', 'utf8');
    const workflow = agents.split(/^## /m).find((section) => section.startsWith('Workflow'));
    const lines = (workflow ?? '').split('\n').filter((line) => line.includes('/fairy'));
    expect(lines).toEqual([
      '- Before planning, building or reviewing, load /fairy: it says which installed skill applies and what to do with tech debt.',
    ]);
  });

  it('ADR 0016 records the options, the commit and the cost', () => {
    const adr = readFileSync('docs/adr/0016-tlc-skills-with-a-thin-fairy-layer.md', 'utf8');
    for (const option of ['Adopt published skills only', 'Write our own', 'Mix:']) {
      expect(adr, option).toContain(option);
    }
    expect(adr).toContain('## Decision');
    expect(adr).toContain('4d424cb0eb119e758f2749cb91f0d6c968cc76af');
    const stated = /Every session pays for five more descriptions, about (\d+) words/.exec(
      adr,
    )?.[1];
    const actual = [...TLC, 'fairy']
      .map(
        (name) =>
          frontmatter(readFileSync(`${SKILLS}/${name}/SKILL.md`, 'utf8')).get('description') ?? '',
      )
      .reduce((total, description) => total + words(description), 0);
    expect(
      Math.abs(Number(stated) - actual),
      `stated ${String(stated)}, actual ${String(actual)}`,
    ).toBeLessThanOrEqual(10);
    const fairyStated = /and (\d+) for `fairy`/.exec(adr)?.[1];
    expect(Number(fairyStated)).toBe(
      words(frontmatter(readFileSync(FAIRY, 'utf8')).get('description') ?? ''),
    );
    const index = readFileSync('docs/adr/README.md', 'utf8');
    expect(index).toContain('| [0016](0016-tlc-skills-with-a-thin-fairy-layer.md) |');
  });
});

describe('the docs name /dev and /discover', () => {
  const ADR_0022 = 'docs/adr/0022-tlc-spec-driven-behind-dev-and-discover.md';
  const PIN = '790fa0e270b08398d381de1d759c1883d7daf810';

  it('SKL-09 tickets.md sends discovery to /discover and slices to /dev', () => {
    const tickets = readFileSync('docs/ai/tickets.md', 'utf8');
    const line = (label: string): string =>
      tickets.split('\n').find((candidate) => candidate.includes(`[${label}]`)) ?? '';
    expect(line('discovery')).toContain('/discover');
    expect(line('slice')).toContain('/dev');
    for (const old of ['/tlc-plan', '/tlc-implement', '/tlc-discover']) {
      expect(tickets, old).not.toContain(old);
    }
  });

  it('SKL-11 ADR 0022 records the switch, the pin, the alternatives and the layouts', () => {
    const adr = readFileSync(ADR_0022, 'utf8');
    expect(adr).toContain('## Decision');
    expect(adr).toContain(PIN);
    for (const alternative of [
      '**`tlc-spec-lean` 3.4.0.**',
      '**`addyosmani/agent-skills`.**',
      '**pstack**',
      '**Rename the installed copies',
    ]) {
      expect(adr, alternative).toContain(alternative);
    }
    for (const layout of [
      '`plan.md`',
      '`spec.md`',
      '`checks.md`',
      'named after each requirement ID',
    ]) {
      expect(adr, layout).toContain(layout);
    }
    const index = readFileSync('docs/adr/README.md', 'utf8');
    expect(index).toContain('| [0022](0022-tlc-spec-driven-behind-dev-and-discover.md) |');
    const adr0016 = readFileSync('docs/adr/0016-tlc-skills-with-a-thin-fairy-layer.md', 'utf8');
    expect(adr0016).toMatch(/^- \*\*Status:\*\* Accepted; amended by \[0022\]/m);
    const script = readFileSync('scripts/check-tlc-skills.sh', 'utf8');
    for (const name of ['tlc-discover', 'tlc-spec-lean']) {
      expect(script, name).toContain(`"${name}:(development)/${name}"`);
    }
  });

  it('SKL-11 the aliases link ADR 0022', () => {
    for (const alias of ['dev', 'discover']) {
      const text = readFileSync(`${SKILLS}/${alias}/SKILL.md`, 'utf8');
      const link = /\]\(([^)]*0022[^)]*)\)/.exec(text)?.[1] ?? '';
      expect(existsSync(resolve(`${SKILLS}/${alias}`, link)), alias).toBe(true);
    }
  });
});
