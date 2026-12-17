import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

const read = (path: string) => readFileSync(path, 'utf8');

interface Step {
  name?: string;
  env?: Record<string, string>;
}
interface Task {
  name?: string;
  vars?: Record<string, string>;
}

it('docs: ADR 0020, the design, the environments rows and provision name the Anthropic key', () => {
  const adr = read('docs/adr/0020-anthropic-as-the-assistants-provider.md');
  expect(adr).toContain("# 0020. Anthropic as the assistant's provider");
  expect(adr).toContain('- **Status:** Accepted');
  // D3, the D4 exception, what goes to Anthropic, the alternatives, and go-live.
  expect(adr).toContain("**Anthropic's Claude API is the only AI provider (D3).**");
  expect(adr).toContain('**The third exception to D4.**');
  expect(adr).toContain('**What goes to Anthropic, each turn:**');
  expect(adr).toContain('active workplaces');
  expect(adr).toContain('**A provider that processes in Brazil.**');
  expect(adr).toContain("**A WhatsApp number of Fairy's own**");
  expect(adr).toContain('**Real patient messages wait on go-live (#11).**');
  expect(adr).toContain('`claude-haiku-5-5`');

  expect(read('docs/adr/README.md')).toMatch(
    /\| \[0020\]\(0020-anthropic-as-the-assistants-provider\.md\) \| .+ \| Accepted \|/,
  );

  const design = read('.design/ai-assistant.md');
  expect(design).toContain('[ADR 0020](../docs/adr/0020-anthropic-as-the-assistants-provider.md)');
  expect(design).not.toContain('ADR 0016');
  expect(design).toContain('**Status:** built in #41');

  const environments = read('docs/conventions/environments-and-secrets.md');
  const row = environments.split('\n').find((line) => line.startsWith('| `ANTHROPIC_API_KEY` |'));
  expect(row).toBeDefined();
  for (const place of ['`production`:', '`staging`:', '`local`:', '`test`: absent']) {
    expect(row).toContain(place);
  }

  // Provision passes production's secret to the playbook, beside the Google secret.
  const provision = parse(read('.github/workflows/provision.yml')) as {
    jobs: { provision: { steps: Step[] } };
  };
  const playbook = provision.jobs.provision.steps.find((step) => step.name === 'Run the playbook');
  expect(playbook?.env?.FAIRY_GOOGLE_CLIENT_SECRET).toBe('${{ secrets.GOOGLE_CLIENT_SECRET }}');
  expect(playbook?.env?.FAIRY_ANTHROPIC_API_KEY).toBe('${{ secrets.ANTHROPIC_API_KEY }}');

  // The role writes it to app.env, which is root's and 0600, with no output.
  const tasks = parse(read('ops/ansible/roles/fairy/tasks/main.yml')) as (Task & {
    'ansible.builtin.template'?: { src: string; dest: string; mode: string };
    no_log?: boolean;
  })[];
  const write = tasks.find((task) => task.name === "Write the app's environment");
  expect(write?.['ansible.builtin.template']).toMatchObject({
    src: 'app.env.j2',
    dest: '/etc/fairy/app.env',
    mode: '0600',
  });
  expect(write?.no_log).toBe(true);
  expect(write?.vars?.fairy_anthropic_api_key).toBe(
    "{{ lookup('ansible.builtin.env', 'FAIRY_ANTHROPIC_API_KEY') }}",
  );
  expect(read('ops/ansible/roles/fairy/templates/app.env.j2')).toMatch(
    /^ANTHROPIC_API_KEY=\{\{ fairy_anthropic_api_key \}\}$/m,
  );

  // Local: a commented line in .env.example, never a value.
  const example = read('.env.example');
  expect(example).toMatch(/^# ANTHROPIC_API_KEY=$/m);
  expect(example).not.toMatch(/^ANTHROPIC_API_KEY=/m);
});

it("SHOT-22 ADR 0020's What goes to Anthropic names a conversation's screenshots", () => {
  const adr = read('docs/adr/0020-anthropic-as-the-assistants-provider.md');
  const goes = adr.slice(
    adr.indexOf('**What goes to Anthropic, each turn:**'),
    adr.indexOf('**The third exception to D4.**'),
  );
  expect(goes).toContain(
    '- from Screenshots (FRY-44), the screenshots the conversation holds, at most 2',
  );
  expect(goes).toContain('no more than 2,048 px on its long edge and under 2 MB');
  expect(goes).toContain('never by URL or the Files API');
  expect(adr).toContain(
    'never hold message text, a screenshot or the text the model read from one',
  );
});
