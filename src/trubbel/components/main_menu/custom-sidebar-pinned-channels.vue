<template>
  <section class="ffz--widget">
    <div v-if="item.description" class="tw-c-text-alt-2 tw-mg-b-1">
      <markdown :source="t(item.desc_i18n_key || `${item.i18n_key}.description`, item.description)" />
    </div>
    <div class="tw-mg-b-05">
      <autocomplete
        v-slot="slot"
        v-model="adding"
        :items="fetchUsers"
        :suggest-on-focus="true"
        :escape-to-clear="false"
        :clear-on-select="true"
        placeholder="Add a channel..."
        class="tw-flex-grow-1"
        @selected="addSelected"
      >
        <autocomplete-user :user="slot.item" />
      </autocomplete>
    </div>

    <div v-if="!pinned.length" class="tw-mg-t-05 tw-c-text-alt-2 tw-align-center tw-pd-05">No pinned channels.</div>

    <ul v-else ref="list" class="tw-mg-t-05" style="max-height: 220px; overflow-y: auto">
      <li
        v-for="(login, index) in pinned"
        :key="login"
        class="tw-elevation-1 tw-c-background-base tw-border tw-pd-y-05 tw-pd-r-1 tw-mg-y-05 tw-flex tw-flex-nowrap tw-align-items-center"
      >
        <div class="ts-pinned-handle tw-flex tw-align-items-center tw-c-text-alt-2 tw-pd-x-05 tw-flex-shrink-0" style="cursor: grab" title="Drag to reorder">
          <h5 class="ffz-i-ellipsis-vert ffz-font-size-5" />
        </div>

        <span class="tw-c-text-alt-2 tw-mg-r-1 tw-flex-shrink-0">#{{ index + 1 }}</span>

        <figure class="ffz-avatar ffz-avatar--size-24 tw-mg-r-1 tw-flex-shrink-0">
          <div class="tw-border-radius-rounded tw-overflow-hidden">
            <img
              v-if="users[login] && users[login].profileImageURL"
              :src="users[login].profileImageURL"
              :alt="displayName(login)"
              class="ffz-avatar__img tw-image"
              draggable="false"
            />
            <div
              v-else
              class="tw-c-background-alt-2 tw-c-text-alt-2 tw-flex tw-align-items-center tw-justify-content-center"
              style="width: 2.4rem; height: 2.4rem"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-9 9a9 9 0 0 1 18 0v1H3v-1Z" />
              </svg>
            </div>
          </div>
        </figure>

        <div class="tw-flex-grow-1 tw-ellipsis">
          <a :href="`https://www.twitch.tv/${login}`" target="_blank" rel="noopener noreferrer" class="tw-link tw-semibold">
            {{ displayName(login) }}
          </a>
          <span v-if="users[login] && users[login].displayName && users[login].displayName.toLowerCase() !== login" class="tw-c-text-alt-2">({{ login }})</span>
        </div>

        <button
          v-if="index > 0"
          class="tw-button tw-button--text tw-relative ffz-il-tooltip__container tw-flex-shrink-0"
          aria-label="Move up"
          @click="move(index, index - 1)"
        >
          <span class="tw-button__text tw-flex">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="m12 7 7 8H5l7-8Z" />
            </svg>
          </span>
          <div class="ffz-il-tooltip ffz-il-tooltip--left ffz-il-tooltip--align-center">Move Up</div>
        </button>

        <button
          v-if="index < pinned.length - 1"
          class="tw-button tw-button--text tw-relative ffz-il-tooltip__container tw-flex-shrink-0"
          aria-label="Move down"
          @click="move(index, index + 1)"
        >
          <span class="tw-button__text tw-flex">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="m12 17-7-8h14l-7 8Z" />
            </svg>
          </span>
          <div class="ffz-il-tooltip ffz-il-tooltip--left ffz-il-tooltip--align-center">Move Down</div>
        </button>

        <div class="tw-border-l tw-pd-l-1 tw-mg-l-05 tw-flex tw-align-items-center tw-flex-shrink-0">
          <button class="tw-button tw-button--text tw-relative ffz-il-tooltip__container" :aria-label="`Unpin ${displayName(login)}`" @click="remove(login)">
            <span class="tw-button__text ffz-i-trash" />
            <div class="ffz-il-tooltip ffz-il-tooltip--left ffz-il-tooltip--align-center">Unpin</div>
          </button>
        </div>
      </li>
    </ul>

    <div v-if="pinned.length" class="tw-mg-t-1 tw-pd-t-1 tw-border-t tw-flex tw-align-items-center tw-justify-content-between">
      <div class="tw-c-text-alt-2">{{ pinned.length }} pinned {{ pinned.length === 1 ? "channel" : "channels" }}</div>
      <button class="tw-button tw-button--text" @click="clearAll">
        <span class="tw-button__text">Unpin All</span>
      </button>
    </div>
  </section>
</template>

<script>
import Sortable from "sortablejs";

const { deep_copy } = FrankerFaceZ.utilities.object;

export default {
  props: ["item", "context"],

  data() {
    return {
      adding: "",
      pinned: [],
      users: {}
    };
  },

  created() {
    this.loader = FrankerFaceZ.get().resolve("site.twitch_data");
  },

  mounted() {
    this.load();

    this.unsubscribe = this.item.subscribe(() => this.load());
  },

  beforeDestroy() {
    if (this.unsubscribe) this.unsubscribe();

    this.destroySortable();
  },

  watch: {
    pinned() {
      this.$nextTick(() => this.initSortable());
    }
  },

  methods: {
    load() {
      this.pinned = this.item.getPinned();
      for (const login of this.pinned) this.loadUser(login);
    },

    displayName(login) {
      const user = this.users[login];
      return (user && user.displayName) || login;
    },

    async loadUser(login) {
      if (!this.loader || this.users[login]) return;

      try {
        const user = await this.loader.getUser(null, login);
        if (user) this.$set(this.users, login, deep_copy(user));
      } catch (err) {
        /*  */
      }
    },

    async fetchUsers(query) {
      if (!this.loader || !query) return [];

      try {
        const data = await this.loader.getMatchingUsers(query);
        return data && data.items ? deep_copy(data.items) : [];
      } catch (err) {
        return [];
      }
    },

    addSelected(user) {
      const login = user && user.login && user.login.toLowerCase();
      if (!login || this.pinned.includes(login)) return;

      this.$set(this.users, login, deep_copy(user));
      this.item.setPinned([...this.pinned, login]);
    },

    initSortable() {
      const list = this.$refs.list;
      if (this.sortable && this.sortable.el === list) return;

      this.destroySortable();
      if (!list) return;

      this.sortable = Sortable.create(list, {
        handle: ".ts-pinned-handle",
        animation: 150,
        onEnd: event => {
          if (event.oldIndex === event.newIndex) return;

          const items = list.children;
          list.insertBefore(event.item, items[event.oldIndex + (event.oldIndex > event.newIndex ? 1 : 0)] || null);

          this.move(event.oldIndex, event.newIndex);
        }
      });
    },

    destroySortable() {
      if (this.sortable) {
        this.sortable.destroy();
        this.sortable = null;
      }
    },

    move(from, to) {
      if (to < 0 || to >= this.pinned.length || from === to) return;

      const list = [...this.pinned];
      list.splice(to, 0, list.splice(from, 1)[0]);
      this.item.setPinned(list);
    },

    remove(login) {
      this.item.setPinned(this.pinned.filter(pinned => pinned !== login));
    },

    clearAll() {
      if (confirm("Unpin all channels?")) this.item.setPinned([]);
    }
  }
};
</script>