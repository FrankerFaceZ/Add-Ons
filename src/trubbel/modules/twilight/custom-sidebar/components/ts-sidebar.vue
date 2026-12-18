<template>
  <div class="ts-root tw-flex tw-flex-column">
    <svg class="ts-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient v-for="(gradient, id) in gradients" :id="id" :key="id" x1="0%" y1="0%" :x2="gradient.x2" :y2="gradient.y2">
          <stop v-for="(stop, i) in gradient.stops" :key="i" :offset="stop[0]" :stop-color="stop[1]" />
        </linearGradient>
      </defs>
    </svg>

    <div v-if="loggedIn" class="ts-sidebar side-nav-section tw-flex tw-flex-column" role="group" :aria-label="title">
      <div
        v-if="followedIcon && sections.length"
        class="ts-collapsed ts-section__icon ffz-tooltip"
        data-tooltip-type="text"
        :data-title="title"
        :data-tooltip-side="settings.swap_sidebars ? 'left' : 'right'"
        role="heading"
        aria-level="3"
        :aria-label="title"
      >
        <ts-svg :icon="followedIcon" />
      </div>

      <div class="ts-sidebar__header-wrap ts-expanded">
        <button
          class="ts-sidebar__header ts-sidebar__sort-trigger side-nav-header tw-flex tw-align-items-center tw-full-width"
          :aria-expanded="sortOpen ? 'true' : 'false'"
          aria-haspopup="menu"
          @click="toggleSort"
        >
          <svg class="ts-sidebar__sort-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <title>Sort options</title>
            <path v-for="(d, i) in currentSort.paths" :key="i" fill-rule="evenodd" clip-rule="evenodd" :d="d" />
          </svg>

          <div class="tw-flex tw-flex-column tw-mg-05 ts-sidebar__header-text">
            <h3 class="ts-sidebar__title tw-ellipsis">{{ title }}</h3>
            <p v-if="sortSubtitle" class="ts-sidebar__subtitle tw-ellipsis">{{ sortSubtitle }}</p>
          </div>
        </button>

        <div
          v-if="sortOpen"
          ref="sortMenu"
          class="ts-sidebar__sort-menu ffz-balloon tw-block tw-border tw-elevation-2 tw-border-radius-medium tw-c-background-base tw-c-text-base tw-pd-05"
          role="menu"
        >
          <p class="ts-sidebar__sort-heading tw-pd-x-05 tw-pd-y-05">Sort By</p>
          <button
            v-for="option in sorts"
            :key="option.value"
            class="ts-sidebar__sort-option ffz-interactable ffz-interactable--hover-enabled ffz-interactable--default tw-interactive tw-full-width tw-flex tw-align-items-center tw-border-radius-medium tw-pd-05"
            :class="{ 'ts-sidebar__sort-option--selected': option.value === sort }"
            role="menuitemradio"
            :aria-checked="option.value === sort ? 'true' : 'false'"
            @click="selectSort(option.value)"
          >
            <svg class="ts-sidebar__sort-option-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path v-for="(d, i) in option.paths" :key="i" fill-rule="evenodd" clip-rule="evenodd" :d="d" />
            </svg>
            <span class="tw-flex-grow-1 tw-ellipsis">{{ option.title }}</span>
          </button>
        </div>
      </div>

      <div v-if="!loaded" class="ts-expanded tw-mg-x-1 tw-c-text-alt-2 tw-font-size-6">Loading...</div>

      <template v-else>
        <ts-card
          v-for="item in displayedPinned"
          :key="cardKey(item)"
          :item="item"
          :settings="settings"
          :uptimes="uptimes"
          :now="now"
          :pinned="true"
          :toggle-pin="togglePin"
          :format-short="formatShort"
        />

        <div v-for="folder in folderSections" :key="folder.id" class="ts-folder" :class="{ 'ts-folder--collapsed': folder.collapsed }">
          <button class="ts-folder__header ts-expanded" :aria-expanded="folder.collapsed ? 'false' : 'true'" @click="onToggleFolder(folder.id)">
            <svg class="ts-folder__chevron" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path fill-rule="evenodd" clip-rule="evenodd" d="M12 13.586 7.707 9.293l-1.414 1.414L12 16.414l5.707-5.707-1.414-1.414L12 13.586Z" />
            </svg>
            <span class="ts-folder__name" :title="folder.name">{{ folder.name }}</span>
            <span v-if="folder.collapsed" class="ts-folder__avatars">
              <ts-folder-avatar
                v-for="item in folder.liveItems"
                :key="item.id"
                :item="item"
                :settings="settings"
                :uptimes="uptimes"
                :now="now"
                :format-short="formatShort"
              />
            </span>
          </button>

          <template v-if="!folder.collapsed">
            <div v-if="!folder.items.length" class="ts-folder__empty ts-expanded">
              {{ folder.total ? "No live channels" : "No channels" }}
            </div>
            <ts-card
              v-for="item in folder.items"
              :key="cardKey(item)"
              :item="item"
              :settings="settings"
              :uptimes="uptimes"
              :now="now"
              :pinned="false"
              :toggle-pin="togglePin"
              :format-short="formatShort"
            />
          </template>
        </div>

        <div v-if="folderSections.length && displayedRest.length" class="ts-folder__separator" />

        <ts-card
          v-for="item in displayedRest"
          :key="cardKey(item)"
          :item="item"
          :settings="settings"
          :uptimes="uptimes"
          :now="now"
          :pinned="false"
          :toggle-pin="togglePin"
          :format-short="formatShort"
        />

        <div v-if="!folderSections.length && !visible.length" class="ts-expanded tw-mg-x-1 tw-c-text-alt-2 tw-font-size-6">No channels found</div>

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
      </template>
    </div>

    <ts-section
      v-for="section in sections"
      :key="section.id"
      :section="section"
      :settings="settings"
      :uptimes="uptimes"
      :now="now"
      :format-short="formatShort"
      :cleanup-tooltips="cleanupTooltips"
    />
  </div>
</template>

<script>
import { GRADIENTS, SORTS, sortItems } from "../data";

const INITIAL = 12;
const STEP = 10;

export default {
  data() {
    const data = this.$vnode.data;

    return {
      title: "Followed Channels",
      gradients: GRADIENTS,
      settings: data.settings || {},
      items: data.items || [],
      uptimes: data.uptimes || {},
      loaded: !!data.loaded,
      setSort: data.setSort || null,
      pinned: data.pinned || [],
      togglePin: data.togglePin || null,
      folders: data.folders || [],
      toggleFolder: data.toggleFolder || null,
      cleanupTooltips: data.cleanupTooltips || null,
      formatShort: data.formatShort || null,
      sections: data.sections || [],
      followedIcon: data.followedIcon || null,
      loggedIn: data.loggedIn !== false,
      sorts: SORTS,
      sortOpen: false,
      amount: INITIAL,
      now: Date.now()
    };
  },

  computed: {
    sort() {
      return SORTS.some(option => option.value === this.settings.sort) ? this.settings.sort : SORTS[0].value;
    },

    currentSort() {
      return SORTS.find(option => option.value === this.sort);
    },

    sortSubtitle() {
      return this.currentSort ? this.currentSort.title : null;
    },

    pinnedSet() {
      return new Set(this.pinned);
    },

    folderOf() {
      const out = new Map();
      if (!this.settings.folders_enabled) return out;

      for (const folder of this.folders) for (const login of folder.channels) out.set(login, folder.id);

      return out;
    },

    pinnedItems() {
      const out = this.items.filter(item => this.pinnedSet.has(item.login));

      return sortItems(out, this.settings.pinned_sort || "added", this.uptimes, this.pinned);
    },

    folderSections() {
      if (!this.settings.folders_enabled || !this.folders.length) return [];

      const by_folder = new Map(),
        show_offline = this.settings.show_offline && !this.settings.folders_hide_offline;

      for (const item of this.items) {
        const id = this.folderOf.get(item.login);
        if (!id || this.pinnedSet.has(item.login)) continue;

        if (!by_folder.has(id)) by_folder.set(id, []);
        by_folder.get(id).push(item);
      }

      const out = [];
      for (const folder of this.folders) {
        const all = sortItems(by_folder.get(folder.id) || [], this.settings.folders_sort || "added", this.uptimes, folder.channels),
          live = all.filter(item => !item.offline);

        if (this.settings.folders_hide_empty && !live.length) continue;

        out.push({
          id: folder.id,
          name: folder.name,
          collapsed: folder.collapsed,
          items: show_offline ? all : live,
          liveItems: live,
          total: all.length
        });
      }

      return out;
    },

    sorted() {
      const rest = this.items.filter(item => !this.pinnedSet.has(item.login) && !this.folderOf.has(item.login));

      return [...this.pinnedItems, ...sortItems(rest, this.sort, this.uptimes)];
    },

    visible() {
      if (this.settings.show_offline) return this.sorted;

      return this.sorted.filter(item => !item.offline);
    },

    displayedPinned() {
      return this.displayed.filter(item => this.pinnedSet.has(item.login));
    },

    displayedRest() {
      return this.displayed.filter(item => !this.pinnedSet.has(item.login));
    },

    displayed() {
      if (this.settings.show_all) return this.visible;

      return this.visible.slice(0, this.amount);
    },

    canShowMore() {
      return !this.settings.show_all && this.amount < this.visible.length;
    },

    canShowLess() {
      return !this.settings.show_all && this.amount > INITIAL;
    }
  },

  mounted() {
    this._timer = setInterval(() => (this.now = Date.now()), 1000);
  },

  beforeDestroy() {
    clearInterval(this._timer);
    this.closeSort();
  },

  methods: {
    cardKey(item) {
      return item.offline ? `${item.id}-offline` : `${item.id}-live`;
    },

    onCollapsedToggle(action) {
      action();
      if (this.cleanupTooltips) this.cleanupTooltips();
    },

    onToggleFolder(id) {
      if (this.toggleFolder) this.toggleFolder(id);
    },

    toggleSort() {
      if (this.sortOpen) this.closeSort();
      else this.openSort();
    },

    openSort() {
      if (this.sortOpen) return;

      this.sortOpen = true;

      this._onDocClick = event => {
        if (!this.$el.querySelector(".ts-sidebar__header-wrap").contains(event.target)) this.closeSort();
      };
      this._onKey = event => {
        if (event.key === "Escape") this.closeSort();
      };

      document.addEventListener("mousedown", this._onDocClick, true);
      document.addEventListener("keydown", this._onKey, true);
    },

    closeSort() {
      this.sortOpen = false;

      if (this._onDocClick) {
        document.removeEventListener("mousedown", this._onDocClick, true);
        document.removeEventListener("keydown", this._onKey, true);
        this._onDocClick = this._onKey = null;
      }
    },

    selectSort(value) {
      this.closeSort();
      if (this.setSort) this.setSort(value);
    },

    showMore() {
      this.amount += STEP;
      this.scrollToToggle();
    },

    showLess() {
      this.amount = Math.max(INITIAL, this.amount - STEP);
    },

    showAll() {
      this.amount = Math.max(INITIAL, this.visible.length);
      this.scrollToToggle();
    },

    scrollToToggle() {
      this.$nextTick(() => {
        const el = [this.$refs.toggle, this.$refs.toggleIcons].find(el => el && el.offsetParent) || this.$el.lastElementChild;
        if (el) el.scrollIntoView({ block: "nearest" });
      });
    },

    showInitial() {
      this.amount = INITIAL;
    },

    onAuxClick(event, action) {
      if (event.button !== 1) return;

      event.preventDefault();
      action();
    }
  }
};
</script>