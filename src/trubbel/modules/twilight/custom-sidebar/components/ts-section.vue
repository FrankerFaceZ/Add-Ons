<template>
  <div class="ts-section side-nav-section tw-flex tw-flex-column" role="group" :aria-label="section.title">
    <div
      v-if="section.icon"
      class="ts-collapsed ts-section__icon ffz-tooltip"
      data-tooltip-type="text"
      :data-title="section.title"
      :data-tooltip-side="settings.swap_sidebars ? 'left' : 'right'"
      role="heading"
      aria-level="3"
      :aria-label="section.title"
    >
      <ts-svg :icon="section.icon" />
    </div>
    <div v-else class="ts-section__divider ts-collapsed" />

    <div class="ts-section__header ts-expanded">
      <h3 class="ts-sidebar__title tw-ellipsis" :title="section.title">{{ section.title }}</h3>
    </div>

    <template v-for="item in displayed">
      <ts-category v-if="item.kind === 'category'" :key="`category-${item.id}`" :item="item" :settings="settings" :format-short="formatShort" />
      <ts-card
        v-else
        :key="item.offline ? `${item.id}-offline` : `${item.id}-live`"
        :item="item"
        :settings="settings"
        :uptimes="uptimes"
        :now="now"
        :pinned="false"
        :format-short="formatShort"
      />
    </template>

    <div
      v-if="canShowMore || canShowLess"
      ref="toggle"
      class="ts-expanded side-nav-show-more-toggle__button tw-flex tw-full-width tw-pd-x-1 tw-pd-y-05"
      :class="canShowMore && canShowLess ? 'tw-justify-content-between' : 'tw-justify-content-start'"
    >
      <button v-if="canShowMore" class="ts-show-toggle" @click="showMore" @mousedown.middle.prevent @auxclick="onAuxClick($event, showAll)">
        <span>Show More</span>
      </button>
      <button v-if="canShowLess" class="ts-show-toggle" @click="showLess" @mousedown.middle.prevent @auxclick="onAuxClick($event, showInitial)">
        <span>Show Less</span>
      </button>
    </div>

    <div v-if="canShowMore || canShowLess" ref="toggleIcons" class="ts-collapsed ts-sidebar__toggle-icons tw-flex tw-justify-content-center tw-pd-y-05">
      <button
        v-if="canShowLess"
        class="ts-sidebar__toggle-icon ffz-tooltip"
        data-tooltip-type="text"
        data-title="Show Less"
        :data-tooltip-side="settings.swap_sidebars ? 'left' : 'right'"
        aria-label="Show Less"
        @click="onCollapsedToggle(showLess)"
        @mousedown.middle.prevent
        @auxclick="onAuxClick($event, () => onCollapsedToggle(showInitial))"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path fill-rule="evenodd" clip-rule="evenodd" d="M12 10.414 7.707 14.707l-1.414-1.414L12 7.586l5.707 5.707-1.414 1.414L12 10.414Z" />
        </svg>
      </button>
      <button
        v-if="canShowMore"
        class="ts-sidebar__toggle-icon ffz-tooltip"
        data-tooltip-type="text"
        data-title="Show More"
        :data-tooltip-side="settings.swap_sidebars ? 'left' : 'right'"
        aria-label="Show More"
        @click="onCollapsedToggle(showMore)"
        @mousedown.middle.prevent
        @auxclick="onAuxClick($event, () => onCollapsedToggle(showAll))"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path fill-rule="evenodd" clip-rule="evenodd" d="M12 13.586 7.707 9.293l-1.414 1.414L12 16.414l5.707-5.707-1.414-1.414L12 13.586Z" />
        </svg>
      </button>
    </div>
  </div>
</template>

<script>
const STEP = 10;

export default {
  props: ["section", "settings", "uptimes", "now", "formatShort", "cleanupTooltips"],

  data() {
    return {
      amount: Math.max(1, this.section.initial || 1)
    };
  },

  computed: {
    initial() {
      return Math.max(1, this.section.initial || 1);
    },

    displayed() {
      return this.section.items.slice(0, this.amount);
    },

    canShowMore() {
      return this.amount < this.section.items.length;
    },

    canShowLess() {
      return this.amount > this.initial;
    }
  },

  watch: {
    "section.initial"(value) {
      if (this.amount < value) this.amount = value;
    }
  },

  methods: {
    onCollapsedToggle(action) {
      action();
      if (this.cleanupTooltips) this.cleanupTooltips();
    },

    showMore() {
      this.amount = Math.min(this.amount + STEP, this.section.items.length);
      this.scrollToToggle();
    },

    showLess() {
      this.amount = Math.max(this.initial, this.amount - STEP);
    },

    showAll() {
      this.amount = Math.max(this.initial, this.section.items.length);
      this.scrollToToggle();
    },

    showInitial() {
      this.amount = this.initial;
    },

    scrollToToggle() {
      this.$nextTick(() => {
        const el = [this.$refs.toggle, this.$refs.toggleIcons].find(el => el && el.offsetParent) || this.$el.lastElementChild;
        if (el) el.scrollIntoView({ block: "nearest" });
      });
    },

    onAuxClick(event, action) {
      if (event.button !== 1) return;

      event.preventDefault();
      action();
    }
  }
};
</script>