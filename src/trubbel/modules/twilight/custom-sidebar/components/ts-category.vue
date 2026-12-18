<template>
  <div class="ts-card ts-category side-nav-card tw-relative" :class="{ 'ts-card--no-avatar': !settings.show_avatars }">
    <div class="ts-card__link side-nav-card__link tw-relative tw-flex tw-align-items-center tw-flex-nowrap tw-full-width tw-pd-y-05 tw-pd-x-05">
      <react-link class="ts-card__overlay" :href="item.pathname" :aria-label="item.title" @click="onLinkClick" />

      <div class="ts-card__avatar-wrap ts-category__boxart-wrap side-nav-card__avatar tw-flex-shrink-0">
        <img class="ts-category__boxart" :src="item.avatar" :alt="item.title" />
      </div>

      <div class="ts-card__meta ts-expanded">
        <div class="ts-card__row">
          <div class="ts-card__title">
            <p class="ts-card__name" :title="item.title">{{ item.title }}</p>
          </div>
          <div v-if="viewers" class="ts-card__viewers">
            <span class="ts-live-dot" />
            <span>{{ viewers }}</span>
          </div>
        </div>

        <div v-if="tags" class="ts-card__row">
          <p class="ts-card__sub" :title="tags">{{ tags }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import TsCard from "./ts-card.vue";

const { createElement } = FrankerFaceZ.utilities.dom;

export default {
  extends: TsCard,

  props: ["item", "settings", "formatShort"],

  computed: {
    viewers() {
      if (this.settings.hide_viewers || this.item.viewers == null) return null;
      if (this.settings.viewer_count === 2 && this.formatShort) return this.formatShort(this.item.viewers);
      return this.tNumber(this.item.viewers);
    },

    tags() {
      return this.item.tags.length ? this.item.tags.join(", ") : null;
    }
  },

  methods: {
    renderTooltip() {
      return createElement("div", { className: "ts-tip ts-tip--text" }, [createElement("p", { className: "ts-tip__title" }, this.item.title)]);
    },

    onLinkClick(event) {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey) return;

      event.preventDefault();
      window.open(`https://www.twitch.tv${this.item.pathname}`, "_blank");
    }
  }
};
</script>