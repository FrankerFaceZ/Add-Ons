import { EVENT_GROUPS, FOLLOWED_SECTION_ID, SORTS, UptimeStore, cardToItem } from "../../modules/twilight/custom-sidebar/data";
import STYLE_URL from "../../modules/twilight/custom-sidebar/styles/custom-sidebar.scss";

const { Dialog } = FrankerFaceZ.utilities.dialog;
const { createElement } = FrankerFaceZ.utilities.dom;
const { has, debounce } = FrankerFaceZ.utilities.object;

const SIDEBAR_CONTAINER = ".side-bar-contents>nav>div>div:first-child";

const REFRESH_INTERVAL = 60 * 1000;

const PINNED_KEY = "addon.trubbel.twilight.custom_sidebar.pinned";
const FOLDERS_KEY = "addon.trubbel.twilight.custom_sidebar.folders";

const STALE_TOOLTIPS = ["ts-card__pin", "ts-folder__avatar", "ts-sidebar__toggle-icon"];

export class Twilight_CustomSidebar extends FrankerFaceZ.utilities.module.Module {
  constructor(...args) {
    super(...args);

    this.inject("settings");
    this.inject("site");
    this.inject("site.fine");
    this.inject("site.apollo");
    this.inject("site.twitch_data");

    this.settings.add("addon.trubbel.twilight.custom_sidebar.enabled", {
      default: false,
      ui: {
        sort: 0,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General @{"sort": -999} >> General @{"sort": -999}',
        title: "Enable Custom Sidebar",
        description: "Replace Twitch's sidebar with a custom sidebar, in both the expanded and collapsed state.\n\n**Note:** You can use scroll-click on the **Show More** and **Show Less** buttons to fully expand or collapse the list.\n\n**Note:** Twitch only loads up to 100 followed channels, with live channels first. If you follow more than that, some offline channels may not be loaded, so they might not show up in your pinned channels or folders until they go live.",
        component: "setting-check-box"
      },
      changed: val => {
        if (val) this.start();
        else this.stop();
      }
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.show_offline", {
      default: true,
      ui: {
        sort: 1,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General @{"sort": -999} >> General @{"sort": -999}',
        title: "Show Offline Channels",
        component: "setting-check-box"
      },
      changed: () => {
        this.updateSettings();
        this.rerenderList();
      }
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.show_all", {
      default: false,
      ui: {
        sort: 2,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General @{"sort": -999} >> General @{"sort": -999}',
        title: "Always Show All Channels",
        description: "List every channel at once, without the **Show More** / **Show Less**-buttons.",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.sort", {
      default: "recommended",
      ui: {
        sort: 3,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General @{"sort": -999} >> General @{"sort": -999}',
        title: "Sort Order",
        description: 'How the followed channels are sorted. This can also be changed by clicking "Followed Channels" at the top of the sidebar. Live channels are always listed before offline ones.',
        component: "setting-select-box",
        data: SORTS.map(option => ({ value: option.value, title: option.title }))
      },
      changed: () => {
        this.updateSettings();
        this.syncTwitchSort();
      }
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.uptime", {
      default: true,
      ui: {
        sort: 0,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Appearance',
        title: "Stream Uptime",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.show_avatars", {
      default: true,
      ui: {
        sort: 1,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Appearance',
        title: "Show Avatars",
        description: "Avatars are always shown when the sidebar is collapsed.",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.avatar_outline", {
      default: true,
      ui: {
        sort: 2,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Appearance',
        title: "Show Avatar Border",
        description: "Show the coloured border around avatars in the sidebar.",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.viewer_count", {
      default: 2,
      ui: {
        sort: 3,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Appearance',
        title: "Viewer Count",
        component: "setting-select-box",
        data: [
          { value: 0, title: "Hidden" },
          { value: 1, title: "Full" },
          { value: 2, title: "Shortened" }
        ]
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.name_format", {
      default: 0,
      ui: {
        sort: 4,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Appearance',
        title: "International Names",
        description: 'Show international display names.',
        component: "setting-select-box",
        data: [
          { value: 0, title: "International Name (Username)" },
          { value: 1, title: "International Name" },
          { value: 2, title: "Username" }
        ]
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.clickable_categories", {
      default: true,
      ui: {
        sort: 5,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Appearance',
        title: "Clickable Categories",
        description: "Clicking a stream's category opens that category's directory instead of the channel.",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.title_fallback", {
      default: true,
      ui: {
        sort: 6,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Appearance',
        title: "Show Title Without Category",
        description: "When a stream has no category, show the stream title in it's place.",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.compact_events", {
      default: true,
      ui: {
        sort: 0,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Events',
        title: "Compact Events",
        description: "When a channel has more than one event, show them all on the stream as a single row of icons (with the Hype Train level and Watch Streak count), instead of only the most important one. The tooltip always shows every event in full.",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.hidden_events", {
      default: [],
      changed: () => {
        this.updateSettings();
        for (const fn of this.event_listeners) fn();
      }
    });

    this.settings.addUI("addon.trubbel.twilight.custom_sidebar.events.manage", {
      sort: 1,
      path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Events',
      title: "Events",
      description: "Choose which events are shown on streams and in tooltips.",
      component: () => import("../../components/main_menu/custom-sidebar-events.vue"),
      groups: EVENT_GROUPS,
      getHidden: () => this.settings.get("addon.trubbel.twilight.custom_sidebar.hidden_events") || [],
      setHidden: list => this.setHiddenEvents(list),
      subscribe: fn => {
        this.event_listeners.add(fn);
        return () => this.event_listeners.delete(fn);
      }
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.folders.enabled", {
      default: false,
      ui: {
        sort: 0,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Folders >> General @{"sort": -999}',
        title: "Enable Folders",
        description: "Group channels into folders, shown as collapsible sections in the sidebar. Pinned channels stay at the top and aren't shown in folders.",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.folders.hide_empty", {
      default: true,
      ui: {
        sort: 1,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Folders >> General @{"sort": -999}',
        title: "Hide a folder when every channel in it is offline",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.folders.hide_offline", {
      default: true,
      ui: {
        sort: 2,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Folders >> General @{"sort": -999}',
        title: "Only show live channels inside folders",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.addUI("addon.trubbel.twilight.custom_sidebar.folders.manage", {
      sort: 0,
      path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Folders >> Folders',
      title: "Folders",
      description: "Create folders and choose which channels go in them. A channel can only be in one folder, so adding it to another one moves it.\n\nFolders are shown in this order:",
      component: () => import("../../components/main_menu/custom-sidebar-folders.vue"),
      getFolders: () => this.getFolders(),
      setFolders: list => this.setFolders(list),
      subscribe: fn => {
        this.folder_listeners.add(fn);
        return () => this.folder_listeners.delete(fn);
      }
    });

    this.settings.addUI("addon.trubbel.twilight.custom_sidebar.pinned.manage", {
      sort: 0,
      path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Pinned Channels >> Pinned Channels',
      title: "Pinned Channels",
      description: "These are always listed at the top of the sidebar. (live channels before offline ones)\n\nDrag the handle or use the arrows to reorder them. You can also pin and unpin channels with the pin button on each stream.",
      component: () => import("../../components/main_menu/custom-sidebar-pinned-channels.vue"),
      getPinned: () => this.getPinned(),
      setPinned: list => this.setPinned(list),
      subscribe: fn => {
        this.pin_listeners.add(fn);
        return () => this.pin_listeners.delete(fn);
      }
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.preview", {
      default: 1,
      ui: {
        sort: 0,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Tooltips >> Preview',
        title: "Preview Type",
        description: "**Note:** Video previews of streams with content warnings (such as mature-rated games) may show \"intended for certain audiences\" overlays. Press and hold down **Shift** while a tooltip is open to keep it in place, then click on **Start Watching** in the preview.",
        component: "setting-select-box",
        data: [
          { value: 0, title: "No Preview" },
          { value: 1, title: "Thumbnail" },
          { value: 2, title: "Video" }
        ]
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.preview.quality", {
      default: "160p30",
      ui: {
        sort: 1,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Tooltips >> Preview',
        title: "Preview Quality",
        component: "setting-select-box",
        data: [
          { value: "160p30", title: "160p" },
          { value: "360p30", title: "360p" },
          { value: "480p30", title: "480p" },
          { value: "chunked", title: "Source" }
        ]
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.preview.audio", {
      default: false,
      ui: {
        sort: 2,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Tooltips >> Preview',
        title: "Preview Audio",
        component: "setting-check-box"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.preview.size", {
      default: 480,
      ui: {
        sort: 4,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Tooltips >> Tooltip',
        title: "Tooltip Size",
        description: "Adjust the size of the tooltip and it's preview.",
        component: () => import("../../components/main_menu/setting-slider.vue"),
        min: 280,
        max: 1000,
        step: 10,
        ratio: 16 / 9,
        unit: "px"
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.preview.delay", {
      default: 500,
      ui: {
        sort: 3,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Tooltips >> Tooltip',
        title: "Tooltip Delay",
        description: "How long to hover before the tooltip is shown, in milliseconds. Use `0` for no delay.",
        component: "setting-text-box",
        process(val) {
          const num = parseInt(String(val).replace(/[^\d]/g, ""), 10);
          if (isNaN(num) || num < 0 || num > 5000) return 500;
          return num;
        }
      },
      changed: () => this.updateSettings()
    });

    this.FollowedList = this.fine.define(
      "trubbel-followed-list",
      n => n.injectedLatencyTracking && n.props && n.props.OnlineChannelRenderer && n.props.section && n.props.section.sectionId === FOLLOWED_SECTION_ID
    );

    this.SideNavCard = this.fine.define(
      "trubbel-side-nav-card",
      n => n.injectedLatencyTracking && n.props && n.props.linkTo && has(n.props, "tooltipContent") && has(n.props, "metadataRight")
    );

    this.cards = new Map();
    this.pin_listeners = new Set();
    this.folder_listeners = new Set();
    this.event_listeners = new Set();
    this.uptime = new UptimeStore(this.twitch_data);

    this.patched_list = null;
    this.original_list_render = null;
    this.sidebar = null;
    this.styleLink = null;
    this.vue = null;
    this.side_vue = null;
    this.mount = null;
    this.refresh_timer = null;
    this.active = false;

    this.pushItems = debounce(this.pushItems, 100);
  }

  getSettings() {
    const get = key => this.settings.get(`addon.trubbel.twilight.custom_sidebar.${key}`);

    return {
      show_offline: get("show_offline"),
      show_all: get("show_all"),
      sort: get("sort"),
      uptime: get("uptime"),
      show_avatars: get("show_avatars"),
      avatar_outline: get("avatar_outline"),
      viewer_count: get("viewer_count"),
      hide_viewers: get("viewer_count") === 0,
      name_format: get("name_format"),
      clickable_categories: get("clickable_categories"),
      title_fallback: get("title_fallback"),
      folders_enabled: get("folders.enabled"),
      folders_hide_empty: get("folders.hide_empty"),
      folders_hide_offline: get("folders.hide_offline"),
      hidden_events: get("hidden_events") || [],
      compact_events: get("compact_events"),
      preview: get("preview"),
      preview_quality: get("preview.quality"),
      preview_audio: get("preview.audio"),
      preview_delay: get("preview.delay"),
      preview_size: get("preview.size"),
      swap_sidebars: this.settings.get("layout.swap-sidebars"),
      is_dark: this.settings.get("theme.is-dark")
    };
  }

  onEnable() {
    if (this.settings.get("addon.trubbel.twilight.custom_sidebar.enabled")) this.start();
  }

  onDisable() {
    this.stop();
  }

  start() {
    if (this.active) return;

    this.active = true;

    this.styleLink = createElement("link", {
      id: "trubbel-custom-sidebar",
      "data-addon": "trubbel",
      href: STYLE_URL,
      rel: "stylesheet",
      type: "text/css",
      crossOrigin: "anonymous"
    });
    document.head.appendChild(this.styleLink);

    this.sidebar = new Dialog(() => this.buildSidebar(), {
      prepend: true,
      selectors: {
        maximized: SIDEBAR_CONTAINER
      }
    });
    this.sidebar.exclusive = false;
    this.sidebar.maximized = true;
    this.sidebar.on("hide", this.destroyVue, this);

    this.FollowedList.ready(cls => this.patchList(cls));
    this.FollowedList.on("mount", this.syncTwitchSort, this);

    this.SideNavCard.on("mount", this.updateCard, this);
    this.SideNavCard.on("update", this.updateCard, this);
    this.SideNavCard.on("unmount", this.removeCard, this);
    this.SideNavCard.ready((cls, instances) => {
      for (const inst of instances) this.updateCard(inst);
    });

    this.uptime.attach();
    this.uptime_unsubscribe = this.uptime.subscribe(() => this.pushUptimes());

    this.on("settings:changed:layout.swap-sidebars", this.updateSettings, this);
    this.on("settings:changed:theme.is-dark", this.updateSettings, this);
    this.settings.provider.on("changed", this.onProviderChange, this);

    this.layout = this.site.children.layout;
    this.layout.SideBar.on("mount", this.onSideBarChange, this);
    this.layout.SideBar.on("mutate", this.onSideBarChange, this);
    this.layout.SideBar.each(() => this.onSideBarChange());

    this.startRefresh();
  }

  stop() {
    if (!this.active) return;

    this.active = false;

    clearInterval(this.refresh_timer);
    this.refresh_timer = null;

    this.off("settings:changed:layout.swap-sidebars", this.updateSettings, this);
    this.off("settings:changed:theme.is-dark", this.updateSettings, this);
    this.settings.provider.off("changed", this.onProviderChange, this);

    if (this.layout) {
      this.layout.SideBar.off("mount", this.onSideBarChange, this);
      this.layout.SideBar.off("mutate", this.onSideBarChange, this);
      this.layout = null;
    }

    this.FollowedList.off("mount", this.syncTwitchSort, this);

    this.SideNavCard.off("mount", this.updateCard, this);
    this.SideNavCard.off("update", this.updateCard, this);
    this.SideNavCard.off("unmount", this.removeCard, this);

    if (this.patched_list) {
      this.patched_list.prototype.render = this.original_list_render;
      this.patched_list = null;
      this.original_list_render = null;
      this.rerenderList();
    }

    this.uptime.detach();
    if (this.uptime_unsubscribe) {
      this.uptime_unsubscribe();
      this.uptime_unsubscribe = null;
    }

    if (this.sidebar) {
      this.sidebar.hide();
      this.sidebar.off("hide", this.destroyVue, this);
      this.sidebar = null;
    }

    this.destroyVue();

    if (this.styleLink) {
      this.styleLink.remove();
      this.styleLink = null;
    }

    this.cards.clear();
    this.uptime.clear();
  }

  patchList(cls) {
    if (this.patched_list || !this.active) return;

    const t = this,
      original = (this.original_list_render = cls.prototype.render);

    cls.prototype.render = function () {
      const props = this.props,
        section = props.section;

      if (!section) return original.call(this);

      const total = section.streams.length + (t.settings.get("addon.trubbel.twilight.custom_sidebar.show_offline") ? section.offlineChannels.length : 0);

      this.props = {
        ...props,
        initialDisplayAmount: total,
        maxDisplayCount: total
      };

      try {
        return original.call(this);
      } finally {
        this.props = props;
      }
    };

    this.patched_list = cls;
    this.log.info("Patched FollowedSideNavList");
    this.rerenderList();
    this.syncTwitchSort();
  }

  getPinned() {
    const value = this.settings.provider.get(PINNED_KEY);
    return Array.isArray(value) ? value.filter(login => typeof login === "string").map(login => login.toLowerCase()) : [];
  }

  togglePin(login, button) {
    if (!login) return;

    if (button) this.hideTooltip(button);

    login = login.toLowerCase();

    const pinned = this.getPinned(),
      index = pinned.indexOf(login);

    if (index === -1) pinned.push(login);
    else pinned.splice(index, 1);

    this.settings.provider.set(PINNED_KEY, pinned);
    this.pushPinned();

    requestAnimationFrame(() => {
      this.hideStalePinTooltips();
      this.emit("tooltips:cleanup");
    });
  }

  hideStalePinTooltips() {
    const tips = this.resolve("tooltips")?.tips;
    if (!tips?.elements) return;

    for (const el of [...tips.elements]) if (STALE_TOOLTIPS.some(cls => el.classList?.contains(cls)) && !el.matches(":hover")) this.hideTooltip(el);
  }

  hideTooltip(el) {
    const tips = this.resolve("tooltips")?.tips;
    if (!tips || !el) return;

    tips._exit(el);
    const tip = el[tips._accessor];
    if (tip?.visible) tips.hide(tip);
  }

  setPinned(list) {
    const pinned = [...new Set((list || []).map(login => String(login).toLowerCase()))];
    this.settings.provider.set(PINNED_KEY, pinned);
    this.pushPinned();
    this.emit("tooltips:cleanup");
  }

  pushPinned() {
    const root = this.vueRoot;
    if (root) root.pinned = this.getPinned();

    for (const fn of this.pin_listeners) fn();
  }

  onProviderChange(key) {
    if (key === PINNED_KEY) this.pushPinned();
    else if (key === FOLDERS_KEY) this.pushFolders();
  }

  getFolders() {
    return this.normalizeFolders(this.settings.provider.get(FOLDERS_KEY));
  }

  normalizeFolders(value) {
    if (!Array.isArray(value)) return [];

    const seen = new Set(),
      ids = new Set();

    return value
      .filter(folder => folder && typeof folder === "object")
      .map(folder => {
        let id = typeof folder.id === "string" && folder.id ? folder.id : null;
        if (!id || ids.has(id)) id = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
        ids.add(id);

        const channels = [];
        for (const login of Array.isArray(folder.channels) ? folder.channels : []) {
          if (typeof login !== "string") continue;

          const lower = login.toLowerCase();
          if (lower && !seen.has(lower)) {
            seen.add(lower);
            channels.push(lower);
          }
        }

        return {
          id,
          name: String(folder.name || "").trim() || "Folder",
          collapsed: !!folder.collapsed,
          channels
        };
      });
  }

  setFolders(list) {
    this.settings.provider.set(FOLDERS_KEY, this.normalizeFolders(list));
    this.pushFolders();
  }

  toggleFolder(id) {
    const folders = this.getFolders(),
      folder = folders.find(f => f.id === id);

    if (!folder) return;

    folder.collapsed = !folder.collapsed;
    this.setFolders(folders);
    this.cleanupTooltips();
  }

  cleanupTooltips() {
    requestAnimationFrame(() => {
      this.hideStalePinTooltips();
      this.emit("tooltips:cleanup");
    });
  }

  pushFolders() {
    const root = this.vueRoot;
    if (root) root.folders = this.getFolders();

    for (const fn of this.folder_listeners) fn();
  }

  formatShort(value) {
    value = value || 0;

    const intl = this.site.getCore()?.intl;
    if (intl && typeof intl.formatNumberShort === "function") {
      try {
        return intl.formatNumberShort(value, { maximumFractionDigits: 1 });
      } catch (err) {
        /* fall through */
      }
    }

    if (!this._short_format)
      this._short_format = new Intl.NumberFormat(undefined, {
        notation: "compact",
        maximumFractionDigits: 1
      });

    return this._short_format.format(value);
  }

  setHiddenEvents(list) {
    const profile = this.settings.profile(0);
    if (profile) profile.set("addon.trubbel.twilight.custom_sidebar.hidden_events", Array.from(new Set(list)));
  }

  setSort(value) {
    const profile = this.settings.profile(0);
    if (profile) profile.set("addon.trubbel.twilight.custom_sidebar.sort", value);
  }

  syncTwitchSort() {
    if (!this.active) return;

    const wanted = this.settings.get("addon.trubbel.twilight.custom_sidebar.sort") === "recommended" ? "recommended" : "viewers_desc";

    for (const inst of this.FollowedList.instances) {
      const sort = inst.props?.sort;
      if (sort && typeof sort.setSortType === "function" && sort.type !== "unknown" && sort.type !== wanted) sort.setSortType(wanted);
    }
  }

  rerenderList() {
    for (const inst of this.FollowedList.instances) inst.forceUpdate();
  }

  updateCard(inst) {
    const props = inst?.props;
    if (!props || props["data-test-selector"] !== "followed-channel") return;

    this.cards.set(inst, cardToItem(props));
    this.pushItems();
  }

  removeCard(inst) {
    if (this.cards.delete(inst)) this.pushItems();
  }

  pushItems() {
    const items = [...this.cards.values()].sort((a, b) => a.index - b.index);
    const live_ids = new Set();
    for (const item of items)
      if (item.stream) {
        live_ids.add(item.stream.id);
        this.uptime.request(item.id, item.stream.id);
      }

    if (items.length) this.uptime.prune(live_ids);

    const root = this.vueRoot;
    if (root) {
      root.items = items;
      root.loaded = items.length > 0 || this.FollowedList.instances.size > 0;
    }
  }

  pushUptimes() {
    const root = this.vueRoot;
    if (root) root.uptimes = this.uptime.toObject();
  }

  startRefresh() {
    clearInterval(this.refresh_timer);
    this.refresh_timer = null;

    if (!this.active) return;

    this.refresh_timer = setInterval(() => this.refresh(), REFRESH_INTERVAL);
  }

  refresh() {
    if (document.hidden) return;

    const query = this.apollo.getQuery("SideNav");
    if (query) query.refetch().catch(err => this.log.warn("SideNav refetch failed:", err));
  }

  get vueRoot() {
    return this.side_vue?.$children[0] || null;
  }

  onSideBarChange() {
    if (!this.sidebar) return;

    if (this.sidebar.visible && this.sidebar.element?.isConnected) return;
    if (this.sidebar.visible) this.sidebar.hide();

    if (document.querySelector(SIDEBAR_CONTAINER)) this.sidebar.show();
  }

  async loadVue() {
    if (this.vue) return this.vue;

    const vue = await this.resolve("vue", true);
    if (!vue.enabled) await vue.enable();

    vue.component((await import("../../modules/twilight/custom-sidebar/components.js")).default);
    return (this.vue = vue);
  }

  buildSidebar() {
    const mount = (this.mount = (
      <div class="tw-full-width">
        <div class="ts-expanded tw-align-center tw-c-text-alt-2 tw-mg-y-2">Loading...</div>
      </div>
    ));

    this.loadVue()
      .then(vue => {

        if (this.mount !== mount) return;

        this.side_vue = new vue.Vue({
          el: mount,
          render: h =>
            h("ts-sidebar", {
              settings: this.getSettings(),
              items: [...this.cards.values()].sort((a, b) => a.index - b.index),
              uptimes: this.uptime.toObject(),
              loaded: this.cards.size > 0 || this.FollowedList.instances.size > 0,
              setSort: value => this.setSort(value),
              pinned: this.getPinned(),
              togglePin: (login, button) => this.togglePin(login, button),
              folders: this.getFolders(),
              toggleFolder: id => this.toggleFolder(id),
              cleanupTooltips: () => this.cleanupTooltips(),
              formatShort: value => this.formatShort(value)
            })
        });

        this.pushItems();
      })
      .catch(err => this.log.error("Unable to load the sidebar:", err));

    return <div class="maximized ffz-dialog ts-dialog">{mount}</div>;
  }

  destroyVue() {
    if (this.side_vue) {
      this.side_vue.$destroy();
      this.side_vue = null;
    }
    this.mount = null;
  }

  updateSettings() {
    const root = this.vueRoot;
    if (root) root.settings = this.getSettings();
  }
}