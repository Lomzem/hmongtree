(() => {
	const controls =
		'input:not([type=hidden]), button, select, textarea, [role~=alert], [role~=status], [role~=log], [aria-live]:not([aria-live=off])';
	const describe = (el) => {
		const tag = el.tagName ? el.tagName.toLowerCase() : 'document';
		const id = el.id ? `#${el.id}` : '';
		const role = el.getAttribute?.('role');
		const slot = el.getAttribute?.('data-slot');
		const name = el.getAttribute?.('name');
		const attrs = [
			role ? `[role=${role}]` : '',
			slot ? `[data-slot=${slot}]` : '',
			name ? `[name=${name}]` : ''
		].join('');
		return `${tag}${id}${attrs}`;
	};
	const box = (r) =>
		`${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
	const scrollers = (root) => {
		const list = [document.scrollingElement, ...root.querySelectorAll('*')];
		for (let el = root; el; el = el.parentElement) list.push(el);
		return list.filter(Boolean);
	};
	const shifts = [];
	new PerformanceObserver((list) => shifts.push(...list.getEntries())).observe({
		type: 'layout-shift'
	});
	const settle = () =>
		Promise.all(
			document
				.getAnimations()
				.filter(
					(a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity
				)
				.map((a) => a.finished.catch(() => null))
		).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
	const sampleGeometry = (s) => {
		for (const [el, a] of s.rects) {
			if (!el.isConnected) continue;
			const b = el.getBoundingClientRect();
			const d = Math.max(
				Math.abs(a.left - b.left),
				Math.abs(a.top - b.top),
				Math.abs(a.width - b.width),
				Math.abs(a.height - b.height)
			);
			if (d > 0.5 && d > (s.worst.get(el)?.d ?? 0)) s.worst.set(el, { d, a, b });
		}
	};
	const sampleControls = (s) => {
		const now = document.querySelector(s.selector);
		const current = new Set(now ? now.querySelectorAll(controls) : []);
		for (const el of s.controls) {
			if (!current.has(el)) s.removed.add(describe(el));
		}
		for (const el of current) {
			if (!s.controls.has(el)) s.added.add(describe(el));
		}
	};
	const probe = {
		state: null,
		rafId: null,
		settle,
		stop() {
			if (this.rafId !== null) {
				cancelAnimationFrame(this.rafId);
				this.rafId = null;
			}
		},
		arm(selector) {
			this.stop();
			this.state = null;
			const root = document.querySelector(selector);
			if (!root) return `no element matches ${selector}`;
			const visible = [root, ...root.querySelectorAll('*')].filter((el) => {
				const r = el.getBoundingClientRect();
				return r.width > 0 || r.height > 0;
			});
			if (visible.length === 0) return `${selector} has nothing visible to measure`;
			shifts.length = 0;
			this.state = {
				selector,
				root,
				rects: new Map(visible.map((el) => [el, el.getBoundingClientRect()])),
				controls: new Set(root.querySelectorAll(controls)),
				scroll: new Map(scrollers(root).map((el) => [el, [el.scrollLeft, el.scrollTop]])),
				worst: new Map(),
				added: new Set(),
				removed: new Set()
			};
			const loop = () => {
				if (!this.state) {
					this.rafId = null;
					return;
				}
				this.sample();
				this.rafId = requestAnimationFrame(loop);
			};
			this.rafId = requestAnimationFrame(loop);
			return `armed ${visible.length} elements`;
		},
		sample() {
			if (!this.state) return;
			sampleGeometry(this.state);
			sampleControls(this.state);
		},
		watch(ms = 600) {
			if (!this.state) return Promise.resolve();
			const end = performance.now() + ms;
			return new Promise((done) => {
				const tick = () => {
					if (this.state && performance.now() < end) requestAnimationFrame(tick);
					else {
						this.sample();
						done();
					}
				};
				requestAnimationFrame(tick);
			});
		},
		report() {
			const s = this.state;
			this.stop();
			if (!s) return ['not armed'];
			this.sample();
			const out = [];
			for (const [el, [x, y]] of s.scroll) {
				if (el.isConnected && (el.scrollLeft !== x || el.scrollTop !== y))
					out.push(`scroll changed on ${describe(el)}: measurement contaminated, re-arm`);
			}
			if (!s.root.isConnected) out.push(`${s.selector} was replaced`);
			for (const [el, w] of s.worst) out.push(`${describe(el)} ${box(w.a)} -> ${box(w.b)}`);
			for (const desc of s.removed) out.push(`removed ${desc}`);
			for (const desc of s.added) out.push(`added ${desc}`);
			const now = document.querySelector(s.selector);
			for (const e of shifts) {
				if ((e.sources ?? []).some((src) => src.node && now?.contains(src.node)))
					out.push(`layout-shift entry ${e.value.toFixed(4)}`);
			}
			return out;
		}
	};
	window.__layout = probe;
	return 'layout probe ready';
})();
