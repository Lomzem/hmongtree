import { Linter } from 'eslint';
import * as svelteParser from 'svelte-eslint-parser';
import tsParser from '@typescript-eslint/parser';
import { describe, expect, it } from 'vitest';
import plugin from './index.ts';

const lint = (code: string, rule: string, filename = 'example.js') => {
	const parser = filename.endsWith('.svelte') ? svelteParser : tsParser;
	return new Linter().verify(
		code,
		[
			{
				files: ['**/*.{js,ts,svelte}'],
				languageOptions: {
					parser,
					ecmaVersion: 'latest',
					sourceType: 'module',
					parserOptions: { parser: tsParser }
				},
				plugins: { project: plugin },
				rules: { [`project/${rule}`]: 'error' }
			}
		],
		{ filename }
	);
};

describe('typed failure diagnostics', () => {
	it.each<[string, string]>([
		['try { work(); } catch { recover(); }', 'no-try-catch'],
		['try { work(); } finally { cleanup(); }', 'no-try-catch'],
		['throw failure;', 'no-throw'],
		["const failure = new Error('failed');", 'no-error-construction'],
		["const failure = Error('failed');", 'no-error-construction'],
		["const failure = new TypeError('failed');", 'no-error-construction'],
		["const failure = new globalThis.Error('failed');", 'no-error-construction']
	])('rejects %s', (code, rule) => {
		const messages = lint(code, rule);
		expect(messages).toHaveLength(1);
		expect(messages[0]).toMatchObject({ ruleId: `project/${rule}`, severity: 2 });
		expect(messages[0]?.message).toContain('Effect');
		expect(messages[0]?.message).toContain('docs/agents/lint.md');
	});

	it.each<[string, string]>([
		['const result = Effect.try({ try: work, catch: toFailure });', 'no-try-catch'],
		["const result = Effect.fail(new MissingMember({ id: 'member' }));", 'no-throw'],
		["const result = Effect.fail(new MissingMember({ id: 'member' }));", 'no-error-construction']
	])('accepts typed composition %s', (code, rule) => {
		expect(lint(code, rule)).toEqual([]);
	});

	it('inspects TypeScript in Svelte script blocks', () => {
		const messages = lint(
			'<script lang="ts">const load = (): never => { throw failure; };</script>',
			'no-throw',
			'Example.svelte'
		);
		expect(messages).toHaveLength(1);
		expect(messages[0]?.ruleId).toBe('project/no-throw');
	});
});

describe('comment diagnostics', () => {
	it.each<[string, string, number]>([
		['const value = 1; // rationale', 'example.js', 1],
		['/* rationale */ const value: number = 1;', 'example.ts', 1],
		['<!-- rationale --><h1>Title</h1>', 'Example.svelte', 1],
		[
			'<script lang="ts">/* rationale */ const value = 1;</script><p>{value}</p>',
			'Example.svelte',
			1
		],
		['<p>Text</p><style>/* rationale */ p { color: red; }</style>', 'Example.svelte', 1],
		[
			'<!-- rationale --><p>Text</p><style>p { /* rationale */ color: red; }</style>',
			'Example.svelte',
			2
		]
	])('rejects comments in %s', (code, filename, count) => {
		const messages = lint(code, 'no-comments', filename);
		expect(messages).toHaveLength(count);
		expect(messages.map((message) => message.ruleId)).toEqual(
			Array.from({ length: count }, () => 'project/no-comments')
		);
	});

	it.each<[string, string]>([
		["const url = 'https://example.test'; const text = '/* literal */';", 'example.js'],
		['<script>const text = "<!-- literal -->";</script><p>{text}</p>', 'Example.svelte'],
		['<p>Text</p><style>p::before { content: "/* literal */"; }</style>', 'Example.svelte']
	])('preserves comment-like literal content %s', (code, filename) => {
		expect(lint(code, 'no-comments', filename)).toEqual([]);
	});
});

describe('Select diagnostics', () => {
	it.each([
		"<svelte:element this={'select'} />",
		'<svelte:element this="select" />',
		"<svelte:element this={cond ? 'div' : 'select'} />",
		"<svelte:element this={show ? 'select' : null} />"
	])('rejects a statically known dynamic native select %s', (code) => {
		const messages = lint(code, 'prefer-shadcn-select', 'Example.svelte');
		expect(messages).toHaveLength(1);
		expect(messages[0]?.ruleId).toBe('project/prefer-shadcn-select');
	});

	it('rejects native selects with a manual migration guide', () => {
		const messages = lint(
			'<select name="language"><option value="hmn">Hmong</option></select>',
			'prefer-shadcn-select',
			'Example.svelte'
		);
		expect(messages).toHaveLength(1);
		expect(messages[0]).toMatchObject({ ruleId: 'project/prefer-shadcn-select' });
		expect(messages[0]?.message).toContain('Select.Root');
		expect(messages[0]?.fix).toBeUndefined();
	});

	it('accepts shadcn composition and ordinary semantic HTML', () => {
		expect(
			lint(
				'<script>import * as Select from "#lib/components/ui/select/index.js";</script><form><h1>Language</h1><Select.Root type="single"><Select.Trigger>Language</Select.Trigger></Select.Root></form>',
				'prefer-shadcn-select',
				'Example.svelte'
			)
		).toEqual([]);
	});
});

describe('Command diagnostics', () => {
	it.each([
		'<input list="names" /><datalist id="names"><option value="Nia Yang"></option></datalist>',
		"<svelte:element this={'datalist'} />",
		'<svelte:element this="datalist" />',
		"<svelte:element this={cond ? 'div' : 'datalist'} />",
		"<svelte:element this={show ? 'datalist' : null} />"
	])('rejects a native datalist %s', (code) => {
		const messages = lint(code, 'prefer-shadcn-command', 'Example.svelte');
		expect(messages).toHaveLength(1);
		expect(messages[0]?.message).toContain('Command');
	});

	it('accepts Command composition and ordinary inputs', () => {
		expect(
			lint(
				'<script>import * as Command from "#lib/components/ui/command/index.js";</script><input name="search" /><Command.Root><Command.Input /></Command.Root>',
				'prefer-shadcn-command',
				'Example.svelte'
			)
		).toEqual([]);
	});
});

describe('layout shift diagnostics', () => {
	it.each([
		[
			'a field that appears when a box is ticked',
			'<label><input type="checkbox" bind:checked={dead} />Has died</label>{#if dead}<label>Year died<input bind:value={died} /></label>{/if}'
		],
		[
			'a field in an else branch',
			'{#if together}<span>Together</span>{:else}<label>Until<input bind:value={to} /></label>{/if}'
		],
		[
			'an error message that appears inside a form',
			'<form>{#if error}<p role="alert">{error}</p>{/if}<button>Save</button></form>'
		],
		['a conditional native select', '{#if more}<select><option>One</option></select>{/if}'],
		['a conditional textarea', '{#if more}<textarea bind:value={note}></textarea>{/if}'],
		['a conditional status message', '{#if saved}<p role="status">Saved</p>{/if}'],
		['a conditional log', '{#if busy}<ol role="log"><li>Step</li></ol>{/if}'],
		['a multi-token live role', '{#if saved}<p role="alert status">Saved</p>{/if}'],
		['an uppercase live role', '{#if saved}<div role="ALERT">Saved</div>{/if}'],
		['a conditional aria-live region', '{#if saved}<p aria-live="polite">Saved</p>{/if}'],
		[
			'a conditional Svelte component with aria-live',
			'{#if error}<Card.Content aria-live="polite">{error}</Card.Content>{/if}'
		],
		[
			'a conditional Svelte component with live role',
			'{#if error}<Alert.Root role="alert">{error}</Alert.Root>{/if}'
		],
		[
			'a conditional shared field component with aria-live reported once',
			'<script>import { Input } from \'#lib/components/ui/input/index.js\';</script>{#if more}<Input aria-live="polite" bind:value={name} />{/if}'
		],
		['a role written as an expression', '{#if error}<p role={"alert"}>{error}</p>{/if}'],
		[
			'a role chosen between live roles',
			'{#if note}<p role={error ? "alert" : "status"}>{note}</p>{/if}'
		],
		['a dynamic element with a static input tag', '{#if more}<svelte:element this="input" />{/if}'],
		[
			'a dynamic element with a literal input expression',
			'{#if more}<svelte:element this={"input"} />{/if}'
		],
		[
			'a dynamic element with a nullable input branch',
			"{#if more}<svelte:element this={show ? 'input' : null} />{/if}"
		],
		['a nullable live role branch', "{#if more}<p role={err ? 'alert' : null}>{err}</p>{/if}"],
		[
			'a conditional shared Input component',
			"<script>import { Input } from '#lib/components/ui/input/index.js';</script>{#if more}<Input bind:value={name} />{/if}"
		],
		[
			'a conditional namespace Input.Input component',
			"<script>import * as Input from '#lib/components/ui/input/index.js';</script>{#if more}<Input.Input bind:value={name} />{/if}"
		],
		[
			'a conditional namespace RadioGroup.Item component',
			'<script>import * as RadioGroup from \'#lib/components/ui/radio-group/index.js\';</script>{#if more}<RadioGroup.Item value="a" />{/if}'
		],
		[
			'a conditional shared Select',
			'<script>import * as Select from \'#lib/components/ui/select/index.js\';</script>{#if more}<Select.Root type="single"></Select.Root>{/if}'
		],
		[
			'a field shown only when a list is empty',
			'{#each names as name}<span>{name}</span>{:else}<input bind:value={first} />{/each}'
		],
		[
			'a conditional field inside a conditionally opened form',
			'{#if open}<form>{#if more}<input bind:value={name} />{/if}</form>{/if}'
		],
		[
			'a field inside a conditional element that may render a div instead of a form',
			"{#if open}<svelte:element this={asForm ? 'form' : 'div'}><input bind:value={name} /></svelte:element>{/if}"
		],
		[
			'a field inside a conditional element with a nullable form branch',
			"{#if open}<svelte:element this={asForm ? 'form' : null}><input bind:value={name} /></svelte:element>{/if}"
		]
	])('rejects %s', (_, code) => {
		const messages = lint(code, 'no-conditional-field', 'Example.svelte');
		expect(messages).toHaveLength(1);
		expect(messages[0]?.message).toContain('docs/agents/lint.md#no-conditional-field');
	});

	it.each([
		['a disabled field', '<label>Until<input bind:value={to} disabled={together} /></label>'],
		[
			'a conditional hidden input',
			'{#if editing}<input type="hidden" name="id" value={id} />{/if}'
		],
		['a conditional aria-live off region', '{#if note}<p aria-live="off">{note}</p>{/if}'],
		[
			'a conditional Select.Separator subpart',
			"<script>import * as Select from '#lib/components/ui/select/index.js';</script>{#if divider}<Select.Separator />{/if}"
		],
		[
			'a conditional named SelectSeparator subpart',
			"<script>import { SelectSeparator } from '#lib/components/ui/select/index.js';</script>{#if divider}<SelectSeparator />{/if}"
		],
		[
			'a conditional default-imported SelectSeparator subpart',
			"<script>import SelectSeparator from '#lib/components/ui/select/select-separator.svelte';</script>{#if divider}<SelectSeparator />{/if}"
		],
		['a reserved message slot', '<form><p role="alert">{error}</p><button>Save</button></form>'],
		[
			'a whole form opened conditionally',
			'{#if open}<form><input bind:value={name} /></form>{/if}'
		],
		[
			'a whole dialog opened conditionally',
			'{#if open}<dialog open><input bind:value={name} /></dialog>{/if}'
		],
		[
			'one field for each item in a list',
			'<form>{#each names as name}<input value={name} />{/each}</form>'
		],
		['a conditional note that is not live', '{#if note}<p role={"note"}>{note}</p>{/if}'],
		[
			'conditional components and text',
			'{#if parents}<PersonFields />{/if}{#if note}<p>{note}</p>{/if}'
		]
	])('accepts %s', (_, code) => {
		expect(lint(code, 'no-conditional-field', 'Example.svelte')).toEqual([]);
	});
});

describe('interface copy diagnostics', () => {
	it.each<[string, string, string]>([
		[
			'<p class="rel">Labels show how each person is related to Chue</p>',
			'Example.svelte',
			'describesInterface'
		],
		['<h3>All children, oldest first</h3>', 'Example.svelte', 'announcesOrder'],
		['<p>Children (oldest first)</p>', 'Example.svelte', 'announcesOrder'],
		['<p>All children, in birth order</p>', 'Example.svelte', 'announcesOrder'],
		['<p>Listed in chronological order</p>', 'Example.svelte', 'announcesOrder'],
		['<p>\n\tAll children, oldest\n\tfirst\n</p>', 'Example.svelte', 'announcesOrder'],
		['<p>\n\tClick\n\there to add\n</p>', 'Example.svelte', 'instructsObvious'],
		['<p>You can see every relative below.</p>', 'Example.svelte', 'instructsObvious'],
		['<p>\n\tThis\n\tpage shows your family\n</p>', 'Example.svelte', 'describesInterface'],
		[
			'const relativeTo = (x: string) => `Labels show how each person is related to ${x}`;',
			'messages.ts',
			'describesInterface'
		],
		["const allChildren = 'All children, oldest first';", 'messages.ts', 'announcesOrder'],
		['<input placeholder="Click here to find someone" />', 'Example.svelte', 'instructsObvious'],
		[
			"<button onclick={() => notify('This page shows your family')}>Go</button>",
			'Example.svelte',
			'describesInterface'
		],
		[
			"const hint = 'Colours show which marriage a child belongs to';",
			'messages.ts',
			'describesInterface'
		]
	])('rejects %s', (code, filename, messageId) => {
		const messages = lint(code, 'no-meta-copy', filename);
		expect(messages).toHaveLength(1);
		expect(messages[0]?.messageId).toBe(messageId);
		expect(messages[0]?.message).toContain('docs/agents/lint.md#no-meta-copy');
	});

	it.each<[string, string]>([
		['<h2>Nia Yang</h2><p>b. 1990</p><button>Show both on the cloth</button>', 'Example.svelte'],
		['<button>Oldest first</button><button>Newest first</button>', 'Example.svelte'],
		['<button>Sort in birth order</button>', 'Example.svelte'],
		['<p>Enter dates in chronological order.</p>', 'Example.svelte'],
		['<p>Before you can use sharing, verify your email.</p>', 'Example.svelte'],
		['<p class="numbers show">Nia Yang</p>', 'Example.svelte'],
		["<p class={'numbers show'}>Nia Yang</p>", 'Example.svelte'],
		[
			"const words = { legendEnded: 'Ended by death or divorce', legendBead: 'Birth order', older: 'Older than Nia' };",
			'messages.ts'
		],
		["const note = 'Their parents are partners'; const key = 'labels';", 'messages.ts'],
		['<h3>Children</h3><ol><li>Nia</li></ol>', 'Example.svelte']
	])('accepts names, values and actions in %s', (code, filename) => {
		expect(lint(code, 'no-meta-copy', filename)).toEqual([]);
	});
});
