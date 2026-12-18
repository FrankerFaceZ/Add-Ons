const { duration_to_string } = FrankerFaceZ.utilities.time;
const { createElement } = FrankerFaceZ.utilities.dom;

export const FOLLOWED_SECTION_ID = "provider-side-nav-followed-channels-1";
export const DEFAULT_AVATAR_COLOR = "#a970ff";

export const SECTIONS = [
  {
    key: "recommended",
    title: "Recommended Channels",
    description: "Live channels recommended for you, shown by Twitch as **Live Channels** or **Recommended Channels**.",
    ids: ["provider-side-nav-recommended-streams-1"],
    selector: "recommended-channel"
  },
  {
    key: "similar",
    title: "Similar Channels",
    description: "Channels that viewers of the channel you're watching also watch.",
    ids: ["provider-side-nav-similar-streamer-currently-watching-1"],
    selector: "similarity-channel"
  },
  {
    key: "collaborators",
    title: "Suggested Collaborators",
    description: "Streamers suggested for you to collaborate with. Twitch only shows this to some streamers.",
    ids: ["provider-suggested-collaborators-sidenav-1"],
    selector: "recommended-collab-channel"
  },
  {
    key: "popular",
    title: "Popular Channels",
    description: "Popular live channels. Twitch shows this when you aren't logged in.",
    ids: ["provider-side-nav-popular-streams-1"],
    selector: "popular-channel"
  },
  {
    key: "categories",
    title: "Recommended Categories",
    description: "Categories recommended for you."
  },
  {
    key: "other",
    title: "Other Sections",
    description: "Any other section Twitch adds to the sidebar, such as Live Shopping."
  }
];

export const SECTION_SELECTORS = new Set(SECTIONS.map(type => type.selector).filter(Boolean));

export function getSectionType(section) {
  if (!section || !section.sectionId) return null;

  const known = SECTIONS.find(type => type.ids && type.ids.includes(section.sectionId));
  if (known) return known;

  const channels = (section.streams?.length || 0) + (section.offlineChannels?.length || 0);
  if (!channels && section.categories?.length) return SECTIONS.find(type => type.key === "categories");

  return SECTIONS.find(type => type.key === "other");
}

const SECTION_ICONS = {
  followed: [[true, "m12 6.429 1.036-1.006A5.076 5.076 0 0 1 16.57 4H17c2.761 0 5 2.175 5 4.857v.417a4.788 4.788 0 0 1-1.465 3.434L12 21l-8.536-8.292A4.788 4.788 0 0 1 2 9.274v-.417C2 6.175 4.239 4 7 4h.429c1.326 0 2.597.512 3.535 1.422L12 6.429Zm-2.43.428A3.076 3.076 0 0 0 7.43 6H7C5.288 6 4 7.333 4 8.857v.417c0 .739.302 1.46.858 2L12 18.212l7.142-6.938c.556-.54.858-1.261.858-2v-.417C20 7.333 18.712 6 17 6h-.429c-.814 0-1.583.315-2.142.857L12 9.217l-2.43-2.36Z"]],
  channels: [[true, "M18 15v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3l4-2v10l-4-2ZM4 6h12v12H4V6Z"]],
  categories: [[false, "M5 2a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2V4h12a2 2 0 0 0-2-2H5Z"], [true, "M7 8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8Zm2 0h10v12H9V8Z"]],
  collaborators: [[true, "M3 7a5 5 0 1 1 6 4.9v.1a1 1 0 0 0 1 1h1a3 3 0 0 1 3 3v6h-2v-6a1 1 0 0 0-1-1h-1a2.99 2.99 0 0 1-2-.764A2.99 2.99 0 0 1 6 15H5a1 1 0 0 0-1 1v6H2v-6a3 3 0 0 1 3-3h1a1 1 0 0 0 1-1v-.1A5.002 5.002 0 0 1 3 7Zm5 3a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"], [false, "M17 8h2v3h3v2h-3v3h-2v-3h-3v-2h3V8Z"]],
  shopping: [[true, "M5.089 2.004a1 1 0 0 1 .891.8L6.62 6H21a1 1 0 0 1 .962 1.274l-2 7A1 1 0 0 1 19 15H8.42l.4 2h9.68a2.5 2.5 0 1 1-2.45 2h-6.1q.05.243.05.5a2.5 2.5 0 1 1-3.2-2.4L4 4H2V2h3zM7.5 18.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2m11 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2M8.02 13h10.225l1.429-5H7.02z"]]
};

const built_icons = {};

function buildIcon(key) {
  if (!built_icons[key])
    built_icons[key] = createElement(
      "svg",
      { width: 24, height: 24, viewBox: "0 0 24 24" },
      SECTION_ICONS[key].map(([evenodd, d]) => createElement("path", evenodd ? { "fill-rule": "evenodd", "clip-rule": "evenodd", d } : { d }))
    );

  return built_icons[key];
}

export function getDefaultFollowedIcon() {
  return buildIcon("followed");
}

export function getSectionIcon(section) {
  const type = getSectionType(section);
  if (!type) return buildIcon("channels");

  if (section.sectionId === "provider-side-nav-live-shopping-1") return buildIcon("shopping");
  if (type.key === "collaborators") return buildIcon("collaborators");
  if (type.key === "categories") return buildIcon("categories");

  return buildIcon("channels");
}

export function categoryToItem(category) {
  return {
    kind: "category",
    id: category.id,
    title: category.displayName || category.name || "",
    avatar: category.avatarURL,
    viewers: category.viewersCount ?? null,
    tags: (category.tags || []).map(tag => tag?.localizedName).filter(Boolean),
    pathname: `/directory/category/${category.slug}`
  };
}

export function getThumbnailURL(login, width = 320, height = 180) {
  return `https://static-cdn.jtvnw.net/previews-ttv/live_user_${login}-${width}x${height}.jpg`;
}

export function getVideoPreviewURL(login, settings) {
  const params = new URLSearchParams({
    channel: login,
    enableExtensions: false,
    parent: "twitch.tv",
    player: "site",
    quality: settings.preview_quality,
    muted: !settings.preview_audio,
    volume: localStorage.getItem("volume"),
    controls: false
  });

  return `https://player.twitch.tv/?${params}`;
}

export function formatUptime(created_at, enabled, now = Date.now()) {
  if (!created_at || !enabled) return null;

  const seconds = Math.floor((now - new Date(created_at).getTime()) / 1000);
  if (seconds < 1) return null;

  return duration_to_string(seconds, false, false, false, true);
}

export function isIntlName(displayName, login) {
  if (!displayName || !login) return false;

  return displayName.replace(/\s+/g, "").toLowerCase() !== login.toLowerCase();
}

export function formatName(displayName, login, mode = 0) {
  if (!isIntlName(displayName, login)) return displayName || login;

  if (mode === 2) return login;
  if (mode === 1) return displayName;
  return `${displayName} (${login})`;
}

function getDisplayName(props, stream) {
  const login = props.userLogin,
    name = stream?.broadcaster?.displayName || props.tooltipContent?.props?.stream?.user?.displayName;

  if (name) return name;

  const title = props.title || login || "",
    suffix = ` (${login})`;

  return login && title.endsWith(suffix) ? title.slice(0, -suffix.length) : title;
}

export function cardToItem(props) {
  const stream = props.metadataRight?.props?.stream,
    live = !props.offline && stream?.__typename === "Stream",
    index = parseInt(
      String(props["data-a-id"] || "")
        .split("-")
        .pop(),
      10
    ),
    costream = props.costreamDetails,
    guests = props.tooltipContent?.props?.guests,
    own_viewers = live ? props.viewerCount ?? stream.viewersCount ?? 0 : null,
    costream_total = live && costream?.totalViewersCount ? costream.totalViewersCount : null,
    collab_total = live ? stream.collaborationViewersCount ?? null : null,
    total_viewers = costream_total ?? collab_total;

  return {
    id: props.userID,
    login: props.userLogin,
    displayName: getDisplayName(props, stream),
    avatar: props.avatarSrc,
    color: props.primaryColorHex ? `#${props.primaryColorHex}` : DEFAULT_AVATAR_COLOR,
    index: isNaN(index) ? 9999 : index,
    offline: !live,
    pathname: props.linkTo?.pathname || `/${props.userLogin}`,
    linkState: props.linkTo?.state ? { ...props.linkTo.state } : null,

    game: live && typeof props.metadataLeft === "string" ? props.metadataLeft : null,
    viewers: live ? total_viewers ?? own_viewers : null,
    ownViewers: total_viewers != null && total_viewers !== own_viewers ? own_viewers : null,
    viewersType: costream_total != null ? "costream" : collab_total != null ? "collab" : null,

    stream: live
      ? {
          id: stream.id,
          type: stream.type,
          title: stream.broadcaster?.broadcastSettings?.title || "",
          gameName: stream.game?.displayName || null,
          gameKey: stream.game?.name || null,
          gameSlug: stream.game?.slug || null
        }
      : null,

    hypeTrain: live && props.activeHypeTrain?.hypeTrainStatus ? { ...props.activeHypeTrain.hypeTrainStatus } : null,

    watchStreak: props.watchStreak?.value ?? null,

    badgeDrop: props.creatorBadgeDrop ? { startAt: props.creatorBadgeDrop.startAt, endAt: props.creatorBadgeDrop.endAt } : null,

    celebration: props.streamEventCelebration || null,

    sponsor:
      live && props.sponsorship?.sponsoredSideNavChannel?.brandName
        ? {
            name: props.sponsorship.sponsoredSideNavChannel.brandName,
            logoDark: props.sponsorship.sponsoredSideNavChannel.brandLogoDarkMode || null,
            logoLight: props.sponsorship.sponsoredSideNavChannel.brandLogoLightMode || null
          }
        : null,

    discountEndsAt: live && props.creatorPromotionActivation?.endsAt ? new Date(props.creatorPromotionActivation.endsAt).getTime() || null : null,

    costream:
      live && costream
        ? {
            role: costream.role,
            count: costream.costreamersCount || 0,
            total: costream.totalViewersCount || 0,
            organizer: costream.organizer ? toPerson(costream.organizer) : null,
            top: (costream.topCostreamers || []).filter(user => user?.displayName).map(toPerson)
          }
        : null,

    guests: live && Array.isArray(guests) ? guests.filter(user => user?.displayName).map(toPerson) : []
  };
}

function toPerson(user) {
  return {
    id: user.id,
    login: user.login,
    displayName: user.displayName,
    avatar: user.profileImageURL,
    color: user.primaryColorHex ? `#${user.primaryColorHex}` : DEFAULT_AVATAR_COLOR,
    viewers: user.stream?.viewersCount ?? null,
    title: user.broadcastSettings?.title || null
  };
}

const SORT_DESC_PATH = "M6 5v10.086l-2.293-2.293-1.414 1.414L7 18.914l4.707-4.707-1.414-1.414L8 15.086V5H6Zm11 13h-3v-2h3v2Zm2-5h-5v-2h5v2Zm-5-5h8V6h-8v2Z",
  SORT_ASC_PATH = "M6 5v10.086l-2.293-2.293-1.414 1.414L7 18.914l4.707-4.707-1.414-1.414L8 15.086V5H6Zm11 1h-3v2h3V6Zm2 5h-5v2h5v-2Zm-5 5h8v2h-8v-2Z",
  RECOMMENDED_PATHS = [
    "m22 6-2.071-1.243a2 2 0 0 1-.686-.686L18 2l-1.243 2.071a2 2 0 0 1-.686.686L14 6l2.071 1.243a2 2 0 0 1 .686.686L18 10l1.243-2.071a2 2 0 0 1 .686-.686L22 6Z",
    "M5.408 11.637 2 13v2l3.408 1.363a4 4 0 0 1 2.229 2.229L9 22h2l1.363-3.408a4 4 0 0 1 2.229-2.229L18 15v-2l-3.408-1.363a4 4 0 0 1-2.229-2.229L11 6H9L7.637 9.408a4 4 0 0 1-2.229 2.229Zm.743 2.87L4.885 14l1.266-.506a6 6 0 0 0 3.343-3.343L10 8.885l.506 1.266a6 6 0 0 0 3.343 3.343l1.266.506-1.266.506a6 6 0 0 0-3.343 3.343L10 19.115l-.506-1.266a6 6 0 0 0-3.343-3.343Z"
  ],
  CLOCK_PATHS = [
    "M13 11.586V5h-2v7.414l3.293 3.293 1.414-1.414L13 11.586Z",
    "M1 12C1 5.925 5.925 1 12 1s11 4.925 11 11-4.925 11-11 11S1 18.075 1 12Zm11 9a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z"
  ];

export const SORTS = [
  { value: "recommended", title: "Recommended For You", paths: RECOMMENDED_PATHS },
  { value: "viewers_desc", title: "Viewers (High to Low)", paths: [SORT_DESC_PATH] },
  { value: "viewers_asc", title: "Viewers (Low to High)", paths: [SORT_ASC_PATH] },
  { value: "uptime_desc", title: "Uptime (High to Low)", paths: CLOCK_PATHS },
  { value: "uptime_asc", title: "Recently Started", paths: CLOCK_PATHS },
  { value: "name_asc", title: "Name (A to Z)", paths: [SORT_ASC_PATH] },
  { value: "name_desc", title: "Name (Z to A)", paths: [SORT_DESC_PATH] }
];

// Sort options for pinned channels and folders, "added" keeps the order they're listed in
export const LIST_SORTS = [{ value: "added", title: "Order Added" }, ...SORTS.filter(option => option.value !== "recommended")];

// order: logins in the order they were added, used instead of Twitch's order when given
export function sortItems(items, sort, uptimes, order = null) {
  const position = login => {
      const index = order.indexOf(login);
      return index === -1 ? Infinity : index;
    },
    by_index = order ? (a, b) => position(a.login) - position(b.login) || a.index - b.index : (a, b) => a.index - b.index,
    name = item => (item.login || item.displayName || "").toLowerCase(),
    started = item => {
      const value = item.stream && uptimes[item.stream.id];
      return value ? new Date(value).getTime() || null : null;
    };

  const compare = (get, dir) => (a, b) => {
    const va = get(a),
      vb = get(b);
    if (va == null || vb == null) return va == null && vb == null ? by_index(a, b) : va == null ? 1 : -1;
    if (va === vb) return by_index(a, b);
    return (va < vb ? -1 : 1) * dir;
  };

  let live_sort = by_index,
    offline_sort = by_index;

  switch (sort) {
    case "viewers_desc":
      live_sort = compare(item => item.viewers, -1);
      break;
    case "viewers_asc":
      live_sort = compare(item => item.viewers, 1);
      break;
    case "uptime_desc":
      live_sort = compare(started, 1);
      break;
    case "uptime_asc":
      live_sort = compare(started, -1);
      break;
    case "name_asc":
      live_sort = offline_sort = (a, b) => name(a).localeCompare(name(b)) || by_index(a, b);
      break;
    case "name_desc":
      live_sort = offline_sort = (a, b) => name(b).localeCompare(name(a)) || by_index(a, b);
      break;
  }

  return [...items.filter(item => !item.offline).sort(live_sort), ...items.filter(item => item.offline).sort(offline_sort)];
}

export const GRADIENTS = {
  "ts-grad-ath": {
    x2: "0%",
    y2: "100%",
    stops: [
      ["0%", "#9147ff"],
      ["100%", "#ff75e6"]
    ]
  },
  "ts-grad-golden": {
    x2: "0%",
    y2: "100%",
    stops: [
      ["0%", "#ecb457"],
      ["100%", "#ae6c00"]
    ]
  },
  "ts-grad-shared": {
    x2: "0%",
    y2: "100%",
    stops: [
      ["0%", "#fa1ed2"],
      ["33%", "#f093f9"],
      ["66%", "#ed722f"],
      ["100%", "#faf31a"]
    ]
  },
  "ts-grad-treasure": {
    x2: "100%",
    y2: "0%",
    stops: [
      ["0%", "#2245a4"],
      ["50%", "#4f46cd"],
      ["100%", "#874bf6"]
    ]
  },
  "ts-grad-community": {
    x2: "0%",
    y2: "100%",
    stops: [
      ["0%", "#1e69ff"],
      ["100%", "#1e69ff"]
    ]
  },
  "ts-grad-default": {
    x2: "0%",
    y2: "100%",
    stops: [
      ["0%", "#bf94ff"],
      ["100%", "#bf94ff"]
    ]
  },
  "ts-grad-discount": {
    x2: "0%",
    y2: "100%",
    stops: [
      ["0%", "#be0078"],
      ["100%", "#8205b4"]
    ]
  },
  "ts-grad-mythic": {
    x2: "100%",
    y2: "0%",
    stops: [
      ["0%", "#976700"],
      ["33%", "#ffd760"],
      ["66%", "#fff9eb"],
      ["100%", "#ffd760"]
    ]
  }
};

const TRAIN_PATH = "M2 9h3V4h2v5h5V6h-1V4h11v14h-1a2 2 0 1 1-4 0h-3a2 2 0 1 1-4 0H7a2 2 0 1 1-4 0H2V9Zm2 7v-5h16v5H4Zm16-7h-6V6h6v3Z";
const TROPHY_PATH =
  "M18 4V2H6v2H2v5a3 3 0 0 0 3 3h1.083A6.005 6.005 0 0 0 11 16.917V20H8v2h8v-2h-3v-3.083A6.005 6.005 0 0 0 17.917 12H19a3 3 0 0 0 3-3V4h-4Zm-2 0H8v7a4 4 0 0 0 8 0V4Zm2 2v4h1a1 1 0 0 0 1-1V6h-2ZM6 10V6H4v3a1 1 0 0 0 1 1h1Z";

function trainIcon(gradient, path = TRAIN_PATH) {
  return {
    viewBox: "0 0 24 24",
    paths: [{ d: path, fill: `url(#${gradient})`, evenodd: true }]
  };
}

const WATCH_STREAK_ICON = {
  viewBox: "0 0 24 24",
  paths: [
    {
      d: "M5.295 8.05 10 2l3 4 2-3 3.8 5.067a11 11 0 0 1 2.2 6.6A7.333 7.333 0 0 1 13.667 22h-3.405A7.262 7.262 0 0 1 3 14.738c0-2.423.807-4.776 2.295-6.688Zm7.801 1.411 2-3L17.2 9.267a9 9 0 0 1 1.8 5.4 5.334 5.334 0 0 1-4.826 5.31 3 3 0 0 0 .174-3.748L12 13l-2.348 3.229a3 3 0 0 0 .18 3.754A5.263 5.263 0 0 1 5 14.738c0-1.978.66-3.9 1.873-5.46l3.098-3.983 3.125 4.166Z",
      fill: "#ffb31a",
      evenodd: true
    }
  ]
};

const BADGE_DROP_ICON = {
  viewBox: "0 0 24 24",
  paths: [
    { d: "M13 2h-2v4h2V2Zm6 2h-2v2h2V4ZM5 4h2v2H5V4Z", fill: "#bf94ff" },
    {
      d: "M2 22v-9l2.417-4.029A2 2 0 0 1 6.132 8h11.736a2 2 0 0 1 1.715.971L22 13v9H2Zm18-2v-5h-7v2h-2v-2H4v5h16Zm-2.132-10 1.8 3H4.332l1.8-3h11.736Z",
      fill: "#bf94ff",
      evenodd: true
    }
  ]
};

const ANNIVERSARY_ICON = {
  viewBox: "0 0 24 24",
  paths: [
    {
      d: "M3 4.5a2.5 2.5 0 1 1 4.945.522L22 9.902a19.687 19.687 0 0 1-.817 1.793 19.486 19.486 0 0 1-12.375 9.907c-.629.164-1.27.297-1.92.398L5.315 6.993A2.5 2.5 0 0 1 3 4.5Zm6.68 3.202-2.418-.84.61 5.814L9.68 7.702Zm-1.332 9.516 3.222-8.86 3.196 1.109-3.303 9.082c-.915.44-1.872.8-2.862 1.077l-.253-2.408Zm5.834-.292a17.584 17.584 0 0 0 5.134-5.88l-2.66-.923-2.474 6.803Z",
      fill: "var(--color-text-link)",
      evenodd: true
    }
  ]
};

const CELEBRATION_ICON = {
  viewBox: "0 0 24 24",
  paths: [
    { d: "M15 2h2v2h-2V2Zm5 10h2v2h-2v-2Zm0-8v2a1 1 0 0 1-1 1h-2v2h2a3 3 0 0 0 3-3V4h-2Z", fill: "var(--color-text-link)" },
    {
      d: "M13 9a1 1 0 0 0-1 1l7 7-14 5-3-3L7 5l3.438 3.438A2.998 2.998 0 0 1 13 7h2v2h-2Zm-5.18-.351-.725 2.03 3.762 7.106 2.572-.92-2.934-5.542L7.82 8.649Zm-2.976 8.334 1.235-3.458 2.67 5.012-2.592.926-1.313-2.48Z",
      fill: "var(--color-text-link)",
      evenodd: true
    }
  ]
};
const BIRTHDAY_ICON = {
  viewBox: "0 0 24 24",
  paths: [
    {
      d: "M11 2h2v4h7a2 2 0 0 1 2 2v14H2V8a2 2 0 0 1 2-2h7V2Zm9 6H4v4.773l1.507-1.34a3 3 0 0 1 3.986 0l1.843 1.639a1 1 0 0 0 1.328 0l1.843-1.638a3 3 0 0 1 3.986 0L20 12.774V8Zm0 7.449-2.836-2.52a1 1 0 0 0-1.328 0l-1.843 1.637a3 3 0 0 1-3.986 0l-1.843-1.638a1 1 0 0 0-1.328 0L4 15.45V20h16v-4.551Z",
      fill: "var(--color-text-link)",
      evenodd: true
    }
  ]
};

const DISCOUNT_ICON = {
  viewBox: "0 0 24 24",
  paths: [
    {
      d: "M5 5.192V7H2v8h1v7h18v-7h1V7h-3V5.192a3.192 3.192 0 0 0-5.93-1.642L12 5.333 10.93 3.55A3.193 3.193 0 0 0 5 5.192ZM17 7V5.192a1.192 1.192 0 0 0-2.215-.613L13.332 7H17Zm-6.332 0L9.215 4.579A1.192 1.192 0 0 0 7 5.192V7h3.668ZM11 9v4H4V9h7Zm2 0v4h7V9h-7Zm-8 6h6v5H5v-5Zm8 0v5h6v-5h-6Z",
      fill: "url(#ts-grad-discount)",
      evenodd: true
    }
  ]
};

export function formatTimeRemaining(ends_at, now = Date.now()) {
  const diff = ends_at - now;
  if (!(diff > 0)) return null;

  const minutes = Math.floor(diff / 60000),
    hours = Math.floor(minutes / 60),
    days = Math.floor(hours / 24),
    rem_hours = hours % 24,
    rem_minutes = minutes % 60;

  if (days > 0) return rem_hours > 0 ? `${days}d ${rem_hours}h` : `${days}d`;
  if (hours > 0) return rem_minutes > 0 ? `${hours}h ${rem_minutes}m` : `${hours}h`;
  if (minutes > 0) return `${minutes}m`;
  return "< 1m";
}

function getBadgeDropTipLabel(drop, now) {
  const starts = drop.startAt ? new Date(drop.startAt).getTime() : null,
    ends = drop.endAt ? new Date(drop.endAt).getTime() : null;

  if (starts && starts > now) return `Creator Badge Drop \u2022 Starts in ${formatTimeRemaining(starts, now)}`;

  const remaining = ends ? formatTimeRemaining(ends, now) : null;
  return remaining ? `Creator Badge Drop \u2022 Ends in ${remaining}` : "Creator Badge Drop";
}

const CELEBRATIONS = {
  CreatorBirthdayStreamEventCelebration: { key: "celebration.birthday", label: "It's my birthday!", icon: BIRTHDAY_ICON },
  PartnerAnniversaryStreamEventCelebration: { key: "celebration.partner", label: "Partner Anniversary", icon: ANNIVERSARY_ICON },
  AffiliateAnniversaryStreamEventCelebration: { key: "celebration.affiliate", label: "Affiliate Anniversary", icon: ANNIVERSARY_ICON },
  FirstStreamAnniversaryStreamEventCelebration: { key: "celebration.first_stream", label: "First Streamversary!", icon: CELEBRATION_ICON }
};

export const EVENT_GROUPS = [
  {
    name: "Hype Train",
    events: [
      { key: "hype_train.regular", title: "Hype Train" },
      { key: "hype_train.all_time_high", title: "All-Time High Train" },
      { key: "hype_train.community", title: "Community Train" },
      { key: "hype_train.golden_kappa", title: "Golden Kappa Train" },
      { key: "hype_train.mythic", title: "Mythic Train" },
      { key: "hype_train.shared", title: "Shared Hype Train" },
      { key: "hype_train.treasure", title: "Treasure Train" },
      { key: "hype_train.pinata", title: "Piñata" }
    ]
  },
  {
    name: "Celebrations",
    events: [
      { key: "celebration.partner", title: "Partner Anniversary" },
      { key: "celebration.affiliate", title: "Affiliate Anniversary" },
      { key: "celebration.first_stream", title: "First Streamversary!" },
      { key: "celebration.birthday", title: "It's my birthday!" }
    ]
  },
  {
    name: "Miscellaneous",
    events: [
      { key: "watch_streak", title: "Watch Streaks" },
      { key: "badge_drop", title: "Creator Badge Drops" },
      { key: "discount", title: "Discounts" },
      { key: "sponsorship", title: "Sponsorships" }
    ]
  }
];

export function getHypeTrainInfo(status) {
  const type = status.hypeTrainType,
    shared = !!status.isSharedTrain;

  let key,
    name,
    gradient,
    icon,
    path = TRAIN_PATH,
    prefix = false,
    level = true;

  // Piñatas only last until destroyed and don't really have levels
  if (type === "PINATA") {
    key = "pinata";
    name = "Piñata";
    icon = CELEBRATION_ICON;
    level = false;
  } else if (type === "GOLDEN_KAPPA" || status.isGoldenKappaTrain) {
    key = "golden_kappa";
    name = "Golden Kappa Train";
    gradient = "ts-grad-golden";
    prefix = shared;
  } else if (status.isAllTimeHighTrain) {
    key = "all_time_high";
    name = "All-Time High Train";
    gradient = "ts-grad-ath";
    path = TROPHY_PATH;
  } else if (type === "TREASURE" || status.isTreasureTrain) {
    key = "treasure";
    name = "Treasure Train";
    gradient = "ts-grad-treasure";
  } else if (type === "COMMUNITY") {
    key = "community";
    name = "Community Train";
    gradient = "ts-grad-community";
    prefix = shared;
  } else if (type === "MYTHIC") {
    key = "mythic";
    name = "Mythic Train";
    gradient = "ts-grad-mythic";
    prefix = shared;
  } else if (shared) {
    key = "shared";
    name = "Hype Train";
    gradient = "ts-grad-shared";
    prefix = true;
  } else {
    key = "regular";
    name = "Hype Train";
    gradient = "ts-grad-default";
  }

  return {
    key: `hype_train.${key}`,
    label: `${prefix ? "Shared " : ""}${name}${level ? ` • Level ${status.level || 1}` : ""}`,
    level,
    icon: icon || trainIcon(gradient, path)
  };
}

export function getIndicators(item, settings, now = Date.now()) {
  const out = [];
  if (item.offline) return out;

  const hidden = settings.hidden_events || [],
    shown = key => !hidden.includes(key);

  if (item.sponsor && shown("sponsorship"))
    out.push({
      type: "sponsorship",
      label: `Sponsored • ${item.sponsor.name}`,
      image: settings.is_dark ? item.sponsor.logoDark || item.sponsor.logoLight : item.sponsor.logoLight || item.sponsor.logoDark
    });

  const celebration = item.celebration && CELEBRATIONS[item.celebration];
  if (celebration && shown(celebration.key)) out.push({ type: "celebration", ...celebration });

  if (item.badgeDrop && shown("badge_drop"))
    out.push({ type: "badge-drop", label: "Creator Badge Drop", tipLabel: getBadgeDropTipLabel(item.badgeDrop, now), icon: BADGE_DROP_ICON });

  if (item.hypeTrain) {
    const train = getHypeTrainInfo(item.hypeTrain);
    if (shown(train.key)) out.push({ type: "hype-train", ...train, short: train.level ? String(item.hypeTrain.level || 1) : null });
  }

  if (item.watchStreak && shown("watch_streak"))
    out.push({ type: "watch-streak", label: `Watch Streak ${item.watchStreak}`, icon: WATCH_STREAK_ICON, short: String(item.watchStreak) });

  if (item.discountEndsAt && shown("discount")) {
    const remaining = formatTimeRemaining(item.discountEndsAt, now);
    if (remaining)
      out.push({
        type: "discount",
        label: `Discount • Ends in ${remaining}`,
        tipLabel: `35% off 5+ gift subs • Ends in ${remaining}. Terms apply.`,
        icon: DISCOUNT_ICON,
        short: remaining
      });
  }

  return out;
}

export function getCostreamLabel(costream) {
  if (!costream) return null;

  if (costream.role === "ORGANIZER")
    return costream.count > 0 ? `Co-Streaming with ${costream.count} ${costream.count === 1 ? "channel" : "channels"}` : "Broadcasting a Co-Stream";

  return costream.organizer ? `Co-Streaming ${costream.organizer.displayName}` : "Co-Streaming";
}

const UPTIME_CACHE_KEY = "trubbel_custom_sidebar_uptimes";

function readUptimeCache() {
  try {
    const data = JSON.parse(localStorage.getItem(UPTIME_CACHE_KEY));
    return data && typeof data === "object" ? data : {};
  } catch (err) {
    return {};
  }
}

function writeUptimeCache(data) {
  try {
    if (Object.keys(data).length) localStorage.setItem(UPTIME_CACHE_KEY, JSON.stringify(data));
    else localStorage.removeItem(UPTIME_CACHE_KEY);
  } catch (err) {
    /* storage unavailable, the in-tab cache still works */
  }
}

export class UptimeStore {
  constructor(twitch_data) {
    this.twitch_data = twitch_data;
    this.created = new Map();
    this.pending = new Set();
    this.listeners = new Set();

    this.onStorage = this.onStorage.bind(this);
  }

  attach() {
    this.loadShared();
    window.addEventListener("storage", this.onStorage);
  }

  detach() {
    window.removeEventListener("storage", this.onStorage);
  }

  loadShared() {
    let changed = false;
    for (const [stream_id, created_at] of Object.entries(readUptimeCache())) {
      if (typeof created_at === "string" && !this.created.get(stream_id)) {
        this.created.set(stream_id, created_at);
        changed = true;
      }
    }

    return changed;
  }

  onStorage(event) {
    if (event.key === UPTIME_CACHE_KEY && this.loadShared()) this.notify();
  }

  saveShared(stream_id, created_at) {
    const data = readUptimeCache();
    if (data[stream_id] !== created_at) {
      data[stream_id] = created_at;
      writeUptimeCache(data);
    }
  }

  prune(live_ids) {
    for (const stream_id of this.created.keys()) if (!live_ids.has(stream_id)) this.created.delete(stream_id);

    const data = readUptimeCache();
    let changed = false;
    for (const stream_id of Object.keys(data))
      if (!live_ids.has(stream_id)) {
        delete data[stream_id];
        changed = true;
      }

    if (changed) writeUptimeCache(data);
  }

  request(channel_id, stream_id) {
    if (!channel_id || !stream_id || this.created.has(stream_id) || this.pending.has(stream_id)) return;

    this.pending.add(stream_id);

    this.twitch_data
      .getStreamMeta(channel_id)
      .then(stream => {
        const created_at = stream?.id === stream_id ? stream.createdAt : null;

        if (!this.created.get(stream_id)) this.created.set(stream_id, created_at);
        if (created_at) this.saveShared(stream_id, created_at);

        this.notify();
      })
      .catch(() => {})
      .finally(() => this.pending.delete(stream_id));
  }

  notify() {
    for (const fn of this.listeners) fn();
  }

  toObject() {
    const out = {};
    for (const [key, value] of this.created) if (value) out[key] = value;
    return out;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  clear() {
    this.created.clear();
    this.pending.clear();
  }
}