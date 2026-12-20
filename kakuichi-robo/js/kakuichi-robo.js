/* カクイチクン：素材の読み込みと表示状態の制御。外部ライブラリ・インラインスクリプトは使用しない。 */
(function (global) {
	'use strict';
	const scriptUrl =
		document.currentScript?.src || new URL('js/kakuichi-robo.js', document.baseURI).href;
	const defaultAssets = new URL('../assets/', scriptUrl);
	const cache = new Map();
	let serial = 0;
	const expressions = Object.freeze([
		'normal',
		'smile',
		'happy',
		'thinking',
		'worried',
		'surprised',
		'sorry',
		'wink',
	]);
	const poses = Object.freeze([
		'normal',
		'wave',
		'bow',
		'point',
		'explain',
		'think',
		'cheer',
		'sit',
		'inspect',
		'clap',
	]);
	const views = Object.freeze(['front', 'three-quarter', 'side', 'back']);
	const motions = Object.freeze([
		'idle',
		'walk',
		'look-around',
		'jump',
		'stretch',
		'run',
		'grabbed',
		'grabbed-body',
		'land',
		'pet',
		'rest',
		'sleep',
		'yawn',
		'trip',
		'celebrate',
		'wave',
		'thinking',
		'speaking',
		'complete',
		'error',
	]);
	const states = Object.freeze({
		normal: ['normal', 'normal', 'idle'],
		idle: ['normal', 'normal', 'idle'],
		walking: ['smile', 'normal', 'walk'],
		'looking-around': ['thinking', 'inspect', 'look-around'],
		jumping: ['happy', 'cheer', 'jump'],
		stretching: ['smile', 'cheer', 'stretch'],
		fleeing: ['surprised', 'normal', 'run'],
		grabbed: ['worried', 'cheer', 'grabbed'],
		landing: ['smile', 'normal', 'land'],
		'grabbed-head': ['worried', 'cheer', 'grabbed'],
		'grabbed-body': ['surprised', 'normal', 'grabbed-body'],
		petting: ['happy', 'normal', 'pet'],
		resting: ['smile', 'sit', 'rest'],
		yawning: ['surprised', 'normal', 'yawn'],
		sleeping: ['sorry', 'sit', 'sleep'],
		waking: ['surprised', 'normal', 'land'],
		tripping: ['surprised', 'normal', 'trip'],
		shy: ['wink', 'normal', 'idle'],
		celebrating: ['happy', 'clap', 'celebrate'],
		happy: ['happy', 'cheer', 'complete'],
		greeting: ['wink', 'wave', 'wave'],
		thinking: ['thinking', 'think', 'thinking'],
		speaking: ['smile', 'explain', 'speaking'],
		success: ['smile', 'normal', 'complete'],
		complete: ['smile', 'normal', 'complete'],
		error: ['worried', 'normal', 'error'],
	});
	const labels = {
		normal: '待機',
		idle: '待機',
		walking: '歩行',
		'looking-around': '周囲を見回す',
		jumping: 'ジャンプ',
		stretching: '伸びをする',
		fleeing: 'びっくりして逃げる',
		grabbed: 'つかまれている',
		'grabbed-head': '頭をつかまれている',
		'grabbed-body': '胴体をつかまれている',
		landing: '着地',
		petting: 'なでられて喜ぶ',
		resting: '休憩',
		yawning: 'あくび',
		sleeping: '居眠り',
		waking: '目を覚ます',
		tripping: 'つまずく',
		shy: '照れ笑い',
		celebrating: '保存をお祝い',
		happy: '大喜び',
		greeting: 'ご挨拶',
		thinking: '考え中',
		speaking: '回答中',
		success: '完了',
		complete: '完了',
		error: 'エラー',
	};

	function choice(value, values, name) {
		if (!values.includes(value)) throw new RangeError(`${name}の値が不正です：${String(value)}`);
		return value;
	}

	/** 配布した静的SVGだけを同一オリジンから取得する。失敗をキャッシュし続けない。 */
	async function assetText(url) {
		if (!cache.has(url.href)) {
			const task = fetch(url, { credentials: 'same-origin' })
				.then((response) => {
					if (!response.ok) throw new Error('カクイチクンの素材を取得できませんでした。');
					return response.text();
				})
				.catch((error) => {
					cache.delete(url.href);
					throw error;
				});
			cache.set(url.href, task);
		}
		return cache.get(url.href);
	}

	/** スクリプト・イベント・外部参照を受け付けず、SVGの参照IDをインスタンスごとに分離する。 */
	function safeSvg(text, prefix) {
		const documentSvg = new DOMParser().parseFromString(text, 'image/svg+xml');
		const svg = documentSvg.documentElement;
		const tags = new Set([
			'svg',
			'g',
			'defs',
			'linearGradient',
			'stop',
			'clipPath',
			'path',
			'rect',
			'ellipse',
			'circle',
			'title',
			'desc',
			'image',
			'use',
		]);
		const attrs = new Set([
			'xmlns',
			'viewBox',
			'width',
			'height',
			'role',
			'aria-labelledby',
			'id',
			'x',
			'y',
			'x1',
			'x2',
			'y1',
			'y2',
			'cx',
			'cy',
			'rx',
			'ry',
			'r',
			'd',
			'fill',
			'stroke',
			'stroke-width',
			'stroke-linecap',
			'stroke-linejoin',
			'opacity',
			'offset',
			'stop-color',
			'stop-opacity',
			'transform',
			'clip-path',
			'href',
			'display',
			'data-expression',
			'data-view',
			'data-pose',
			'data-part',
		]);
		if (svg.localName !== 'svg' || svg.namespaceURI !== 'http://www.w3.org/2000/svg')
			throw new Error('SVGの形式が不正です。');
		const nodes = [svg, ...svg.querySelectorAll('*')];
		const ids = new Map();
		for (const node of nodes) {
			if (!tags.has(node.localName) || node.namespaceURI !== svg.namespaceURI)
				throw new Error('SVGに未許可の要素があります。');
			for (const attribute of node.attributes) {
				if (!attrs.has(attribute.name)) throw new Error('SVGに未許可の属性があります。');
				if (
					attribute.name === 'href' &&
					!/^#[\w-]+$/.test(attribute.value) &&
					!(
						node.localName === 'image' &&
						/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(attribute.value)
					)
				)
					throw new Error('SVGの外部参照は使用できません。');
				if (/url\(/i.test(attribute.value) && !/^url\(#[\w-]+\)$/.test(attribute.value))
					throw new Error('SVGの外部URLは使用できません。');
			}
			if (node.id) {
				if (ids.has(node.id)) throw new Error('SVGの識別子が重複しています。');
				ids.set(node.id, prefix + node.id);
			}
		}
		for (const node of nodes) {
			for (const attribute of [...node.attributes]) {
				let value = attribute.value;
				if (attribute.name === 'id') value = ids.get(value);
				else if (attribute.name === 'aria-labelledby')
					value = value
						.split(' ')
						.map((id) => ids.get(id) || '')
						.join(' ');
				else if (value.startsWith('#') && attribute.name === 'href')
					value = '#' + ids.get(value.slice(1));
				else if (value.startsWith('url(#'))
					value = value.replace(/url\(#([\w-]+)\)/g, (_, id) => `url(#${ids.get(id)})`);
				if (value !== attribute.value) node.setAttribute(attribute.name, value);
			}
		}
		return document.importNode(svg, true);
	}

	class KakuichiRobo {
		/** targetは専用の空要素を指定する。既存フォームの要素は書き換えない。 */
		constructor(target, options = {}) {
			this.element = typeof target === 'string' ? document.querySelector(target) : target;
			if (!(this.element instanceof HTMLElement))
				throw new TypeError('表示先の要素が見つかりません。');
			this.originalWidth = this.element.style.width;
			this.originalHidden = this.element.hidden;
			this.expression = 'normal';
			this.pose = 'normal';
			this.view = 'front';
			this.state = 'normal';
			this.motion = 'idle';
			this.playing = false;
			this.destroyed = false;
			this.element.classList.add('kakuichi-robo');
			this.element.setAttribute('role', 'img');
			this.element.setAttribute('aria-busy', 'true');
			this.element.setAttribute('aria-label', 'カクイチクンを読み込み中');
			this.setSize(options.size ?? 200);
			this.setState(options.state ?? 'normal', { animate: options.animate ?? true });
			if (options.expression) this.setExpression(options.expression);
			if (options.pose) this.setPose(options.pose);
			if (options.view) this.setView(options.view);
			const assets = new URL(options.assetsRoot || defaultAssets.href, document.baseURI);
			if (assets.origin !== location.origin)
				throw new Error('素材は同一オリジンに配置してください。');
			this.ready = this.load(
				new URL('svg/kakuichi-robo.svg', assets.href.endsWith('/') ? assets : assets.href + '/'),
			);
		}

		async load(url) {
			try {
				const text = await assetText(url);
				if (this.destroyed) return this;
				this.svg = safeSvg(text, `kr-${++serial}-`);
				this.svg.setAttribute('aria-hidden', 'true');
				this.element.replaceChildren(this.svg);
				this.element.removeAttribute('aria-busy');
				this.render();
				return this;
			} catch (error) {
				if (!this.destroyed) {
					this.element.removeAttribute('aria-busy');
					this.element.setAttribute('aria-label', 'カクイチクンを表示できません');
					this.element.textContent = '素材を読み込めませんでした';
				}
				throw error;
			}
		}

		/** 値は列挙した識別子だけを許可し、HTML文字列として挿入しない。 */
		setExpression(value) {
			this.expression = choice(value, expressions, '表情');
			return this.render();
		}
		setPose(value) {
			this.pose = choice(value, poses, 'ポーズ');
			return this.render();
		}
		setView(value) {
			this.view = choice(value, views, '向き');
			return this.render();
		}
		setState(value, options = {}) {
			choice(value, Object.keys(states), '状態');
			[this.expression, this.pose, this.motion] = states[value];
			this.state = value;
			this.playing = options.animate ?? true;
			this.render();
			return this.playing ? this.replay() : this;
		}
		start(motion = this.motion) {
			this.motion = choice(motion, motions, '動作');
			this.playing = true;
			this.render();
			return this.replay();
		}
		/** 完了などの単発動作も再実行できるよう、同じ状態への切替時は再生位置を戻す。 */
		replay() {
			this.svg?.getAnimations?.({ subtree: true }).forEach((animation) => {
				animation.currentTime = 0;
			});
			return this;
		}
		stop() {
			this.playing = false;
			return this.render();
		}
		setSize(value) {
			if (typeof value !== 'number' || !Number.isFinite(value) || value < 16 || value > 2048)
				throw new RangeError('サイズは16～2048の数値で指定してください。');
			this.element.style.width = `${value}px`;
			return this;
		}
		/** 視線は正規化された数値だけを許可し、ロゴを変形・反転せず目と頭を小さく動かす。 */
		setGaze(x, y) {
			if (!Number.isFinite(x) || !Number.isFinite(y))
				throw new TypeError('視線は有限の数値で指定してください。');
			const horizontal = Math.max(-1, Math.min(1, x));
			const vertical = Math.max(-1, Math.min(1, y));
			this.element.style.setProperty('--kr-look-x', `${horizontal * 12}px`);
			this.element.style.setProperty('--kr-look-y', `${vertical * 8}px`);
			this.element.style.setProperty('--kr-head-tilt', `${horizontal * 2}deg`);
			return this;
		}
		show() {
			this.element.hidden = false;
			return this;
		}
		hide() {
			this.element.hidden = true;
			return this;
		}
		/** CSSと素材の役割を分け、表示状態はdata属性とSVGのdisplay属性で同期する。 */
		render() {
			if (this.destroyed) return this;
			Object.assign(this.element.dataset, {
				state: this.state,
				motion: this.motion,
				playing: String(this.playing),
				view: this.view,
			});
			this.element.setAttribute(
				'aria-label',
				`カクイチクン：${labels[this.state]}、表情 ${this.expression}、ポーズ ${this.pose}${this.view === 'front' ? '' : '（向きは暫定案）'}`,
			);
			if (!this.svg) return this;
			for (const [attribute, value] of [
				['view', this.view],
				['pose', this.pose],
				['expression', this.expression],
			]) {
				this.svg
					.querySelectorAll(`[data-${attribute}]`)
					.forEach((node) =>
						node.setAttribute('display', node.dataset[attribute] === value ? 'inline' : 'none'),
					);
			}
			return this;
		}
		/** 利用終了後はDOM参照を解放する。タイマー・常駐イベントは部品内で生成しない。 */
		destroy() {
			this.destroyed = true;
			this.svg = null;
			this.element.replaceChildren();
			this.element.classList.remove('kakuichi-robo');
			this.element.style.width = this.originalWidth;
			for (const name of ['--kr-look-x', '--kr-look-y', '--kr-head-tilt'])
				this.element.style.removeProperty(name);
			this.element.hidden = this.originalHidden;
			for (const name of [
				'role',
				'aria-label',
				'aria-busy',
				'data-state',
				'data-motion',
				'data-playing',
				'data-view',
			])
				this.element.removeAttribute(name);
		}
		static get expressions() {
			return expressions;
		}
		static get poses() {
			return poses;
		}
		static get views() {
			return views;
		}
		static get motions() {
			return motions;
		}
		static get states() {
			return Object.freeze(Object.keys(states));
		}
	}
	global.KakuichiRobo = KakuichiRobo;
})(window);
