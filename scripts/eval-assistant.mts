// The assistant's eval (assistant plan S4): every case of the set through the endpoint's turn code
// against Anthropic's API, with no database. CI runs it in the `staging` environment with that
// environment's key; locally it reads ANTHROPIC_API_KEY from .env. It spends tokens on each run.
// Usage: pnpm eval:assistant
// Exit codes: 0 the bar is met, 1 it is not or the key is missing.
import { existsSync } from 'node:fs';
import { evalMain } from '../src/server/features/assistant/eval/run-eval.ts';

// A variable already set wins over the file, so an empty value keeps a .env key out.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
process.exitCode = await evalMain(process.env);
