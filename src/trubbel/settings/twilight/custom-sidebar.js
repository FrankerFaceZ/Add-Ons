import { EVENT_GROUPS, FOLLOWED_SECTION_ID, LIST_SORTS, SECTIONS, SECTION_SELECTORS, SORTS, UptimeStore, cardToItem, categoryToItem, getSectionIcon, getSectionType, getDefaultFollowedIcon } from "../../modules/twilight/custom-sidebar/data";
import STYLE_URL from "../../modules/twilight/custom-sidebar/styles/custom-sidebar.scss";

const { Dialog } = FrankerFaceZ.utilities.dialog;
const { createElement } = FrankerFaceZ.utilities.dom;
const { has, debounce } = FrankerFaceZ.utilities.object;

const SIDEBAR_CONTAINER = ".side-bar-contents>nav>div>div:first-child";

const REFRESH_INTERVAL = 60 * 1000;

const PINNED_KEY = "addon.trubbel.twilight.custom_sidebar.pinned";
const FOLDERS_KEY = "addon.trubbel.twilight.custom_sidebar.folders";

const STALE_TOOLTIPS = ["ts-card__pin", "ts-folder__avatar", "ts-sidebar__toggle-icon", "ts-category", "ts-section__icon"];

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

    this.settings.add("addon.trubbel.twilight.custom_sidebar.show_guests", {
      default: true,
      ui: {
        sort: 7,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > General >> Appearance',
        title: "Show Guests",
        description: "Show the guest avatar and guest count (like `+2`) on channels with guests. Guests are always listed in tooltips.",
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
      getExtraTerms: () => EVENT_GROUPS.flatMap(group => [group.name, ...group.events.map(event => event.title)]),
      getHidden: () => this.settings.get("addon.trubbel.twilight.custom_sidebar.hidden_events") || [],
      setHidden: list => this.setHiddenEvents(list),
      subscribe: fn => {
        this.event_listeners.add(fn);
        return () => this.event_listeners.delete(fn);
      }
    });

    SECTIONS.forEach((type, index) => {
      this.settings.add(`addon.trubbel.twilight.custom_sidebar.sections.${type.key}`, {
        default: true,
        ui: {
          sort: index,
          path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Sections @{"sort": -998} >> Sections',
          title: type.title,
          description: type.description,
          component: "setting-check-box"
        },
        changed: () => {
          this.rerenderSections();
          this.pushSections();
        }
      });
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

    this.settings.add("addon.trubbel.twilight.custom_sidebar.folders.sort", {
      default: "added",
      ui: {
        sort: 3,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Folders >> General @{"sort": -999}',
        title: "Sort Channels in Folders",
        description: "How channels are sorted inside each folder. Live channels are always listed before offline ones.",
        component: "setting-select-box",
        data: LIST_SORTS.map(option => ({ value: option.value, title: option.title }))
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

    this.settings.add("addon.trubbel.twilight.custom_sidebar.pinned.sort", {
      default: "added",
      ui: {
        sort: 0,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Pinned Channels >> General @{"sort": -999}',
        title: "Sort Pinned Channels",
        description: "How pinned channels are sorted. **Order Added** follows the list below. Live channels are always listed before offline ones.",
        component: "setting-select-box",
        data: LIST_SORTS.map(option => ({ value: option.value, title: option.title }))
      },
      changed: () => this.updateSettings()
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

    this.settings.add("addon.trubbel.twilight.custom_sidebar.tooltip.guest_sort", {
      default: "default",
      ui: {
        sort: 0,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Tooltips >> Appearance',
        title: "Sort Guests",
        description: "How guests are sorted in tooltips.",
        component: "setting-select-box",
        data: [
          { value: "default", title: "Default" },
          { value: "viewers_desc", title: "Viewers (High to Low)" },
          { value: "viewers_asc", title: "Viewers (Low to High)" },
          { value: "name_asc", title: "Name (A to Z)" },
          { value: "name_desc", title: "Name (Z to A)" }
        ]
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.tooltip.costream_sort", {
      default: "default",
      ui: {
        sort: 1,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Tooltips >> Appearance',
        title: "Sort Co-streamers",
        description: "How co-streamers are sorted in the tooltip of the channel hosting the co-stream.",
        component: "setting-select-box",
        data: [
          { value: "default", title: "Default" },
          { value: "viewers_desc", title: "Viewers (High to Low)" },
          { value: "viewers_asc", title: "Viewers (Low to High)" },
          { value: "name_asc", title: "Name (A to Z)" },
          { value: "name_desc", title: "Name (Z to A)" }
        ]
      },
      changed: () => this.updateSettings()
    });

    this.settings.add("addon.trubbel.twilight.custom_sidebar.preview.hidden", {
      default: 0,
      ui: {
        sort: 5,
        path: 'Add-Ons > Trubbel\u2019s Utilities > Overall > Custom Sidebar > Tooltips >> Preview',
        title: "Hidden Thumbnails",
        description: "Hide the preview of streams in categories listed under [Directory > Categories > Hidden Thumbnails](~directory.categories), using the **Hidden Style** chosen there (replace or blur the image).",
        component: "setting-select-box",
        data: [
          { value: 0, title: "Disabled" },
          { value: 1, title: "Hide Preview" },
          { value: 2, title: "Hide Preview and Title" }
        ]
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

    this.SectionList = this.fine.define(
      "trubbel-section-list",
      n => n.injectedLatencyTracking && n.props && n.props.OnlineChannelRenderer && n.props.section && n.props.section.sectionId && n.props.section.sectionId !== FOLLOWED_SECTION_ID
    );

    this.cards = new Map();
    this.section_cards = new Map();
    this.section_initial = new Map();
    this.section_icons = new Map();
    this.pin_listeners = new Set();
    this.folder_listeners = new Set();
    this.event_listeners = new Set();
    this.uptime = new UptimeStore(this.twitch_data);

    this.patched = new Map();
    this.sidebar = null;
    this.styleLink = null;
    this.vue = null;
    this.side_vue = null;
    this.mount = null;
    this.refresh_timer = null;
    this.active = false;

    this.pushItems = debounce(this.pushItems, 100);
    this.pushSections = debounce(this.pushSections, 100);
  }

  getSettings() {
    const get = key => this.settings.get(`addon.trubbel.twilight.custom_sidebar.${key}`);

    return {
      show_offline: get("show_offline"),
      show_all: get("show_all"),
      sort: get("sort"),
      uptime: get("uptime"),
      show_avatars: get("show_avatars"),
      show_guests: get("show_guests"),
      guest_sort: get("tooltip.guest_sort"),
      costream_sort: get("tooltip.costream_sort"),
      avatar_outline: get("avatar_outline"),
      viewer_count: get("viewer_count"),
      hide_viewers: get("viewer_count") === 0,
      name_format: get("name_format"),
      clickable_categories: get("clickable_categories"),
      title_fallback: get("title_fallback"),
      folders_enabled: get("folders.enabled"),
      folders_hide_empty: get("folders.hide_empty"),
      folders_hide_offline: get("folders.hide_offline"),
      folders_sort: get("folders.sort"),
      pinned_sort: get("pinned.sort"),
      hidden_events: get("hidden_events") || [],
      compact_events: get("compact_events"),
      preview: get("preview"),
      preview_quality: get("preview.quality"),
      preview_audio: get("preview.audio"),
      preview_delay: get("preview.delay"),
      preview_size: get("preview.size"),
      preview_hidden: get("preview.hidden"),
      hidden_games: this.settings.provider.get("directory.game.hidden-thumbnails", []),
      hidden_style: this.settings.get("directory.hidden.style"),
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

    this.SectionList.ready(cls => this.patchList(cls));
    this.SectionList.on("mount", this.pushSections, this);
    this.SectionList.on("update", this.pushSections, this);
    this.SectionList.on("unmount", this.pushSections, this);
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
    this.on("settings:changed:directory.hidden.style", this.updateSettings, this);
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
    this.off("settings:changed:directory.hidden.style", this.updateSettings, this);
    this.settings.provider.off("changed", this.onProviderChange, this);

    if (this.layout) {
      this.layout.SideBar.off("mount", this.onSideBarChange, this);
      this.layout.SideBar.off("mutate", this.onSideBarChange, this);
      this.layout = null;
    }

    this.FollowedList.off("mount", this.syncTwitchSort, this);

    this.SectionList.off("mount", this.pushSections, this);
    this.SectionList.off("update", this.pushSections, this);
    this.SectionList.off("unmount", this.pushSections, this);

    this.SideNavCard.off("mount", this.updateCard, this);
    this.SideNavCard.off("update", this.updateCard, this);
    this.SideNavCard.off("unmount", this.removeCard, this);

    if (this.patched.size) {
      for (const [cls, original] of this.patched) cls.prototype.render = original;
      this.patched.clear();
      this.rerenderList();
      this.rerenderSections();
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
    this.section_cards.clear();
    this.section_initial.clear();
    this.section_icons.clear();
    this.uptime.clear();
  }

  // Followed Channels and the other sections can share a list component, so each class is only patched once
  patchList(cls) {
    if (!cls || this.patched.has(cls) || !this.active) return;

    const t = this,
      original = cls.prototype.render;

    cls.prototype.render = function () {
      const props = this.props,
        section = props.section;

      if (!section) return original.call(this);

      let total;

      if (section.sectionId === FOLLOWED_SECTION_ID)
        total = section.streams.length + (t.settings.get("addon.trubbel.twilight.custom_sidebar.show_offline") ? section.offlineChannels.length : 0);
      else {
        t.section_initial.set(section.sectionId, props.initialDisplayAmount);
        if (!t.isSectionEnabled(section)) return original.call(this);

        total = section.streams.length + section.offlineChannels.length + section.categories.length;
      }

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

    this.patched.set(cls, original);
    this.log.info("Patched sidebar list");
    this.rerenderList();
    this.rerenderSections();
    this.syncTwitchSort();
  }

  rerenderSections() {
    for (const inst of this.SectionList.instances) inst.forceUpdate();
  }

  isSectionEnabled(section) {
    if (!section || section.sectionId === FOLLOWED_SECTION_ID) return false;

    const type = getSectionType(section);
    return !!type && this.settings.get(`addon.trubbel.twilight.custom_sidebar.sections.${type.key}`);
  }

  getSections() {
    const lists = [];
    for (const inst of this.SectionList.instances) if (inst.props?.section && inst.props.section.sectionId !== FOLLOWED_SECTION_ID) lists.push({ inst, node: this.fine.getHostNode(inst) });

    lists.sort((a, b) => {
      if (!a.node || !b.node || a.node === b.node) return 0;
      return a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });

    const by_selector = new Map(),
      other = new Map();

    for (const { selector, item } of this.section_cards.values()) {
      const pool = SECTION_SELECTORS.has(selector) ? by_selector.get(selector) || by_selector.set(selector, new Map()).get(selector) : other;
      pool.set(item.id, item);
    }

    const out = [],
      seen = new Set();

    for (const { inst, node } of lists) {
      const section = inst.props.section,
        id = section.sectionId;

      this.readSectionIcon(node, id);

      if (seen.has(id) || !this.isSectionEnabled(section)) continue;
      seen.add(id);

      const type = getSectionType(section);
      let items;

      if (type.key === "categories") items = section.categories.filter(entry => entry?.category?.slug).map(entry => categoryToItem(entry.category));
      else {
        const pool = (type.selector && by_selector.get(type.selector)) || other;
        items = [...section.streams, ...section.offlineChannels].map(entry => pool.get(entry.user?.id)).filter(Boolean);
      }

      if (!items.length) continue;

      out.push({
        id,
        key: type.key,
        title: typeof inst.props.title === "string" && inst.props.title ? inst.props.title : type.title,
        initial: this.section_initial.get(id) || 5,
        icon: this.section_icons.get(id) || getSectionIcon(section),
        items
      });
    }

    return out;
  }

  readSectionIcon(node, id) {
    const svg = node?.querySelector?.('[data-a-target="side-nav-header-collapsed"] svg');
    if (!svg) return;

    const icon = svg.cloneNode(true);
    for (const title of icon.querySelectorAll("title")) title.remove();
    icon.removeAttribute("class");

    this.section_icons.set(id, icon);
  }

  getFollowedIcon() {
    for (const inst of this.FollowedList.instances)
      if (inst.props?.section?.sectionId === FOLLOWED_SECTION_ID) this.readSectionIcon(this.fine.getHostNode(inst), FOLLOWED_SECTION_ID);

    return this.section_icons.get(FOLLOWED_SECTION_ID) || getDefaultFollowedIcon();
  }

  pushSections() {
    const sections = this.getSections();
    this.syncUptimes(sections);

    const root = this.vueRoot;
    if (!root) return;

    root.sections = sections;
    root.followedIcon = this.getFollowedIcon();
    root.loggedIn = !!this.site.getUser();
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
    else if (key === "directory.game.hidden-thumbnails") this.updateSettings();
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
    const props = inst?.props,
      selector = props?.["data-test-selector"];

    if (!selector) return;

    if (selector === "followed-channel") {
      this.cards.set(inst, cardToItem(props));
      this.pushItems();
      return;
    }

    if (!props.userID) return;

    this.section_cards.set(inst, { selector, item: cardToItem(props) });
    this.pushSections();
  }

  removeCard(inst) {
    if (this.cards.delete(inst)) this.pushItems();
    if (this.section_cards.delete(inst)) this.pushSections();
  }

  pushItems() {
    const items = [...this.cards.values()].sort((a, b) => a.index - b.index);
    this.syncUptimes();

    const root = this.vueRoot;
    if (root) {
      root.items = items;
      root.loaded = items.length > 0 || this.FollowedList.instances.size > 0;
    }
  }

  // Followed channels, plus streams in enabled sections (getSections skips disabled ones)
  syncUptimes(sections = this.getSections()) {
    const live_ids = new Set();

    const request = item => {
      if (!item.stream) return;
      live_ids.add(item.stream.id);
      this.uptime.request(item.id, item.stream.id);
    };

    for (const item of this.cards.values()) request(item);
    for (const section of sections) for (const item of section.items) if (item.kind !== "category") request(item);

    if (live_ids.size) this.uptime.prune(live_ids);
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
              sections: this.getSections(),
              followedIcon: this.getFollowedIcon(),
              loggedIn: !!this.site.getUser(),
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
        this.pushSections();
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