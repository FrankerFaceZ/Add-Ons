<template>
  <section class="ffz--widget">
    <div v-if="item.description" class="tw-c-text-alt-2 tw-mg-b-1">
      <markdown :source="t(item.desc_i18n_key || `${item.i18n_key}.description`, item.description)" />
    </div>

    <div class="tw-flex tw-align-items-center tw-mg-b-05">
      <input
        v-model="newName"
        type="text"
        class="tw-flex-grow-1 tw-border-radius-medium ffz-font-size-6 tw-pd-x-1 tw-pd-y-05 ffz-input"
        placeholder="New folder name..."
        maxlength="50"
        @keydown.enter="create"
      />
      <button class="tw-button tw-mg-l-05 tw-flex-shrink-0" @click="create">
        <span class="tw-button__text">Create</span>
      </button>
    </div>

    <div v-if="!folders.length" class="tw-mg-t-05 tw-c-text-alt-2 tw-align-center tw-pd-05">No folders.</div>

    <ul v-else ref="list" class="tw-mg-t-05">
      <li v-for="(folder, index) in folders" :key="folder.id" class="tw-elevation-1 tw-c-background-base tw-border tw-mg-y-05">

        <div class="tw-flex tw-flex-nowrap tw-align-items-center tw-pd-y-05 tw-pd-r-1">
          <div class="ts-folder-handle tw-flex tw-align-items-center tw-c-text-alt-2 tw-pd-x-05 tw-flex-shrink-0" style="cursor: grab" title="Drag to reorder">
            <h5 class="ffz-i-ellipsis-vert ffz-font-size-5" />
          </div>

          <button
            class="tw-button tw-button--text tw-flex-shrink-0"
            :aria-label="open[folder.id] ? 'Hide channels' : 'Show channels'"
            @click="toggleOpen(folder.id)"
          >
            <span class="tw-button__text" :class="open[folder.id] ? 'ffz-i-down-dir' : 'ffz-i-right-dir'" />
          </button>

          <input
            type="text"
            class="tw-flex-grow-1 tw-border-radius-medium ffz-font-size-6 tw-pd-x-1 tw-pd-y-05 ffz-input tw-mg-x-05"
            :value="folder.name"
            maxlength="50"
            aria-label="Folder name"
            @change="rename(folder.id, $event.target.value)"
            @keydown.enter="$event.target.blur()"
          />

          <button class="tw-button tw-button--text tw-c-text-alt-2 tw-mg-r-05 tw-flex-shrink-0" @click="toggleOpen(folder.id)">
            <span class="tw-button__text">{{ folder.channels.length }} {{ folder.channels.length === 1 ? "channel" : "channels" }}</span>
          </button>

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
            v-if="index < folders.length - 1"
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
            <button class="tw-button tw-button--text tw-relative ffz-il-tooltip__container" :aria-label="`Delete ${folder.name}`" @click="removeFolder(folder)">
              <span class="tw-button__text ffz-i-trash" />
              <div class="ffz-il-tooltip ffz-il-tooltip--left ffz-il-tooltip--align-center">Delete Folder</div>
            </button>
          </div>
        </div>

        <div v-if="open[folder.id]" class="tw-border-t tw-pd-1">
          <autocomplete
            v-slot="slot"
            v-model="adding[folder.id]"
            :items="fetchUsers"
            :suggest-on-focus="true"
            :escape-to-clear="false"
            :clear-on-select="true"
            placeholder="Add a channel..."
            class="tw-flex-grow-1"
            @selected="addChannel(folder.id, $event)"
          >
            <autocomplete-user :user="slot.item" />
          </autocomplete>

          <div v-if="!folder.channels.length" class="tw-mg-t-05 tw-c-text-alt-2 tw-align-center tw-pd-05">No channels in this folder.</div>

          <ul v-else class="tw-mg-t-05" style="max-height: 220px; overflow-y: auto">
            <li
              v-for="login in folder.channels"
              :key="login"
              class="tw-c-background-alt tw-border tw-pd-y-05 tw-pd-x-1 tw-mg-y-05 tw-flex tw-flex-nowrap tw-align-items-center"
            >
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
                <span v-if="users[login] && users[login].displayName && users[login].displayName.toLowerCase() !== login" class="tw-c-text-alt-2">
                  ({{ login }})
                </span>
              </div>

              <button
                class="tw-button tw-button--text tw-relative ffz-il-tooltip__container tw-flex-shrink-0"
                :aria-label="`Remove ${displayName(login)}`"
                @click="removeChannel(folder.id, login)"
              >
                <span class="tw-button__text ffz-i-trash" />
                <div class="ffz-il-tooltip ffz-il-tooltip--left ffz-il-tooltip--align-center">Remove</div>
              </button>
            </li>
          </ul>
        </div>
      </li>
    </ul>

    <div v-if="message" class="tw-mg-t-05 tw-c-text-alt-2">
      {{ message }}
    </div>

    <div v-if="folders.length" class="tw-mg-t-1 tw-pd-t-1 tw-border-t tw-flex tw-align-items-center tw-justify-content-between">
      <div class="tw-c-text-alt-2">{{ folders.length }} {{ folders.length === 1 ? "folder" : "folders" }}</div>
      <button class="tw-button tw-button--text" @click="clearAll">
        <span class="tw-button__text">Delete All</span>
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
      newName: "",
      folders: [],
      open: {},
      adding: {},
      users: {},
      message: null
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
    folders() {
      this.$nextTick(() => this.initSortable());
    }
  },

  methods: {
    load() {
      this.folders = this.item.getFolders();
      for (const folder of this.folders) if (this.open[folder.id]) this.loadUsers(folder);
    },

    save(folders) {
      this.item.setFolders(folders);
    },

    copy() {
      return this.folders.map(folder => ({ ...folder, channels: [...folder.channels] }));
    },

    create() {
      const name = this.newName.trim();
      if (!name) return;

      const id = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
      this.newName = "";
      this.$set(this.open, id, true);
      this.save([...this.copy(), { id, name, collapsed: false, channels: [] }]);
    },

    rename(id, value) {
      const name = String(value || "").trim(),
        folders = this.copy(),
        folder = folders.find(f => f.id === id);

      if (!folder || !name || name === folder.name) {
        this.load();
        return;
      }

      folder.name = name;
      this.save(folders);
    },

    toggleOpen(id) {
      const open = !this.open[id];
      this.$set(this.open, id, open);

      const folder = this.folders.find(f => f.id === id);
      if (open && folder) this.loadUsers(folder);
    },

    move(from, to) {
      if (to < 0 || to >= this.folders.length || from === to) return;

      const folders = this.copy();
      folders.splice(to, 0, folders.splice(from, 1)[0]);
      this.save(folders);
    },

    removeFolder(folder) {
      if (folder.channels.length && !confirm(`Delete the folder "${folder.name}"? Its channels go back to the normal list.`)) return;

      this.save(this.copy().filter(f => f.id !== folder.id));
    },

    clearAll() {
      if (confirm("Delete all folders? Their channels go back to the normal list.")) this.save([]);
    },

    addChannel(id, user) {
      const login = user && user.login && user.login.toLowerCase();
      if (!login) return;

      this.$set(this.users, login, deep_copy(user));

      const folders = this.copy(),
        target = folders.find(f => f.id === id);

      if (!target || target.channels.includes(login)) return;

      let moved = null;
      for (const folder of folders) {
        const index = folder.channels.indexOf(login);
        if (index !== -1) {
          folder.channels.splice(index, 1);
          moved = folder.name;
        }
      }

      target.channels.push(login);
      this.message = moved ? `Moved ${user.displayName || login} from "${moved}" to "${target.name}".` : null;

      this.save(folders);
    },

    removeChannel(id, login) {
      const folders = this.copy(),
        folder = folders.find(f => f.id === id);

      if (!folder) return;

      folder.channels = folder.channels.filter(l => l !== login);
      this.message = null;
      this.save(folders);
    },

    displayName(login) {
      const user = this.users[login];
      return (user && user.displayName) || login;
    },

    loadUsers(folder) {
      for (const login of folder.channels) this.loadUser(login);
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

    initSortable() {
      const list = this.$refs.list;
      if (this.sortable && this.sortable.el === list) return;

      this.destroySortable();
      if (!list) return;

      this.sortable = Sortable.create(list, {
        handle: ".ts-folder-handle",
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
    }
  }
};
</script>