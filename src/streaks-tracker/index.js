import WATCH_STREAKS_QUERY from './gql/watch-streaks.gql';
import FOLLOW_QUERY from './gql/follows.gql';
import STYLE_URL from './styles.scss';
import { applyStreakReads, isAtRisk, isLive, orderEntries } from './utils/parse.js';

const { createElement } = FrankerFaceZ.utilities.dom;

const CACHE_KEY = 'addon.streaks-tracker.cache';
const FOLLOW_CHUNK = 100;
const DEFAULT_REFRESH_SECONDS = 5 * 60;
const PAGE_LIST = 'Add-Ons > Streaks Tracker >> List';
const PAGE_BADGE = 'Add-Ons > Streaks Tracker >> Button Badge';
const PAGE_REFRESH = 'Add-Ons > Streaks Tracker >> Refresh';

const SETTING = {
	hideUnfollowed: 'addon.streaks-tracker.hide-unfollowed',
	minimumFollowed: 'addon.streaks-tracker.minimum-followed',
	minimumUnfollowed: 'addon.streaks-tracker.minimum-unfollowed',
	refresh: 'addon.streaks-tracker.refresh-seconds',
	expiringFirst: 'addon.streaks-tracker.expiring-first',
	pendingFirst: 'addon.streaks-tracker.pending-first',
	groupLive: 'addon.streaks-tracker.group-live',
	sort: 'addon.streaks-tracker.sort',
	showFollow: 'addon.streaks-tracker.show-follow',
	showSave: 'addon.streaks-tracker.show-save',
	stamp: 'addon.streaks-tracker.stamp',
	expiresCountdown: 'addon.streaks-tracker.expires-countdown',
	showBadge: 'addon.streaks-tracker.show-badge',
	badgePending: 'addon.streaks-tracker.badge-pending'
};

// Twitch watch-streak flame (viewBox 0 0 20 20), the icon used on streak rows.
const FLAME_PATH = 'M11 4.5L9 2L4.80069 6.8992C3.63871 8.25484 3 9.98143 3 11.7669C3 15.2094 5.79065 18 9.23308 18H10.8803C14.2601 18 17 15.2601 17 11.8803C17 10.0192 16.3475 8.21702 15.1561 6.78728L12 3L11 4.5ZM6.3192 8.20078L9 5L11 7.5L12 6L13.6196 8.06765C14.5115 9.13795 15 10.4871 15 11.8803C15 13.965 13.4516 15.688 11.4421 15.962C11.7975 15.4931 12 14.9133 12 14.3028C12 13.7831 11.8231 13.2789 11.4985 12.8731L10 11L8.50148 12.8731C8.17686 13.2789 8 13.7831 8 14.3028C8 14.9057 8.19744 15.4786 8.5446 15.9443C6.53418 15.6155 5 13.8704 5 11.7669C5 10.4589 5.46792 9.19394 6.3192 8.20078Z';

function flameSvg(sample) {
	const attrs = {
		viewBox: '0 0 20 20',
		fill: 'none',
		'aria-hidden': 'true'
	};

	if (sample && typeof sample.getAttribute === 'function') {
		const className = sample.getAttribute('class');
		if (className)
			attrs.className = className;
		const width = sample.getAttribute('width');
		const height = sample.getAttribute('height');
		if (width)
			attrs.width = width;
		if (height)
			attrs.height = height;
	} else if (sample != null) {
		attrs.width = String(sample);
		attrs.height = String(sample);
	}

	return createElement('svg', attrs, createElement('path', {
		d: FLAME_PATH,
		fill: 'currentColor',
		'fill-rule': 'evenodd',
		'clip-rule': 'evenodd'
	}));
}

function closeSvg() {
	return createElement('svg', {
		viewBox: '0 0 20 20',
		width: '20',
		height: '20',
		fill: 'none',
		'aria-hidden': 'true'
	}, createElement('path', {
		d: 'M5.5 5.5l9 9M14.5 5.5l-9 9',
		stroke: 'currentColor',
		'stroke-width': '1.5',
		'stroke-linecap': 'round'
	}));
}

function parsedTime(value) {
	if (typeof value !== 'string' || !value.trim())
		return null;

	const date = new Date(value);
	if (Number.isNaN(date.getTime()))
		return null;

	return date;
}

// Twitch sends expiresAt only for the recovery window. An empty value is
// not a deadline, and a time that has already passed is no longer that window.
function recoveryOpen(value) {
	const date = parsedTime(value);
	return !!date && date.getTime() > Date.now();
}

function browserLocales() {
	if (typeof navigator === 'undefined')
		return undefined;
	if (navigator.languages && navigator.languages.length)
		return navigator.languages;
	return navigator.language || undefined;
}

function formatStamp(value) {
	const date = parsedTime(value);
	if (!date)
		return null;

	// Date order follows the browser locale (month/day in the US, day/month
	// elsewhere). Time is always local 24-hour HH:MM, hour zero-padded.
	const hours = String(date.getHours()).padStart(2, '0');
	const minutes = String(date.getMinutes()).padStart(2, '0');

	try {
		return {
			date: date.toLocaleDateString(browserLocales(), {
				year: 'numeric',
				month: '2-digit',
				day: '2-digit'
			}),
			time: `${hours}:${minutes}`
		};
	} catch (err) { // An invalid locale throws. Leave the time off the row.
		return null;
	}
}

// Hours are the nearest hour once an hour or more is left. Under an hour,
// the nearest minute is used, and a last partial minute still counts as one.
function expiringCountdown(value) {
	const date = parsedTime(value);
	if (!date)
		return null;

	const remaining = date.getTime() - Date.now();
	if (remaining <= 0)
		return null;

	const minutesTotal = remaining / 60000;
	if (minutesTotal >= 60)
		return { count: Math.max(1, Math.round(minutesTotal / 60)), unit: 'hour' };

	return { count: Math.max(1, Math.min(59, Math.round(minutesTotal))), unit: 'minute' };
}

function humanState(state) {
	if (typeof state !== 'string')
		return null;

	const cleaned = state.trim();
	if (!cleaned)
		return null;

	const words = cleaned.toLowerCase().split('_').join(' ');
	return words.charAt(0).toUpperCase() + words.slice(1);
}

function clampMinimum(value) {
	const parsed = parseInt(value, 10);
	if (!Number.isFinite(parsed) || parsed < 0)
		return 0;
	if (parsed > 9999)
		return 9999;
	return parsed;
}

function channelName(entry) {
	return entry.displayName || entry.login;
}

class StreaksTracker extends Addon {
	constructor(...args) {
		super(...args);

		this.inject('settings');
		this.inject('site');
		this.inject('site.fine');
		this.inject('site.apollo');
		this.inject('site.router');
		this.inject('site.menu_button');

		this.onDocumentClick = this.onDocumentClick.bind(this);
		this.onDocumentKey = this.onDocumentKey.bind(this);
		this.onVisibility = this.onVisibility.bind(this);
		this.onNav = this.onNav.bind(this);

		this._open = false;
		this._timer = null;
		this._countdown = null;
		this._refreshing = null;
		this._request = 0;
		this._follows = new Map();
		this.view = {
			status: 'loading',
			entries: []
		};
		this.addSettings();
	}

	addSettings() {
		const listChanged = () => this.onListChanged();

		this.settings.add(SETTING.hideUnfollowed, {
			default: false,
			ui: {
				sort: 0,
				path: PAGE_LIST,
				title: 'Hide channels you don\'t follow',
				description: 'Channels you don\' follow will be excluded from the list and counter.',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.minimumFollowed, {
			default: 0,
			ui: {
				sort: 1,
				path: PAGE_LIST,
				title: 'Minimum streak count (following)',
				description: 'Hide a channel you follow when its streak is below this. 0 shows every channel.',
				component: 'setting-text-box',
				process: clampMinimum
			},
			changed: listChanged
		});

		this.settings.add(SETTING.minimumUnfollowed, {
			default: 0,
			ui: {
				sort: 2,
				path: PAGE_LIST,
				title: 'Minimum streak count (not following)',
				description: 'Hide a channel you do not follow when its streak is below this. 0 shows every channel.',
				component: 'setting-text-box',
				process: clampMinimum
			},
			changed: listChanged
		});

		this.settings.add(SETTING.expiringFirst, {
			default: true,
			ui: {
				sort: 3,
				path: PAGE_LIST,
				title: 'Move expiring streaks to the top',
				description: 'List channels that are at risk of losing the streak before the others.',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.pendingFirst, {
			default: true,
			ui: {
				sort: 4,
				path: PAGE_LIST,
				title: 'Move pending streaks to the top',
				description: 'List channels that have not had their current stream counted to the streak before others, but after expiring (if applicable).',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.groupLive, {
			default: true,
			ui: {
				sort: 5,
				path: PAGE_LIST,
				title: 'Group by live and offline',
				description: 'Within each of those groups, list live channels before offline channels. Turn this off to hide the Live and Offline labels.',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.sort, {
			default: 'count',
			ui: {
				sort: 6,
				path: PAGE_LIST,
				title: 'Sort within groups',
				description: 'Streak number puts the highest count first. Channel name is alphabetical (case-insensitive).',
				component: 'setting-select-box',
				data: [
					{ value: 'count', title: 'Streak count' },
					{ value: 'name', title: 'Channel name' }
				]
			},
			changed: listChanged
		});

		this.settings.add(SETTING.showFollow, {
			default: true,
			ui: {
				sort: 7,
				path: PAGE_LIST,
				title: 'Show following hints',
				description: 'Show Following or Not Following next to the channel name.',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.showSave, {
			default: true,
			ui: {
				sort: 8,
				path: PAGE_LIST,
				title: 'Show save link',
				description: 'Show while a streak is still inside Twitch\'s recovery window.',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.stamp, {
			default: 'datetime',
			ui: {
				sort: 9,
				path: PAGE_LIST,
				title: 'Status detail',
				description: 'How much detail to show for counted and expiring streaks.',
				component: 'setting-select-box',
				data: [
					{ value: 'datetime', title: 'Date and Time' },
					{ value: 'date', title: 'Just Date' },
					{ value: 'none', title: 'Neither' }
				]
			},
			changed: listChanged
		});

		this.settings.add(SETTING.expiresCountdown, {
			default: true,
			ui: {
				sort: 10,
				path: PAGE_LIST,
				title: 'Expiring countdown',
				description: 'Show a countdown for expiring streaks instead of the specific date and time.',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.showBadge, {
			default: true,
			ui: {
				sort: 0,
				path: PAGE_BADGE,
				title: 'Show button badge',
				description: 'Show a count on the Watch Streaks button. By default, the count is just expiring streaks.',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.badgePending, {
			default: true,
			ui: {
				sort: 1,
				path: PAGE_BADGE,
				title: 'Include pending streaks',
				description: 'Include streaks that are pending in the count. A streak that is both pending and expiring is only counted once.',
				component: 'setting-check-box'
			},
			changed: listChanged
		});

		this.settings.add(SETTING.refresh, {
			default: DEFAULT_REFRESH_SECONDS,
			ui: {
				sort: 0,
				path: PAGE_REFRESH,
				title: 'Auto-refresh',
				description: 'How often to reload streaks while this tab is visible.',
				component: 'setting-select-box',
				data: [
					{ value: 60, title: '1 minute' },
					{ value: 120, title: '2 minutes' },
					{ value: 300, title: '5 minutes' },
					{ value: 600, title: '10 minutes' },
					{ value: 900, title: '15 minutes' },
					{ value: 1800, title: '30 minutes' }
				]
			},
			changed: () => this.schedule()
		});
	}

	onListChanged() {
		if (this.needsFollows() && this.view.entries.length)
			this.loadFollows(this.view.entries, this._request);
		this.renderAll();
		this.scheduleCountdown();
	}

	flag(key) {
		return !!this.settings.get(key);
	}

	minimumCount(key) {
		return clampMinimum(this.settings.get(key));
	}

	stampMode() {
		const value = this.settings.get(SETTING.stamp);
		if (value === 'date' || value === 'none')
			return value;
		return 'datetime';
	}

	refreshMs() {
		const seconds = Number(this.settings.get(SETTING.refresh));
		if (!Number.isFinite(seconds) || seconds < 60)
			return DEFAULT_REFRESH_SECONDS * 1000;
		return seconds * 1000;
	}

	// Follow tags need the query while the dialog is open. Hiding unfollowed
	// channels, or using a different minimum for them, also needs it while
	// the dialog is closed, so the badge matches.
	needsFollows() {
		if (this.flag(SETTING.hideUnfollowed))
			return true;
		if (this.minimumCount(SETTING.minimumFollowed) !== this.minimumCount(SETTING.minimumUnfollowed))
			return true;
		return this._open && this.flag(SETTING.showFollow);
	}

	shownEntries() {
		const followedMin = this.minimumCount(SETTING.minimumFollowed);
		const unfollowedMin = this.minimumCount(SETTING.minimumUnfollowed);
		const unknownMin = Math.min(followedMin, unfollowedMin);
		const hideUnfollowed = this.flag(SETTING.hideUnfollowed);
		const filtered = [];
		for (const entry of this.view.entries) {
			const known = this._follows && this._follows.has(entry.channelId);
			const following = known && this._follows.get(entry.channelId);
			if (hideUnfollowed && known && !following)
				continue;
			const minimum = known ? (following ? followedMin : unfollowedMin) : unknownMin;
			if (entry.value < minimum)
				continue;
			filtered.push(entry);
		}

		return orderEntries(filtered, {
			expiringFirst: this.flag(SETTING.expiringFirst),
			pendingFirst: this.flag(SETTING.pendingFirst),
			groupLive: this.flag(SETTING.groupLive),
			sort: this.settings.get(SETTING.sort) === 'name' ? 'name' : 'count'
		});
	}

	onEnable() {
		this.installStyle();
		document.addEventListener('click', this.onDocumentClick, true);
		document.addEventListener('keydown', this.onDocumentKey, true);
		document.addEventListener('visibilitychange', this.onVisibility);

		this.NavBar = this.fine.define('nav-bar');
		this.NavBar.on('mount', this.onNav);
		this.NavBar.on('update', this.onNav);
		this.NavBar.ready(() => this.mountAll());
		this.mountAll();

		this.restoreCache();
		this.refresh();
		this.schedule();
	}

	onDisable() {
		clearTimeout(this._timer);
		this._timer = null;
		clearTimeout(this._countdown);
		this._countdown = null;
		this._request++;

		document.removeEventListener('click', this.onDocumentClick, true);
		document.removeEventListener('keydown', this.onDocumentKey, true);
		document.removeEventListener('visibilitychange', this.onVisibility);

		if (this.NavBar) {
			this.NavBar.off('mount', this.onNav);
			this.NavBar.off('update', this.onNav);
		}

		for (const anchor of document.querySelectorAll('.streaks-tracker-anchor'))
			anchor.remove();

		if (this.styleLink) {
			this.styleLink.remove();
			this.styleLink = null;
		}
	}

	installStyle() {
		if (this.styleLink)
			return;

		this.styleLink = createElement('link', {
			href: STYLE_URL,
			rel: 'stylesheet',
			type: 'text/css',
			id: 'streaks-tracker-style'
		});
		document.head.appendChild(this.styleLink);
	}

	t(key, fallback, data) {
		return this.i18n.t(key, fallback, data);
	}

	formatCount(value) {
		if (this.i18n && this.i18n.formatNumber)
			return this.i18n.formatNumber(value);
		return String(value);
	}

	readCache() {
		let stored;
		try {
			stored = this.settings.provider.get(CACHE_KEY);
		} catch (err) { // A broken store should not surface another account's list.
			this.log.error('Could not read the watch streak cache.', err && err.message ? err.message : err);
			return null;
		}

		if (!stored || stored.userId == null)
			return null;
		if (!Array.isArray(stored.allRows) || !Array.isArray(stored.needsRows))
			return null;

		return {
			userId: String(stored.userId),
			allRows: stored.allRows,
			needsRows: stored.needsRows
		};
	}

	writeCache(cache) {
		try {
			this.settings.provider.set(CACHE_KEY, {
				userId: cache.userId,
				allRows: cache.allRows,
				needsRows: cache.needsRows
			});
		} catch (err) { // Quota errors leave the on-screen list in place.
			this.log.error('Could not store the watch streak cache.', err && err.message ? err.message : err);
		}
	}

	dropCache() {
		try {
			if (this.settings.provider.delete)
				this.settings.provider.delete(CACHE_KEY);
			else
				this.settings.provider.set(CACHE_KEY, null);
		} catch (err) { // Ignore a store that cannot delete. The list is already cleared.
			this.log.debug('Could not drop the watch streak cache.', err && err.message ? err.message : err);
		}
	}

	restoreCache() {
		const user = this.site.getUser();
		if (!user || user.id == null) {
			this.view = { status: 'signed-out', entries: [] };
			this.renderAll();
			return;
		}

		const cache = this.readCache();
		if (!cache)
			return;

		if (cache.userId !== String(user.id)) {
			this.dropCache();
			return;
		}

		this.showCache(cache);
	}

	showCache(cache) {
		const applied = applyStreakReads(cache, {
			ok: true,
			data: { currentUser: { id: cache.userId }, batchGetWatchStreaks: cache.allRows }
		}, {
			ok: true,
			data: { currentUser: { id: cache.userId }, batchGetWatchStreaks: cache.needsRows }
		});
		if (applied.kind !== 'ready')
			return false;

		this.view = {
			status: 'ready',
			userId: applied.userId,
			entries: applied.entries
		};
		this.renderAll();
		if (this.needsFollows())
			this.loadFollows(applied.entries, this._request);
		return true;
	}

	viewerId() {
		const user = this.site.getUser();
		if (!user || user.id == null)
			return null;
		return String(user.id);
	}

	// A failed read may keep the list only while it still belongs to the
	// signed-in user. A different id, or no user, clears it first.
	alignViewer() {
		const viewer = this.viewerId();
		if (!viewer) {
			this._follows = new Map();
			if (this.view.userId || this.view.status !== 'signed-out') {
				this.view = { status: 'signed-out', entries: [] };
				this.renderAll();
			}
			return;
		}

		const cache = this.readCache();
		if (cache && cache.userId !== viewer)
			this.dropCache();

		const kept = cache && cache.userId === viewer ? cache : null;
		const otherAccount = this.view.userId && this.view.userId !== viewer;
		if (otherAccount) {
			this._follows = new Map();
			this.view = { status: 'loading', entries: [] };
			this.renderAll();
			return;
		}

		if ((this.view.status === 'signed-out' || this.view.status === 'error') && kept) {
			this.showCache(kept);
			return;
		}

		if (this.view.status === 'signed-out') {
			this.view = { status: 'loading', entries: [] };
			this.renderAll();
		}
	}

	schedule() {
		clearTimeout(this._timer);
		this._timer = null;
		if (document.visibilityState !== 'visible')
			return;

		this._timer = setTimeout(() => {
			this._timer = null;
			this.refresh().finally(() => this.schedule());
		}, this.refreshMs());
	}

	onVisibility() {
		if (document.visibilityState !== 'visible') {
			clearTimeout(this._timer);
			this._timer = null;
			return;
		}

		this.refresh().finally(() => this.schedule());
	}

	refresh() {
		if (this._refreshing)
			return this._refreshing;

		this._refreshing = this.readStreaks().finally(() => {
			this._refreshing = null;
		});
		return this._refreshing;
	}

	async readFilter(filter) {
		try {
			const result = await this.apollo.client.query({
				query: WATCH_STREAKS_QUERY,
				variables: { filter },
				fetchPolicy: 'network-only'
			});
			if (!result || result.data == null)
				return { ok: false };

			return { ok: true, data: result.data };
		} catch (err) {
			const message = err && err.message ? err.message : 'unknown error';
			this.log.error(`Watch streak read failed (${filter}).`, message);
			return { ok: false };
		}
	}

	async readStreaks() {
		if (!this.apollo || !this.apollo.client) {
			this.log.error('Watch streak read failed. Apollo is not available.');
			return;
		}

		const request = ++this._request;
		this.alignViewer();
		const [allResult, needsResult] = await Promise.all([
			this.readFilter('ALL'),
			this.readFilter('NEEDS_PROGRESS')
		]);
		if (request !== this._request)
			return;

		const applied = applyStreakReads(this.readCache(), allResult, needsResult);
		if (applied.kind === 'failed') {
			this.log.debug('Keeping the last watch streak list.');
			const viewer = this.viewerId();
			const cache = this.readCache();
			if (viewer && cache && cache.userId === viewer) {
				if (this.view.userId === viewer && this.view.status === 'ready')
					return;
				if (this.showCache(cache))
					return;
			}

			this.view = viewer
				? { status: 'error', entries: [] }
				: { status: 'signed-out', entries: [] };
			this.renderAll();
			return;
		}

		if (applied.kind === 'signed-out') {
			this.dropCache();
			this._follows = new Map();
			this.view = { status: 'signed-out', entries: [] };
			this.renderAll();
			return;
		}

		const viewer = this.viewerId();
		if (viewer && viewer !== applied.userId) {
			this.dropCache();
			this.view = { status: 'loading', entries: [] };
			this.renderAll();
			return;
		}

		this.writeCache({
			userId: applied.userId,
			allRows: applied.allRows,
			needsRows: applied.needsRows
		});
		this.view = {
			status: 'ready',
			userId: applied.userId,
			entries: applied.entries
		};
		this.renderAll();
		if (this.needsFollows())
			this.loadFollows(applied.entries, request);
	}

	async loadFollows(entries, request) {
		const ids = [];
		const seen = new Set();
		for (const entry of entries) {
			if (!entry.channelId || seen.has(entry.channelId))
				continue;
			seen.add(entry.channelId);
			ids.push(entry.channelId);
		}

		const chunks = [];
		for (let index = 0; index < ids.length; index += FOLLOW_CHUNK)
			chunks.push(ids.slice(index, index + FOLLOW_CHUNK));

		let pages;
		try {
			pages = await Promise.all(chunks.map(chunk => this.readFollowChunk(chunk)));
		} catch (err) { // One failed chunk is already logged. Keep the tags we have.
			this.log.debug('Follow status read stopped.', err && err.message ? err.message : err);
			return;
		}
		if (request !== this._request)
			return;

		const follows = new Map();
		for (const page of pages) {
			if (!Array.isArray(page))
				continue;
			for (const user of page) {
				if (!user || user.id == null || !user.self)
					continue;
				follows.set(String(user.id), user.self.follower != null);
			}
		}
		this._follows = follows;
		this.renderAll();
	}

	async readFollowChunk(ids) {
		try {
			const result = await this.apollo.client.query({
				query: FOLLOW_QUERY,
				variables: { ids },
				fetchPolicy: 'network-only'
			});
			if (!result || result.data == null)
				return null;
			return result.data.users;
		} catch (err) {
			const message = err && err.message ? err.message : 'unknown error';
			this.log.error('Follow status read failed.', message);
			return null;
		}
	}

	onNav(inst) {
		this.mount(inst);
	}

	mountAll() {
		if (!this.NavBar)
			return;

		for (const inst of this.NavBar.instances)
			this.mount(inst);
	}

	mount(inst) {
		const root = this.fine && this.fine.getChildNode(inst);
		if (!root)
			return;

		let anchor = root.querySelector('.streaks-tracker-anchor');
		if (!anchor)
			anchor = this.buildAnchor();

		const container = this.menuContainer(root);
		if (!container) {
			anchor.remove();
			return;
		}

		this.placeAnchor(anchor, container);
	}

	// menu_button.jsx updateButton: .top-nav__menu, then the last
	// .tw-justify-content-end child, otherwise the menu's last child.
	// Prefer the box that holds both the icons and the user menu, so the
	// anchor is never inserted inside the avatar control.
	menuContainer(root) {
		const container = root.querySelector('.top-nav__menu');
		if (!container)
			return null;

		const toggle = container.querySelector('[data-a-target="user-menu-toggle"]');
		if (toggle) {
			let node = toggle.parentElement;
			while (node && node !== container) {
				if (node.querySelectorAll('button').length > 1)
					return node;
				node = node.parentElement;
			}
		}

		try {
			const userStuff = container.querySelector(':scope > .tw-justify-content-end:last-child');
			if (userStuff)
				return userStuff;
		} catch (err) { // :scope is missing in very old browsers.
			this.log.debug('Top-nav cluster lookup failed.', err && err.message ? err.message : err);
		}

		return container.lastElementChild || container;
	}

	// Beside FFZ, and always outside the avatar. FFZ reclaims the last slot
	// on its own updates, so inserting before it keeps this icon from trading
	// places with that button.
	placeBefore(container, anchor) {
		const ffz = container.querySelector('.ffz-top-nav');
		const ffzSlot = ffz && this.directChild(container, ffz);
		if (ffzSlot && ffzSlot !== anchor)
			return ffzSlot;

		const toggle = container.querySelector('[data-a-target="user-menu-toggle"]');
		const userSlot = toggle && this.directChild(container, toggle);
		if (userSlot && userSlot !== anchor)
			return userSlot;

		let before = container.lastElementChild;
		if (before && before.classList.contains('resize-detector'))
			before = before.previousElementSibling;
		if (before === anchor)
			return null;
		return before;
	}

	directChild(container, node) {
		let child = node;
		while (child && child.parentElement !== container)
			child = child.parentElement;
		return child;
	}

	placeAnchor(anchor, container) {
		const before = this.placeBefore(container, anchor);
		if (before !== anchor && (anchor.parentElement !== container || anchor.nextElementSibling !== before))
			container.insertBefore(anchor, before);
	}

	buildAnchor() {
		const label = this.t('addon.streaks-tracker.button', 'Watch Streaks');
		const anchor = createElement('div', { className: 'streaks-tracker-anchor' });
		const button = createElement('button', { type: 'button' }, flameSvg(20));
		button.addEventListener('click', event => this.onButtonClick(event));
		anchor.appendChild(createElement('div', { className: 'streaks-tracker-anchor__block' },
			createElement('div', { className: 'streaks-tracker-anchor__center' },
				createElement('div', { className: 'streaks-tracker-anchor__inline' }, button)
			)
		));
		anchor.appendChild(this.fallbackTip(label));
		return this.finishAnchor(anchor);
	}

	finishAnchor(anchor) {
		const popout = createElement('div', {
			className: 'streaks-tracker-popout',
			role: 'dialog',
			'aria-label': this.t('addon.streaks-tracker.menu', 'Watch Streaks')
		});
		anchor.appendChild(popout);
		if (this._open)
			this.fillPopout(popout);
		this.syncAnchor(anchor);
		return anchor;
	}

	fallbackTip(label) {
		return createElement('div', {
			className: 'streaks-tracker-tip',
			role: 'tooltip'
		},
		createElement('div', { className: 'streaks-tracker-tip-arrow', 'aria-hidden': 'true' }),
		label);
	}

	onButtonClick(event) {
		event.preventDefault();
		event.stopPropagation();
		if (this._open) {
			this.close();
			return;
		}

		this._open = true;
		this.renderAll();
		this.refresh();
		this.scheduleCountdown();
	}

	scheduleCountdown() {
		clearTimeout(this._countdown);
		this._countdown = null;
		if (!this._open || !this.flag(SETTING.expiresCountdown))
			return;

		this._countdown = setTimeout(() => {
			this._countdown = null;
			if (!this._open)
				return;
			this.renderAll();
			this.scheduleCountdown();
		}, 30 * 1000);
	}

	expiresText(entry) {
		if (this.flag(SETTING.expiresCountdown)) {
			const left = expiringCountdown(entry.expiresAt);
			if (left && left.unit === 'hour')
				return this.t('addon.streaks-tracker.expires-hours', 'Expiring in {count, plural, one {# hour} other {# hours}}', left);
			if (left)
				return this.t('addon.streaks-tracker.expires-minutes', 'Expiring in {count, plural, one {# minute} other {# minutes}}', left);
		}

		const mode = this.stampMode();
		if (mode === 'none')
			return null;

		const expires = formatStamp(entry.expiresAt);
		if (!expires)
			return null;
		if (mode === 'date')
			return this.t('addon.streaks-tracker.expires-date', 'Expiring on {date}', expires);
		return this.t('addon.streaks-tracker.expires', 'Expiring on {date} at {time}', expires);
	}

	renderAll() {
		for (const anchor of document.querySelectorAll('.streaks-tracker-anchor')) {
			if (this._open) {
				const popout = anchor.querySelector('.streaks-tracker-popout');
				if (popout)
					this.fillPopout(popout);
			}
			this.syncAnchor(anchor);
		}
	}

	syncOpen() {
		for (const anchor of document.querySelectorAll('.streaks-tracker-anchor'))
			this.syncAnchor(anchor);
	}

	syncAnchor(anchor) {
		const popout = anchor.querySelector('.streaks-tracker-popout');
		const button = anchor.querySelector('.streaks-tracker-anchor__inline > button');
		if (popout)
			popout.hidden = !this._open;
		anchor.classList.toggle('streaks-tracker-anchor--open', this._open);
		if (!button)
			return;

		if (this._open)
			button.setAttribute('aria-expanded', 'true');
		else
			button.removeAttribute('aria-expanded');
		button.setAttribute('aria-haspopup', 'dialog');
		button.setAttribute('aria-label', this.t('addon.streaks-tracker.button', 'Watch Streaks'));

		let badge = anchor.querySelector('.streaks-tracker-badge');
		const due = this.badgeCount();
		if (due > 0) {
			if (!badge) {
				badge = createElement('span', { className: 'onsite-notifications__badge streaks-tracker-badge' });
				button.insertAdjacentElement('afterend', badge);
			}
			badge.textContent = due > 99 ? '99+' : this.formatCount(due);
		} else if (badge)
			badge.remove();
	}

	badgeCount() {
		if (!this.flag(SETTING.showBadge))
			return 0;

		const includePending = this.flag(SETTING.badgePending);
		let count = 0;
		for (const entry of this.shownEntries()) {
			if (isAtRisk(entry) || (includePending && entry.due))
				count++;
		}
		return count;
	}

	fillPopout(popout) {
		const title = this.t('addon.streaks-tracker.menu', 'Watch Streaks');
		const closeLabel = this.t('addon.streaks-tracker.close', 'Close');
		const header = createElement('div', { className: 'streaks-tracker-header' },
			createElement('div', { className: 'streaks-tracker-mark', 'aria-hidden': 'true' }, flameSvg(20)),
			createElement('div', { className: 'streaks-tracker-heading' },
				createElement('h3', { className: 'streaks-tracker-title' }, title),
				createElement('p', { className: 'streaks-tracker-subtitle' }, this.subtitle())
			),
			createElement('div', { className: 'streaks-tracker-close-wrap' },
				createElement('button', {
					className: 'streaks-tracker-close',
					type: 'button',
					'aria-label': closeLabel,
					onclick: event => {
						event.preventDefault();
						event.stopPropagation();
						this.close();
					}
				}, closeSvg()),
				this.fallbackTip(closeLabel)
			)
		);

		const body = this.buildBody();
		const windowEl = createElement('div', {
			className: 'center-window streaks-tracker-window'
		}, header, body);

		popout.textContent = '';
		popout.appendChild(windowEl);
	}

	subtitle() {
		if (this.view.status === 'loading')
			return this.t('addon.streaks-tracker.loading', 'Loading streaks\u2026');
		if (this.view.status === 'signed-out')
			return this.t('addon.streaks-tracker.signed-out.short', 'Signed out');
		if (this.view.status === 'error')
			return this.t('addon.streaks-tracker.error.short', 'Could not load');

		const count = this.shownEntries().length;
		if (!count && this.view.entries.length)
			return this.t('addon.streaks-tracker.filtered.short', 'None match');
		if (!count)
			return this.t('addon.streaks-tracker.empty.short', 'No streaks');

		return this.t(
			'addon.streaks-tracker.count',
			'{count, plural, one {# streak} other {# streaks}}',
			{ count }
		);
	}

	buildBody() {
		if (this.view.status === 'loading' && !this.view.entries.length)
			return this.message(this.t('addon.streaks-tracker.loading', 'Loading streaks\u2026'));
		if (this.view.status === 'signed-out')
			return this.message(this.t('addon.streaks-tracker.signed-out', 'Sign in to see your watch streaks.'));
		if (this.view.status === 'error')
			return this.message(this.t('addon.streaks-tracker.error', 'Could not load watch streaks.'));

		const shown = this.shownEntries();
		if (!shown.length && this.view.entries.length)
			return this.message(this.t('addon.streaks-tracker.filtered', 'No streaks match these settings.'));
		if (!shown.length)
			return this.message(this.t('addon.streaks-tracker.empty', 'You have no watch streaks.'));

		const list = createElement('div', { className: 'scrollable-area streaks-tracker-list' });
		for (const entry of shown)
			list.appendChild(this.buildRow(entry));
		return list;
	}

	message(text) {
		return createElement('p', {
			className: 'center-window__empty-state streaks-tracker-message'
		}, text);
	}

	buildRow(entry) {
		const href = `/${encodeURIComponent(entry.login)}`;
		const channel = createElement('a', {
			className: 'streaks-tracker-channel persistent-notification',
			href,
			'data-login': entry.login
		},
		this.buildAvatar(entry),
		createElement('div', { className: 'streaks-tracker-copy persistent-notification__area' },
			createElement('div', { className: 'persistent-notification__body streaks-tracker-name' },
				createElement('span', { className: 'streaks-tracker-name-text' }, channelName(entry)),
				this.followTag(entry),
				this.expiringTag(entry)
			),
			this.buildDetail(entry)
		));
		channel.addEventListener('click', event => this.onRowClick(event));

		const parts = [channel];
		if (this.flag(SETTING.showSave) && recoveryOpen(entry.expiresAt))
			parts.push(this.buildSaveLink(entry));
		parts.push(createElement('div', { className: 'streaks-tracker-count' },
			flameSvg(16),
			createElement('span', null, this.formatCount(entry.value))
		));

		return createElement('div', { className: 'streaks-tracker-row' }, parts);
	}

	followTag(entry) {
		if (!this.flag(SETTING.showFollow))
			return null;
		if (!this._follows || !this._follows.has(entry.channelId))
			return null;

		const following = this._follows.get(entry.channelId);
		return createElement('span', {
			className: following
				? 'streaks-tracker-follow streaks-tracker-follow--yes'
				: 'streaks-tracker-follow streaks-tracker-follow--no'
		}, following
			? this.t('addon.streaks-tracker.following', 'Following')
			: this.t('addon.streaks-tracker.not-following', 'Not Following'));
	}

	expiringTag(entry) {
		if (!isAtRisk(entry))
			return null;

		return createElement('span', {
			className: 'streaks-tracker-follow streaks-tracker-risk'
		}, this.t('addon.streaks-tracker.expiring', 'Expiring'));
	}

	buildSaveLink(entry) {
		const href = `https://twitch.tv/save-streak/${encodeURIComponent(entry.login)}`;
		const link = createElement('a', {
			className: 'streaks-tracker-save',
			href,
			'data-login': entry.login
		}, this.t('addon.streaks-tracker.save', 'Save'));
		link.addEventListener('click', event => this.onSaveClick(event));
		return link;
	}

	buildAvatar(entry) {
		if (entry.profileImageURL) {
			const image = createElement('img', {
				className: 'persistent-notification__card-image streaks-tracker-avatar',
				src: entry.profileImageURL,
				alt: ''
			});
			image.addEventListener('error', () => {
				const fallback = this.fallbackAvatar(entry);
				if (image.parentNode)
					image.parentNode.replaceChild(fallback, image);
			});
			return image;
		}

		return this.fallbackAvatar(entry);
	}

	fallbackAvatar(entry) {
		const letter = channelName(entry).charAt(0);
		return createElement('span', {
			className: 'persistent-notification__card-image streaks-tracker-avatar streaks-tracker-fallback',
			'aria-hidden': 'true'
		}, letter);
	}

	buildDetail(entry) {
		const detail = createElement('div', { className: 'persistent-notification__detail-text' });
		const add = node => {
			if (detail.childNodes.length)
				detail.appendChild(document.createTextNode(' \u00b7 '));
			detail.appendChild(typeof node === 'string' ? document.createTextNode(node) : node);
		};

		if (this.flag(SETTING.groupLive)) {
			if (isLive(entry))
				add(createElement('span', { className: 'streaks-tracker-live' }, this.t('addon.streaks-tracker.live', 'Live')));
			else
				add(this.t('addon.streaks-tracker.offline', 'Offline'));
		}

		if (entry.due) {
			add(createElement('span', { className: 'streaks-tracker-due' }, this.t('addon.streaks-tracker.due', 'Pending')));
			return detail;
		}

		const state = humanState(entry.state);
		const lowered = state ? state.toLowerCase() : '';
		const expiring = entry.isSuspended || lowered === 'suspended' || lowered === 'expiring';
		// Active repeats the counted time. Suspended repeats the expiring time.
		if (state && lowered !== 'active' && !expiring)
			add(state);

		const mode = this.stampMode();
		const expiresText = this.expiresText(entry);
		if (expiresText) {
			add(createElement('span', { className: 'streaks-tracker-expires' }, expiresText));
			return detail;
		}
		if (formatStamp(entry.expiresAt) || expiring)
			return detail;

		if (mode === 'none')
			return detail;

		const counted = formatStamp(entry.achievedAt);
		if (counted) {
			const text = mode === 'date'
				? this.t('addon.streaks-tracker.counted-date', 'Counted on {date}', counted)
				: this.t('addon.streaks-tracker.counted', 'Counted on {date} at {time}', counted);
			add(text);
		}

		return detail;
	}

	onRowClick(event) {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return;

		const login = event.currentTarget && event.currentTarget.getAttribute('data-login');
		if (!login)
			return;

		event.preventDefault();
		try {
			this.router.navigate('user', { userName: login, channelView: 'Watch' });
		} catch (err) { // The router can be missing on a page that has no client navigation.
			window.location.assign(`/${encodeURIComponent(login)}`);
		}
		this.close();
	}

	onSaveClick(event) {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return;

		const login = event.currentTarget && event.currentTarget.getAttribute('data-login');
		if (!login)
			return;

		event.preventDefault();
		window.location.assign(`https://twitch.tv/save-streak/${encodeURIComponent(login)}`);
		this.close();
	}

	onDocumentClick(event) {
		if (!this._open)
			return;
		const target = event.target;
		if (target && target.closest && target.closest('.streaks-tracker-anchor'))
			return;
		this.close();
	}

	onDocumentKey(event) {
		if (this._open && event.key === 'Escape')
			this.close();
	}

	close() {
		if (!this._open)
			return;
		this._open = false;
		clearTimeout(this._countdown);
		this._countdown = null;
		for (const popout of document.querySelectorAll('.streaks-tracker-popout'))
			popout.textContent = '';
		this.syncOpen();
	}
}

StreaksTracker.register();
