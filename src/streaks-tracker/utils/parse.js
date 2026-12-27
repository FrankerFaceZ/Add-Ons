// Merges the ALL and NEEDS_PROGRESS payloads. This file does not touch FFZ.

function presentString(value) {
	return typeof value === 'string' && value.trim() ? value : null;
}

function parseCount(value) {
	if (value == null || value === '')
		return null;

	const count = typeof value === 'number' ? value : Number(value);
	if (!Number.isSafeInteger(count) || count < 0)
		return null;

	return count;
}

function parseStream(stream) {
	if (!stream || stream.id == null || stream.id === '')
		return null;

	const parsed = { id: String(stream.id) };
	const createdAt = presentString(stream.createdAt);
	if (createdAt)
		parsed.createdAt = createdAt;

	const game = stream.game;
	if (game) {
		const parsedGame = {};
		if (game.id != null && game.id !== '')
			parsedGame.id = String(game.id);

		const name = presentString(game.name);
		if (name)
			parsedGame.name = name;

		if (parsedGame.id || parsedGame.name)
			parsed.game = parsedGame;
	}

	return parsed;
}

function parseRow(row) {
	const channel = row && row.channel;
	if (!channel || channel.id == null || channel.id === '')
		return null;

	const login = presentString(channel.owner && channel.owner.login);
	if (!login)
		return null;

	const value = parseCount(row.value);
	if (value == null)
		return null;

	const entry = {
		channelId: String(channel.id),
		login: login.trim().toLowerCase(),
		value,
		due: false
	};

	const displayName = presentString(channel.displayName);
	if (displayName)
		entry.displayName = displayName;

	const image = channel.owner && channel.owner.profileImageURL;
	if (typeof image === 'string' && image.startsWith('https://'))
		entry.profileImageURL = image;

	const stream = parseStream(channel.stream);
	if (stream)
		entry.stream = stream;

	const achievedAt = presentString(row.achievedAt);
	if (achievedAt)
		entry.achievedAt = achievedAt;

	if (typeof row.isSuspended === 'boolean')
		entry.isSuspended = row.isSuspended;

	const state = presentString(row.state);
	if (state)
		entry.state = state;

	const expiresAt = presentString(row.expiresAt);
	if (expiresAt)
		entry.expiresAt = expiresAt;

	return entry;
}

function isLive(entry) {
	return !!(entry.stream && entry.stream.id);
}

// At risk means Twitch marked the streak suspended or expiring, or sent a
// recovery time. An empty expiresAt is not enough on its own.
function isAtRisk(entry) {
	if (!entry)
		return false;
	if (entry.isSuspended)
		return true;

	const state = typeof entry.state === 'string'
		? entry.state.trim().toLowerCase().split('_').join(' ')
		: '';
	if (state === 'suspended' || state === 'expiring')
		return true;

	if (typeof entry.expiresAt !== 'string' || !entry.expiresAt.trim())
		return false;

	return !Number.isNaN(new Date(entry.expiresAt).getTime());
}

function copyOptional(target, source, key) {
	if (source[key] == null || source[key] === '')
		delete target[key];
	else
		target[key] = source[key];
}

// Needs-progress replaces the stored row. A field that this response left
// out is removed, so an empty expiresAt cannot linger from an older read.
function overlayEntry(target, source, due) {
	target.login = source.login;
	target.value = source.value;
	target.due = due;
	copyOptional(target, source, 'displayName');
	copyOptional(target, source, 'profileImageURL');
	copyOptional(target, source, 'achievedAt');
	copyOptional(target, source, 'isSuspended');
	copyOptional(target, source, 'state');
	copyOptional(target, source, 'expiresAt');
	if (source.stream)
		target.stream = source.stream;
	else
		delete target.stream;
}

// NEEDS_PROGRESS wins on the due flag. Due means the channel is in that
// response and the row still has a stream id. A missing needs list does not
// change due flags that were already on the ALL rows.
function mergeWatchStreaks(allRows, needsRows) {
	const entries = new Map();

	if (Array.isArray(allRows)) {
		for (const row of allRows) {
			const entry = parseRow(row);
			if (entry)
				entries.set(entry.channelId, entry);
		}
	}

	if (!Array.isArray(needsRows))
		return [...entries.values()];

	const dueIds = new Set();
	for (const row of needsRows) {
		const entry = parseRow(row);
		if (!entry)
			continue;

		const due = isLive(entry);
		if (due)
			dueIds.add(entry.channelId);

		const previous = entries.get(entry.channelId);
		if (previous)
			overlayEntry(previous, entry, due);
		else {
			entry.due = due;
			entries.set(entry.channelId, entry);
		}
	}

	for (const entry of entries.values()) {
		if (!dueIds.has(entry.channelId))
			entry.due = false;
	}

	return [...entries.values()];
}

function compareEntries(left, right) {
	if (left.due !== right.due)
		return left.due ? -1 : 1;

	const leftLive = isLive(left);
	const rightLive = isLive(right);
	if (leftLive !== rightLive)
		return leftLive ? -1 : 1;

	if (left.value !== right.value)
		return right.value - left.value;

	if (left.login < right.login)
		return -1;
	if (left.login > right.login)
		return 1;
	return 0;
}

function rowsOf(data) {
	const rows = data && data.batchGetWatchStreaks;
	return Array.isArray(rows) ? rows : [];
}

// A signed-out or failed filter does not replace a previous list.
function rowsFor(result, previousRows) {
	if (!result || !result.ok)
		return previousRows;

	const user = result.data && result.data.currentUser;
	if (user == null)
		return previousRows;

	return rowsOf(result.data);
}

// previous is the last good cache for one user, or null.
// allResult and needsResult are {ok:true, data} or {ok:false}.
// One failed filter keeps the other response, and a failed filter falls
// back to the previous rows for that same user.
function applyStreakReads(previous, allResult, needsResult) {
	const reads = [allResult, needsResult].filter(result => result && result.ok);
	if (!reads.length)
		return { kind: 'failed' };

	const users = reads.map(result => result.data && result.data.currentUser);
	if (users.every(user => user == null))
		return { kind: 'signed-out' };

	const user = users.find(item => item && item.id != null);
	if (!user)
		return { kind: 'signed-out' };

	const userId = String(user.id);
	const sameAccount = previous && previous.userId === userId ? previous : null;
	const allRows = rowsFor(allResult, sameAccount && sameAccount.allRows);
	const needsRows = rowsFor(needsResult, sameAccount && sameAccount.needsRows);

	let entries;
	if (allResult && allResult.ok && !(needsResult && needsResult.ok)) {
		entries = mergeWatchStreaks(allRows, null);
		const carried = mergeWatchStreaks(null, sameAccount && sameAccount.needsRows)
			.filter(entry => entry.due)
			.map(entry => entry.channelId);
		const carriedDue = new Set(carried);
		for (const entry of entries)
			entry.due = carriedDue.has(entry.channelId) && isLive(entry);
	} else {
		entries = mergeWatchStreaks(
			Array.isArray(allRows) ? allRows : null,
			Array.isArray(needsRows) ? needsRows : null
		);
	}

	entries.sort(compareEntries);

	return {
		kind: 'ready',
		userId,
		entries,
		allRows: Array.isArray(allRows) ? allRows : [],
		needsRows: Array.isArray(needsRows) ? needsRows : []
	};
}

function entryName(entry) {
	return String(entry.displayName || entry.login || '').toLocaleLowerCase();
}

function compareNames(left, right) {
	const leftName = entryName(left);
	const rightName = entryName(right);
	if (leftName < rightName)
		return -1;
	if (leftName > rightName)
		return 1;
	if (left.login < right.login)
		return -1;
	if (left.login > right.login)
		return 1;
	return 0;
}

// Display order. Does not change the stored list. Expiring comes before
// pending when both pins are on. Live and offline split those groups only
// when groupLive is set. Count is highest first. Names ignore letter case.
function orderEntries(entries, options) {
	const list = entries.slice();
	const expiringFirst = !!(options && options.expiringFirst);
	const pendingFirst = !!(options && options.pendingFirst);
	const groupLive = !!(options && options.groupLive);
	const byName = !!(options && options.sort === 'name');

	const bucket = entry => {
		if (expiringFirst && isAtRisk(entry))
			return 0;
		if (pendingFirst && entry.due)
			return expiringFirst ? 1 : 0;
		if (expiringFirst && pendingFirst)
			return 2;
		if (expiringFirst || pendingFirst)
			return 1;
		return 0;
	};

	list.sort((left, right) => {
		const rank = bucket(left) - bucket(right);
		if (rank)
			return rank;

		if (groupLive && isLive(left) !== isLive(right))
			return isLive(left) ? -1 : 1;

		if (byName) {
			const name = compareNames(left, right);
			if (name)
				return name;
			return right.value - left.value;
		}

		if (left.value !== right.value)
			return right.value - left.value;
		return compareNames(left, right);
	});

	return list;
}

export { applyStreakReads, isAtRisk, isLive, mergeWatchStreaks, orderEntries, parseRow };
