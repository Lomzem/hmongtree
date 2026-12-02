import { ESLint } from 'eslint';
import { beforeAll, expect, it } from 'vitest';

const eslint = new ESLint();

beforeAll(async () => {
	await eslint.lintText('export const warmup = 1;', {
		filePath: 'src/lib/features/auth/configuration.ts'
	});
}, 60_000);

it.each([
	[
		'project/no-throw',
		'src/lib/features/auth/setup-clerk-convex.svelte.ts',
		'export const value = $state(0); throw value;'
	],
	[
		'@typescript-eslint/no-explicit-any',
		'src/lib/features/auth/configuration.ts',
		'export const value: any = 1;'
	],
	[
		'project/prefer-shadcn-select',
		'src/lib/features/auth/SetupNotice.svelte',
		'<select><option>Choose</option></select>'
	],
	[
		'project/prefer-shadcn-command',
		'src/lib/features/auth/SetupNotice.svelte',
		'<input list="names" /><datalist id="names"></datalist>'
	],
	[
		'project/no-conditional-field',
		'src/lib/features/auth/SetupNotice.svelte',
		'{#if dead}<input bind:value={died} />{/if}'
	],
	[
		'project/no-meta-copy',
		'src/lib/features/auth/SetupNotice.svelte',
		'<p>Labels show how each person is related to Chue</p>'
	],
	[
		'project/no-meta-copy',
		'src/lib/features/auth/configuration.ts',
		"export const allChildren = 'All children, oldest first';"
	],
	[
		'project/no-comments',
		'src/lib/features/auth/SetupNotice.svelte',
		'<!-- eslint-disable project/no-comments --><p>Text</p>'
	],
	[
		'max-depth',
		'src/lib/features/auth/configuration.ts',
		'export function depth(a: boolean, b: boolean, c: boolean) { if(a) { if(b) { if(c) { return 1; } } } return 0; }'
	]
])(
	'enforces %s on %s',
	async (ruleId, filePath, source) => {
		const results = await eslint.lintText(source, { filePath });
		const errors = results
			.flatMap((result) => result.messages)
			.filter((message) => message.severity === 2)
			.map((message) => message.ruleId);
		expect(errors).toContain(ruleId);
	},
	30_000
);

it.each([
	[
		'src/lib/features/auth/configuration.test.ts',
		"export const copy = 'All children, oldest first';"
	],
	['convex/workspace/queries.ts', "export const copy = 'All children, oldest first';"]
])(
	'skips project/no-meta-copy on %s',
	async (filePath, source) => {
		const results = await eslint.lintText(source, { filePath });
		const errors = results
			.flatMap((result) => result.messages)
			.filter((message) => message.severity === 2)
			.map((message) => message.ruleId);
		expect(errors).not.toContain('project/no-meta-copy');
	},
	30_000
);
