import type { Rule } from 'eslint';
import type { CallExpression, Expression, NewExpression, SourceLocation, Super } from 'estree';
import type { AST, StyleContext } from 'svelte-eslint-parser';
import type { Node as StyleNode } from 'postcss';

const docs = 'https://github.com/Lomzem/hmongtree/blob/main/docs/agents/lint.md';

const metadata = (
	name: string,
	description: string,
	messages: Record<string, string>
): Rule.RuleMetaData => ({
	type: 'problem',
	docs: { description, url: `${docs}#${name}` },
	schema: [],
	messages
});

const noTryCatch: Rule.RuleModule = {
	meta: metadata('no-try-catch', 'Represent failures with Effect', {
		forbidden:
			'Use Effect.try or Effect.tryPromise to capture external failures, then compose typed recovery with Effect. See docs/agents/lint.md#no-try-catch.'
	}),
	create(context) {
		return {
			TryStatement(node) {
				context.report({ node, messageId: 'forbidden' });
			}
		};
	}
};

const noThrow: Rule.RuleModule = {
	meta: metadata('no-throw', 'Keep expected failures in the typed error channel', {
		forbidden:
			'Return Effect.fail with a typed domain error. Map failures at the framework boundary; Convex transaction aborts belong in the designated adapter. See docs/agents/lint.md#no-throw.'
	}),
	create(context) {
		return {
			ThrowStatement(node) {
				context.report({ node, messageId: 'forbidden' });
			}
		};
	}
};

const errorConstructors = new Set([
	'Error',
	'AggregateError',
	'EvalError',
	'RangeError',
	'ReferenceError',
	'SyntaxError',
	'TypeError',
	'URIError'
]);

const isErrorConstructor = (callee: Expression | Super) =>
	(callee.type === 'Identifier' && errorConstructors.has(callee.name)) ||
	(callee.type === 'MemberExpression' &&
		callee.object.type === 'Identifier' &&
		callee.object.name === 'globalThis' &&
		!callee.computed &&
		callee.property.type === 'Identifier' &&
		errorConstructors.has(callee.property.name));

const noErrorConstruction: Rule.RuleModule = {
	meta: metadata('no-error-construction', 'Use typed domain failures', {
		forbidden:
			'Define a tagged domain failure and return it through Effect.fail; capture SDK exceptions with Effect.try or Effect.tryPromise. See docs/agents/lint.md#no-error-construction.'
	}),
	create(context) {
		const check = (node: NewExpression | CallExpression) => {
			if (isErrorConstructor(node.callee)) {
				context.report({ node, messageId: 'forbidden' });
			}
		};
		return { NewExpression: check, CallExpression: check };
	}
};

interface SvelteStyleServices {
	getStyleContext: () => StyleContext;
	styleNodeLoc: (node: StyleNode) => Partial<SourceLocation>;
}

const hasStyleServices = (value: unknown): value is SvelteStyleServices =>
	typeof value === 'object' &&
	value !== null &&
	'getStyleContext' in value &&
	typeof value.getStyleContext === 'function' &&
	'styleNodeLoc' in value &&
	typeof value.styleNodeLoc === 'function';

const isSvelteElement = (value: unknown): value is AST.SvelteElement =>
	typeof value === 'object' && value !== null && 'type' in value && value.type === 'SvelteElement';

const noComments: Rule.RuleModule = {
	meta: metadata('no-comments', 'Keep explanations in documentation', {
		forbidden:
			'Express intent with names and small functions; move rationale to the relevant documentation. Inline suppression comments are also forbidden. See docs/agents/lint.md#no-comments.',
		style:
			'Use CSS, PostCSS, or SCSS so the comment policy can inspect style syntax. See docs/agents/lint.md#no-comments.'
	}),
	create(context) {
		const source = context.sourceCode;
		const reported = new Set<string>();
		const report = (comment: { loc?: SourceLocation | null }) => {
			if (!comment.loc) return;
			const key = `${comment.loc.start.line}:${comment.loc.start.column}`;
			if (reported.has(key)) return;
			reported.add(key);
			context.report({ loc: comment.loc, messageId: 'forbidden' });
		};
		const inspectStyle = () => {
			const services: unknown = source.parserServices;
			if (!hasStyleServices(services)) return;
			const style = services.getStyleContext();
			if (style.status === 'success') {
				style.sourceAst.walkComments((comment) => {
					const loc = services.styleNodeLoc(comment);
					if (loc.start && loc.end) report({ loc: { start: loc.start, end: loc.end } });
				});
				return;
			}
			if (style.status === 'unknown-lang') {
				context.report({ loc: { line: 1, column: 0 }, messageId: 'style' });
			}
		};
		return {
			SvelteHTMLComment(node: unknown) {
				if (typeof node !== 'object' || node === null || !('loc' in node)) return;
				if (!isSourceLocation(node.loc)) return;
				report({ loc: node.loc });
			},
			'Program:exit'() {
				source.getAllComments().forEach(report);
				inspectStyle();
			}
		};
	}
};

const isPosition = (value: unknown): value is SourceLocation['start'] =>
	typeof value === 'object' &&
	value !== null &&
	'line' in value &&
	typeof value.line === 'number' &&
	'column' in value &&
	typeof value.column === 'number';

const isSourceLocation = (value: unknown): value is SourceLocation =>
	typeof value === 'object' &&
	value !== null &&
	'start' in value &&
	isPosition(value.start) &&
	'end' in value &&
	isPosition(value.end);

const isExpression = (value: unknown): value is Expression =>
	typeof value === 'object' && value !== null && 'type' in value && typeof value.type === 'string';

type StringSetResult = { values: string[]; exhaustive: boolean };

const literalStrings = (value: unknown): StringSetResult => {
	if (!isExpression(value)) return { values: [], exhaustive: false };
	if (value.type === 'Literal') {
		return typeof value.value === 'string'
			? { values: [value.value], exhaustive: true }
			: { values: [], exhaustive: false };
	}
	if (value.type === 'TemplateLiteral') {
		const [quasi, ...rest] = value.quasis;
		const cooked = quasi?.value.cooked;
		return typeof cooked === 'string' && rest.length === 0
			? { values: [cooked], exhaustive: true }
			: { values: [], exhaustive: false };
	}
	if (value.type !== 'ConditionalExpression') return { values: [], exhaustive: false };
	const left = literalStrings(value.consequent);
	const right = literalStrings(value.alternate);
	return {
		values: [...left.values, ...right.values],
		exhaustive: left.exhaustive && right.exhaustive
	};
};

const attributeValues = (node: AST.SvelteElement, name: string): StringSetResult | undefined => {
	const attribute = node.startTag.attributes.find(
		(item): item is AST.SvelteAttribute => item.type === 'SvelteAttribute' && item.key.name === name
	);
	if (!attribute) return undefined;
	if (attribute.value.length !== 1) return { values: [], exhaustive: false };
	const [value] = attribute.value;
	if (value?.type === 'SvelteLiteral') return { values: [value.value], exhaustive: true };
	return value?.type === 'SvelteMustacheTag'
		? literalStrings(value.expression)
		: { values: [], exhaustive: false };
};

const staticTagNames = (node: AST.SvelteElement): StringSetResult => {
	if (node.kind === 'html') return { values: [node.name.name], exhaustive: true };
	if (node.kind !== 'special' || node.name.name !== 'svelte:element') {
		return { values: [], exhaustive: false };
	}
	const directive = node.startTag.attributes.find(
		(item): item is AST.SvelteSpecialDirective => item.type === 'SvelteSpecialDirective'
	);
	if (directive) return literalStrings(directive.expression);
	return attributeValues(node, 'this') ?? { values: [], exhaustive: false };
};

const isSelectElement = (node: AST.SvelteElement): boolean =>
	staticTagNames(node).values.includes('select');

const preferShadcnSelect: Rule.RuleModule = {
	meta: metadata('prefer-shadcn-select', 'Use the shared shadcn-svelte Select', {
		forbidden:
			"Import * as Select from '#lib/components/ui/select/index.js' and compose Select.Root, Trigger, Content, and Item. Preserve labels, bindings, form values, and keyboard behavior; see docs/agents/lint.md#prefer-shadcn-select."
	}),
	create(context) {
		return {
			SvelteElement(node: unknown) {
				if (isSvelteElement(node) && isSelectElement(node)) {
					context.report({ node: node.startTag, messageId: 'forbidden' });
				}
			}
		};
	}
};

const isDatalistElement = (node: AST.SvelteElement): boolean =>
	staticTagNames(node).values.includes('datalist');

const preferShadcnCommand: Rule.RuleModule = {
	meta: metadata('prefer-shadcn-command', 'Use the shared shadcn-svelte Command for search', {
		forbidden:
			"Compose Command (inside Popover for a combobox) from '#lib/components/ui/command/index.js' with a feature-owned fuzzy matcher instead of a native datalist. See docs/agents/lint.md#prefer-shadcn-command."
	}),
	create(context) {
		return {
			SvelteElement(node: unknown) {
				if (isSvelteElement(node) && isDatalistElement(node)) {
					context.report({ node: node.startTag, messageId: 'forbidden' });
				}
			}
		};
	}
};

const fieldTags = new Set(['input', 'select', 'textarea']);
const liveRoles = new Set(['alert', 'status', 'log']);
const boundaryTags = new Set(['form', 'dialog']);
const fieldComponentSource =
	/\/components\/ui\/(input|input-otp|textarea|select|checkbox|radio-group|switch)(?:\/|$)/;
const fieldDefaultSvelteFile =
	/\/(?:input|input-otp|input-otp-slot|textarea|select|select-trigger|checkbox|radio-group|radio-group-item|switch)\.svelte$/;
const fieldExportsByModule: Record<string, Set<string>> = {
	input: new Set(['Root', 'Input']),
	'input-otp': new Set(['Root', 'InputOTP', 'Slot', 'InputOTPSlot']),
	textarea: new Set(['Root', 'Textarea']),
	select: new Set(['Root', 'Select', 'Trigger', 'SelectTrigger']),
	checkbox: new Set(['Root', 'Checkbox']),
	'radio-group': new Set(['Root', 'RadioGroup', 'Item', 'RadioGroupItem']),
	switch: new Set(['Root', 'Switch'])
};

type ComponentRef = { object: string; property?: string };

const componentRef = (node: AST.SvelteElement): ComponentRef | undefined => {
	if (node.kind !== 'component') return undefined;
	const { name } = node;
	if (name.type === 'Identifier') return { object: name.name };
	if (name.type === 'SvelteMemberExpressionName' && name.object.type === 'Identifier') {
		return { object: name.object.name, property: name.property.name };
	}
	return undefined;
};

const isHiddenInput = (node: AST.SvelteElement, tag: string): boolean => {
	if (tag !== 'input') return false;
	const types = attributeValues(node, 'type');
	return (
		types !== undefined &&
		types.exhaustive &&
		types.values.length > 0 &&
		types.values.every((v) => v.toLowerCase() === 'hidden')
	);
};

const hasLiveRole = (node: AST.SvelteElement): boolean =>
	(attributeValues(node, 'role')?.values ?? []).some((value) =>
		value.split(/\s+/).some((token) => liveRoles.has(token.toLowerCase()))
	);

const hasActiveAriaLive = (node: AST.SvelteElement): boolean => {
	const result = attributeValues(node, 'aria-live');
	if (result === undefined) return false;
	return !(
		result.exhaustive &&
		result.values.length > 0 &&
		result.values.every((value) => value.trim().toLowerCase() === 'off')
	);
};

const isLiveRegion = (node: AST.SvelteElement): boolean =>
	hasLiveRole(node) || hasActiveAriaLive(node);

const isNativeField = (node: AST.SvelteElement): boolean =>
	staticTagNames(node).values.some((tag) => fieldTags.has(tag) && !isHiddenInput(node, tag));

const hasParent = (value: unknown): value is { parent: unknown } =>
	typeof value === 'object' && value !== null && 'parent' in value;

const isConditional = (value: unknown): boolean =>
	typeof value === 'object' &&
	value !== null &&
	'type' in value &&
	(value.type === 'SvelteIfBlock' || value.type === 'SvelteElseBlock');

const isBoundary = (value: unknown): boolean => {
	if (!isSvelteElement(value)) return false;
	const { values, exhaustive } = staticTagNames(value);
	return exhaustive && values.length > 0 && values.every((tag) => boundaryTags.has(tag));
};

const mountedConditionally = (node: AST.SvelteElement): boolean => {
	let at: unknown = node.parent;
	while (hasParent(at) && !isBoundary(at)) {
		if (isConditional(at)) return true;
		at = at.parent;
	}
	return false;
};

const importedName = (specifier: { imported: { type: string; name?: string; value?: unknown } }) =>
	specifier.imported.type === 'Identifier'
		? specifier.imported.name
		: String(specifier.imported.value);

const isFieldDefaultImportSource = (source: string): boolean =>
	!source.endsWith('.svelte') || fieldDefaultSvelteFile.test(source);

const isImportedFieldComponent = (
	ref: ComponentRef,
	directFields: Set<string>,
	namespaceFields: Map<string, Set<string>>
): boolean =>
	ref.property === undefined
		? directFields.has(ref.object)
		: (namespaceFields.get(ref.object)?.has(ref.property) ?? false);

const noConditionalField: Rule.RuleModule = {
	meta: metadata('no-conditional-field', 'Keep form fields and messages mounted', {
		forbidden:
			'Do not add or remove a form field or message with {#if}: controls after it can move. Keep it mounted and set disabled, or reserve the message space. See docs/agents/lint.md#no-conditional-field.'
	}),
	create(context) {
		const directFields = new Set<string>();
		const namespaceFields = new Map<string, Set<string>>();
		const components: { node: AST.SvelteElement; ref: ComponentRef }[] = [];
		return {
			ImportDeclaration(node) {
				const source = String(node.source.value);
				const match = fieldComponentSource.exec(source);
				const allowed = match?.[1] ? fieldExportsByModule[match[1]] : undefined;
				if (!allowed) return;
				for (const specifier of node.specifiers) {
					if (specifier.type === 'ImportDefaultSpecifier' && isFieldDefaultImportSource(source))
						directFields.add(specifier.local.name);
					if (specifier.type === 'ImportNamespaceSpecifier')
						namespaceFields.set(specifier.local.name, allowed);
					if (specifier.type === 'ImportSpecifier' && allowed.has(importedName(specifier) ?? '')) {
						directFields.add(specifier.local.name);
					}
				}
			},
			SvelteElement(node: unknown) {
				if (!isSvelteElement(node) || !mountedConditionally(node)) return;
				if (isNativeField(node) || isLiveRegion(node)) {
					context.report({ node: node.startTag, messageId: 'forbidden' });
					return;
				}
				const ref = componentRef(node);
				if (ref !== undefined) components.push({ node, ref });
			},
			'Program:exit'() {
				for (const { node } of components.filter((item) =>
					isImportedFieldComponent(item.ref, directFields, namespaceFields)
				)) {
					context.report({ node: node.startTag, messageId: 'forbidden' });
				}
			}
		};
	}
};

const metaCopyPatterns: [RegExp, string][] = [
	[
		/\b(labels?|icons?|colou?rs?|badges?|lines?|threads?|beads?|numbers?|this (?:page|panel|list|section|view|screen|card|tree))\s+(?:show|shows|mean|means|indicate|indicates|display|displays|represent|represents|tell|tells)\b/i,
		'describesInterface'
	],
	[
		/\b(?:click|tap|press) (?:here|below|above)\b|\bhere you can\b|(?:^|[.!?]\s+)you can (?:see|use|find|view)\b/i,
		'instructsObvious'
	],
	[
		/(?:,\s*|\(\s*|\b(?:shown|displayed|listed|ordered|sorted|arranged)\s+)(?:oldest|youngest|newest|latest|earliest) first\b|\b(?:sorted|ordered|arranged|listed) (?:by|from)\b|(?:^|,\s*|\b(?:shown|displayed|listed|ordered|sorted|arranged)\s+)in (?:alphabetical|chronological|birth) order\b/i,
		'announcesOrder'
	]
];

const copyAttributes = new Set([
	'placeholder',
	'title',
	'alt',
	'label',
	'aria-label',
	'aria-description',
	'aria-valuetext'
]);

const attributeNameOf = (node: unknown): string | undefined => {
	if (typeof node !== 'object' || node === null || !('type' in node)) return undefined;
	if (node.type !== 'SvelteAttribute' || !('key' in node)) return undefined;
	const key = node.key;
	return typeof key === 'object' && key !== null && 'name' in key && typeof key.name === 'string'
		? key.name
		: undefined;
};

const isFunctionNode = (value: unknown): boolean =>
	typeof value === 'object' &&
	value !== null &&
	'type' in value &&
	(value.type === 'ArrowFunctionExpression' || value.type === 'FunctionExpression');

const enclosingAttributeName = (node: unknown): string | undefined => {
	let at: unknown = hasParent(node) ? node.parent : undefined;
	while (at !== undefined && at !== null) {
		if (isFunctionNode(at) || isSvelteElement(at)) return undefined;
		const name = attributeNameOf(at);
		if (name !== undefined) return name;
		at = hasParent(at) ? at.parent : undefined;
	}
	return undefined;
};

const metaCopyIn = (text: string) => {
	const normalized = text.trim().replace(/\s+/g, ' ');
	return normalized.includes(' ')
		? metaCopyPatterns.find(([pattern]) => pattern.test(normalized))?.[1]
		: undefined;
};

const textOf = (node: unknown): string | undefined => {
	if (typeof node !== 'object' || node === null || !('type' in node)) return undefined;
	const attr = enclosingAttributeName(node);
	if (attr !== undefined && !copyAttributes.has(attr)) return undefined;
	if ((node.type === 'SvelteText' || node.type === 'SvelteLiteral') && 'value' in node)
		return typeof node.value === 'string' ? node.value : undefined;
	if (node.type === 'Literal' && 'value' in node && typeof node.value === 'string')
		return node.value;
	if (
		node.type === 'TemplateElement' &&
		'value' in node &&
		typeof node.value === 'object' &&
		node.value !== null &&
		'cooked' in node.value
	)
		return typeof node.value.cooked === 'string' ? node.value.cooked : undefined;
	return undefined;
};

const noMetaCopy: Rule.RuleModule = {
	meta: metadata('no-meta-copy', 'Keep interface copy to names, values, and actions', {
		describesInterface:
			'Remove text that explains what the interface already shows; put a real meaning in a legend entry or an accessible name. See docs/agents/lint.md#no-meta-copy.',
		instructsObvious:
			'Remove the instruction; name the control by what it does. See docs/agents/lint.md#no-meta-copy.',
		announcesOrder:
			'Remove the ordering note; show order through structure (an ordered list, numbers, or position). See docs/agents/lint.md#no-meta-copy.'
	}),
	create(context) {
		const check = (node: unknown) => {
			const text = textOf(node);
			const messageId = text === undefined ? undefined : metaCopyIn(text);
			if (
				!messageId ||
				typeof node !== 'object' ||
				node === null ||
				!('loc' in node) ||
				!isSourceLocation(node.loc)
			)
				return;
			context.report({ loc: node.loc, messageId });
		};
		return { SvelteText: check, SvelteLiteral: check, Literal: check, TemplateElement: check };
	}
};

export default {
	meta: { name: 'hmongtree', version: '1.0.0' },
	rules: {
		'no-try-catch': noTryCatch,
		'no-throw': noThrow,
		'no-error-construction': noErrorConstruction,
		'no-comments': noComments,
		'prefer-shadcn-select': preferShadcnSelect,
		'prefer-shadcn-command': preferShadcnCommand,
		'no-conditional-field': noConditionalField,
		'no-meta-copy': noMetaCopy
	}
};
