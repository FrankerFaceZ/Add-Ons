<template>
  <div
    class="ts-card side-nav-card tw-relative"
    :class="{
      'ts-card--offline': item.offline,
      'ts-card--no-avatar': !settings.show_avatars,
      'ts-card--no-outline': !settings.avatar_outline
    }"
    @mouseenter="startGuestCycle"
    @mouseleave="stopGuestCycle"
  >
    <div
      class="ts-card__link side-nav-card__link tw-relative tw-flex tw-align-items-center tw-flex-nowrap tw-full-width tw-pd-y-05 tw-pd-x-05"
      :class="{ 'side-nav-card__link--offline': item.offline }"
    >

      <react-link
        class="ts-card__overlay"
        :href="item.pathname"
        :state="item.linkState"
        :aria-label="item.displayName"
        @click="onLinkClick($event, item.pathname)"
      />

      <button
        v-if="togglePin"
        type="button"
        class="ts-card__pin ffz-tooltip"
        :class="{ 'ts-card__pin--pinned': pinned }"
        data-tooltip-type="text"
        :data-title="pinned ? 'Unpin channel' : 'Pin channel'"
        :aria-label="pinned ? 'Unpin channel' : 'Pin channel'"
        :aria-pressed="pinned ? 'true' : 'false'"
        @mousedown.stop
        @click.stop.prevent="onPinClick"
      >
        <svg class="ts-card__pin-icon ts-card__pin-icon--outline" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path
            fill-rule="evenodd"
            clip-rule="evenodd"
            d="M18 4V2H6v2h2v5a3 3 0 0 0-3 3v4h14v-4a3 3 0 0 0-3-3V4h2Zm-1 10H7v-2a1 1 0 0 1 1-1h2V4h4v7h2a1 1 0 0 1 1 1v2Z"
          />
          <path d="M13 18h-2v4h2v-4Z" />
        </svg>
        <svg class="ts-card__pin-icon ts-card__pin-icon--filled" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16 4h2V2H6v2h2v5a3 3 0 0 0-3 3v4h14v-4a3 3 0 0 0-3-3V4Zm-3 14h-2v4h2v-4Z" />
        </svg>
      </button>

      <div class="ts-card__avatar-wrap side-nav-card__avatar tw-flex-shrink-0" :class="{ 'side-nav-card__avatar--offline': item.offline }">
        <img class="ts-card__avatar" :src="item.avatar" :alt="item.displayName" :style="{ outlineColor: item.color }" />

        <div v-if="item.costream" class="ts-card__costream-badge">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M7.375 16.254a7 7 0 1 1 9.25 0l.531 2.124a9 9 0 1 0-10.312 0l.53-2.124Z" />
            <path fill-rule="evenodd" clip-rule="evenodd" d="M8 22h2l1.752-7.008a4 4 0 0 0 .496 0L14 22h2l-1.899-7.596a4 4 0 1 0-4.202 0L8 22Z" />
          </svg>
        </div>

        <div v-else-if="guest && settings.show_guests !== false" class="ts-card__guest-avatar">
          <img :key="guest.id" :src="guest.avatar" :alt="guest.displayName" />
          <div class="ts-card__guest-avatar-border" />
        </div>
      </div>

      <div class="ts-card__meta ts-expanded">

        <div class="ts-card__row">
          <div class="ts-card__title">
            <p class="ts-card__name" :title="name">
              {{ name }}
            </p>
            <p v-if="guestCount && settings.show_guests !== false" class="ts-card__guests" :title="name">+{{ guestCount }}</p>
          </div>
          <div v-if="viewers" class="ts-card__viewers">
            <span class="ts-live-dot" />
            <span>{{ viewers }}</span>
          </div>
          <p v-else-if="item.offline" class="ts-card__offline">Offline</p>
        </div>

        <div v-if="subText || uptime" class="ts-card__row">
          <p class="ts-card__sub" :title="subText">
            <react-link v-if="categoryURL" class="ts-card__category-link" :href="categoryURL" @click="onLinkClick($event, categoryURL)">
              {{ item.game }}
            </react-link>
            <template v-else>{{ subText }}</template>
          </p>
          <div v-if="uptime" class="ts-card__uptime">
            <svg class="ts-icon" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M13 11.586V5h-2v7.414l3.293 3.293 1.414-1.414L13 11.586Z" />
              <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M1 12C1 5.925 5.925 1 12 1s11 4.925 11 11-4.925 11-11 11S1 18.075 1 12Zm11 9a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z"
              />
            </svg>
            <span>{{ uptime }}</span>
          </div>
        </div>

        <div v-if="costreamTitle" class="ts-card__row ts-card__costream">
          <img
            v-if="item.costream.role !== 'ORGANIZER' && item.costream.organizer.avatar"
            class="ts-card__costream-avatar"
            :src="item.costream.organizer.avatar"
            :alt="`Co-Streaming a broadcast by ${item.costream.organizer.login}`"
          />
          <p class="ts-card__sub ts-card__costream-title" :title="costreamTitle">{{ costreamTitle }}</p>
        </div>

        <div v-if="compactEvents" class="ts-card__indicator ts-card__indicator--compact">
          <span v-for="event in indicators" :key="event.type" class="ts-card__event" :title="event.label">
            <img v-if="event.image" class="ts-icon ts-icon--image" :src="event.image" alt="" />
            <svg v-else-if="event.icon" class="ts-icon" width="24" height="24" :viewBox="event.icon.viewBox" aria-hidden="true">
              <path
                v-for="(path, i) in event.icon.paths"
                :key="i"
                :d="path.d"
                :style="{ fill: path.fill }"
                :fill-rule="path.evenodd ? 'evenodd' : null"
                :clip-rule="path.evenodd ? 'evenodd' : null"
              />
            </svg>
            <span v-if="event.short">{{ event.short }}</span>
          </span>
        </div>

        <div v-else-if="indicator" class="ts-card__indicator" :title="indicator.label">
          <img v-if="indicator.image" class="ts-icon ts-icon--image" :src="indicator.image" alt="" />
          <svg v-else-if="indicator.icon" class="ts-icon" width="24" height="24" :viewBox="indicator.icon.viewBox" aria-hidden="true">
            <path
              v-for="(path, i) in indicator.icon.paths"
              :key="i"
              :d="path.d"
              :style="{ fill: path.fill }"
              :fill-rule="path.evenodd ? 'evenodd' : null"
              :clip-rule="path.evenodd ? 'evenodd' : null"
            />
          </svg>
          <span class="ts-card__indicator-label">{{ indicator.label }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { formatName, formatUptime, getIndicators, getThumbnailURL, getVideoPreviewURL } from "../data";
import { createCard } from "../tooltips";

const { Tooltip } = FrankerFaceZ.utilities.tooltip;
const { createElement, on, off } = FrankerFaceZ.utilities.dom;

let open_tips = 0;

const cards = new Set();
let locked = null;

function onKeyDown(event) {
  if (event.key !== "Shift" || event.repeat || locked) return;

  for (const card of cards)
    if (card.isTooltipOpen()) {
      card.lockTooltip();
      break;
    }
}

function onKeyUp(event) {
  if (event.key === "Shift" && locked) locked.unlockTooltip();
}

function onMouseMove(event) {
  if (locked && !event.shiftKey) locked.unlockTooltip();
}

function addCard(card) {
  if (!cards.size) {
    on(document, "keydown", onKeyDown);
    on(document, "keyup", onKeyUp);
    on(document, "mousemove", onMouseMove);
  }
  cards.add(card);
}

function removeCard(card) {
  if (locked === card) locked = null;
  cards.delete(card);

  if (!cards.size) {
    off(document, "keydown", onKeyDown);
    off(document, "keyup", onKeyUp);
    off(document, "mousemove", onMouseMove);
  }
}

const GUEST_CYCLE = 1500;

export default {
  props: ["item", "settings", "uptimes", "now", "pinned", "togglePin", "formatShort"],

  data() {
    return {
      guestIndex: 0
    };
  },

  computed: {
    name() {
      return formatName(this.item.displayName, this.item.login, this.settings.name_format);
    },

    viewers() {
      if (this.item.offline || this.settings.hide_viewers) return null;
      if (this.settings.viewer_count === 2 && this.formatShort) return this.formatShort(this.item.viewers);
      return this.tNumber(this.item.viewers);
    },

    guestCount() {
      return this.item.guests ? this.item.guests.length : 0;
    },

    guest() {
      if (!this.guestCount) return null;
      return this.item.guests[this.guestIndex] || this.item.guests[0];
    },

    subText() {
      if (this.item.game) return this.item.game;
      if (this.settings.title_fallback && this.item.stream && this.item.stream.title) return this.item.stream.title;
      return null;
    },

    costreamTitle() {
      if (!this.item.costream || !this.item.game) return null;
      return (this.item.costream.organizer && this.item.costream.organizer.title) || null;
    },

    categoryURL() {
      if (!this.item.game) return null;

      const slug = this.item.stream && this.item.stream.gameSlug;
      if (!slug || !this.settings.clickable_categories) return null;

      return `/directory/category/${encodeURIComponent(slug)}`;
    },

    createdAt() {
      return this.item.stream ? this.uptimes[this.item.stream.id] : null;
    },

    uptime() {
      return formatUptime(this.createdAt, this.settings.uptime, this.now);
    },

    indicators() {
      return getIndicators(this.item, this.settings, this.now);
    },

    compactEvents() {
      return this.settings.compact_events && this.indicators.length > 1;
    },

    indicator() {
      return this.indicators.length ? this.indicators[0] : null;
    }
  },

  mounted() {
    const settings = () => this.settings;

    const parent = document.fullscreenElement || document.body.querySelector("#root>div") || document.body;

    this._tooltip = new Tooltip(parent, this.$el, {
      html: true,
      live: false,

      delayShow: () => (open_tips > 0 ? 0 : settings().preview_delay),
      delayHide: 0,

      tooltipClass: "ffz-metadata-balloon ffz-balloon tw-block tw-border tw-elevation-2 tw-border-radius-medium tw-c-background-base tw-c-text-base",
      arrowClass: "ffz-balloon__tail tw-overflow-hidden tw-absolute",
      arrowInner: "ffz-balloon__tail-symbol tw-border-t tw-border-r tw-border-b tw-border-l tw-border-radius-small tw-c-background-base tw-absolute",
      innerClass: "tw-block",

      content: (target, tip) => this.renderTooltip(target, tip),

      onShow: () => open_tips++,
      onHide: () => setTimeout(() => open_tips--, 250),

      popper: {
        placement: "right",
        modifiers: {
          preventOverflow: { boundariesElement: parent },
          flip: { behavior: ["right", "left"] }
        }
      },

      popperConfig: (target, tip, options) => {
        const swap = settings().swap_sidebars;
        options.placement = swap ? "left" : "right";

        const edge = target && target.closest(".ts-sidebar, .ts-section");
        if (edge && edge !== target) {
          const outer = edge.getBoundingClientRect(),
            inner = target.getBoundingClientRect(),
            extra = swap ? inner.left - outer.left : outer.right - inner.right;

          if (extra > 1) options.modifiers.offset = { offset: [0, 10 + extra] };
        }

        return options;
      }
    });

    const tips = this._tooltip,
      enter = tips._enter;

    tips._enter = target => {
      if (locked && locked !== this) return;
      return enter.call(tips, target);
    };

    addCard(this);
  },

  beforeDestroy() {
    removeCard(this);
    this.stopGuestCycle();

    if (this._tooltip) {
      this._tooltip.destroy();
      this._tooltip = null;
    }
  },

  methods: {
    startGuestCycle() {
      this.stopGuestCycle();
      this._guest_timer = setInterval(() => {
        const count = this.guestCount;
        if (count > 1) this.guestIndex = (this.guestIndex + 1) % count;
      }, GUEST_CYCLE);
    },

    stopGuestCycle() {
      if (this._guest_timer) {
        clearInterval(this._guest_timer);
        this._guest_timer = null;
      }
    },

    getTip() {
      const tips = this._tooltip;
      return tips ? this.$el[tips._accessor] : null;
    },

    isTooltipOpen() {
      const tip = this.getTip();
      return !!(tip && tip.visible);
    },

    lockTooltip() {
      const tip = this.getTip();
      if (!tip || !tip.visible) return;

      locked = this;
      this.$el.dataset.forceOpen = "true";
      if (tip.outer) tip.outer.classList.add("ts-tip--locked");
    },

    unlockTooltip() {
      if (locked === this) locked = null;
      delete this.$el.dataset.forceOpen;

      const tip = this.getTip();
      if (!tip) return;

      if (tip.outer) tip.outer.classList.remove("ts-tip--locked");

      if (tip.visible && !this.$el.matches(":hover")) this._tooltip.hide(tip);
    },

    onPinClick(event) {
      const tips = this._tooltip;
      if (tips) {
        tips._exit(this.$el);
        const tip = this.$el[tips._accessor];
        if (tip && tip.visible) tips.hide(tip);
      }

      this.togglePin(this.item.login, event.currentTarget);
    },

    onLinkClick(event, url) {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey) return;

      event.preventDefault();
      window.open(`https://www.twitch.tv${url}`, "_blank");
    },

    renderTooltip(target, tip) {
      const item = this.item;
      if (item.offline) return createElement("div", { className: "ts-tip ts-tip--text" }, [`${formatName(item.displayName, item.login)} • Offline`]);

      const settings = this.settings,
        uptime = formatUptime(this.createdAt, settings.uptime);

      let image = null,
        embed = null;

      const size = settings.preview_size || 340;

      if (settings.preview === 1)
        image = size > 640 ? getThumbnailURL(item.login, 1280, 720) : size > 320 ? getThumbnailURL(item.login, 640, 360) : getThumbnailURL(item.login);
      else if (settings.preview === 2) embed = getVideoPreviewURL(item.login, settings);

      const viewers = settings.hide_viewers
        ? null
        : {
            total: this.tNumber(item.viewers),
            own: item.ownViewers != null ? this.tNumber(item.ownViewers) : null,
            type: item.viewersType
          };

      // Follows FFZ's Hidden Thumbnails list and Hidden Style (Directory > Categories)
      // The list can hold either the category's name or how it's displayed, so check both
      const games = settings.hidden_games || [],
        hidden =
          settings.preview_hidden && [item.stream.gameKey, item.stream.gameName].some(game => game && games.includes(game))
            ? { replace: settings.hidden_style != null && settings.hidden_style < 2, title: settings.preview_hidden === 2 }
            : null;

      return createCard({
        hidden,
        name: this.$options.showTooltipName || (target && target.closest(".side-nav--collapsed")) ? formatName(item.displayName, item.login) : null,
        title: item.stream.title || item.displayName,
        gameName: item.game,
        streamType: item.stream.type,
        image,
        embed,
        uptime,
        viewers,
        stats: !image && !embed,
        events: this.indicators,
        costream: item.costream,
        guests: item.guests,
        guestSort: settings.guest_sort,
        costreamSort: settings.costream_sort,
        formatNumber: n => this.tNumber(n),
        width: size
      });
    }
  }
};
</script>