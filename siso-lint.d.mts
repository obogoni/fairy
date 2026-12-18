import type { Linter } from 'eslint';

export const THEME: string;
export const TEST_HOOKS: string[];
export const ARBITRARY: string;
export const MODIFIER: string;
export const LEADING: string;
export const LEGACY_VARIANT: string;
export const LG_UP: string;
export function legacyClasses(dir?: string): string[];
export function themeLeadings(dir?: string): string[];
export function sisoTailwind(dir?: string): Linter.Config;
export const USELESS_HOVER: string;
export function uselessHovers(classes: string[]): string[];
export const sisoPlugin: NonNullable<Linter.Config['plugins']>[string];
