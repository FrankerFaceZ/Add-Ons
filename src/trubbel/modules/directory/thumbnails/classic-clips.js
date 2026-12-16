const { createElement, ManagedStyle, on, off } = FrankerFaceZ.utilities.dom;
const { print_duration } = FrankerFaceZ.utilities.time;

const CLIP_ROUTES = ["dir-game-clips", "user-clips"];

export default class ClassicClips {
  constructor(parent) {
    this.parent = parent;
    this.settings = parent.settings;
    this.elemental = parent.elemental;
    this.router = parent.router;
    this.i18n = parent.i18n;
    this.fine = parent.fine;
    this.site = parent.site;
    this.log = parent.log;

    this.style = new ManagedStyle;
    this.isActive = false;

    this.updateCard = this.updateCard.bind(this);
    this.updateFilters = this.updateFilters.bind(this);
    this.clearCard = this.clearCard.bind(this);
    this.handleClick = this.handleClick.bind(this);

    this.PortraitClipCard = this.elemental.define(
      "trubbel-portrait-clip-card",
      "div[data-a-target=\"portrait-clip-grid\"] [data-a-target^=\"portrait-clips-card-\"]",
      CLIP_ROUTES, null, 0, 0
    );
  }

  initialize() {
    const enabled = this.settings.get("addon.trubbel.directory.thumbnails.classic-clips");
    if (enabled) {
      this.enable();
    } else {
      this.disable();
    }
  }

  handleSettingChange(enabled) {
    if (enabled) {
      this.log.info("[ClassicClips] Enabling classic clip cards");
      this.enable();
    } else {
      this.log.info("[ClassicClips] Disabling classic clip cards");
      this.disable();
    }
  }

  enable() {
    if (this.isActive) return;
    this.isActive = true;

    this.style.set("classic-clips", `
      [data-a-target="portrait-clip-grid"] {
        display: grid !important;
        grid-template-columns: repeat(auto-fill, minmax(28rem, 1fr)) !important;
        column-gap: 1rem !important;
        row-gap: 0 !important;
      }
      [data-a-target="portrait-clip-grid"] > .tcc-active {
        width: auto !important;
        max-width: none !important;
      }
      .tcc-active > :not(.tcc-card) {
        display: none !important;
      }

      [data-a-target="portrait-clip-grid"] > [class*="placeholderTile--"] {
        margin-bottom: 2rem;
      }
      [data-a-target="portrait-clip-grid"] [class*="placeholderArt--"] {
        aspect-ratio: 16 / 9 !important;
        border-radius: var(--border-radius-medium) !important;
      }
      [data-a-target="portrait-clip-grid"] [class*="placeholderArt--"] + div {
        display: grid !important;
        grid-template-columns: 4rem 1fr;
        grid-auto-rows: min-content;
        column-gap: 8px;
        row-gap: 2px !important;
        padding-top: 8px !important;
      }
      [data-a-target="portrait-clip-grid"] [class*="placeholderArt--"] + div::before {
        content: "";
        grid-row: 1 / span 3;
        width: 4rem;
        height: 4rem;
        border-radius: var(--border-radius-rounded);
        background-color: var(--color-background-placeholder);
      }
      [data-a-target="portrait-clip-grid"] [class*="placeholderTitle--"] {
        display: contents;
      }
      [data-a-target="portrait-clip-grid"] [class*="placeholderArt--"] + div [class*="placeholderLine--"] {
        grid-column: 2;
        inline-size: 10rem;
        max-inline-size: 100%;
      }
      [data-a-target="portrait-clip-grid"] [class*="placeholderTitle--"] > [class*="placeholderLine--"]:first-child {
        inline-size: 15rem;
      }
      [data-a-target="portrait-clip-grid"] [class*="placeholderCategory--"] {
        order: 1;
      }
    `);

    this.PortraitClipCard.on("mount", this.updateCard);
    this.PortraitClipCard.on("unmount", this.clearCard);
    this.PortraitClipCard.each(el => this.updateCard(el));

    // FFZ emits this whenever a directory setting changes (hidden thumbnails, blur titles etc.)
    this.site.children.directory.on(":update-cards", this.updateFilters);
  }

  disable() {
    this.isActive = false;

    this.PortraitClipCard.off("mount", this.updateCard);
    this.PortraitClipCard.off("unmount", this.clearCard);
    this.PortraitClipCard.each(el => this.clearCard(el));

    this.site.children.directory.off(":update-cards", this.updateFilters);

    this.style.delete("classic-clips");
  }

  getCardProps(el) {
    // The card's own component holds the whole clip object as a prop.
    const node = this.fine.searchParentNode(el, n => n.memoizedProps?.clip?.slug);
    return node?.memoizedProps;
  }

  updateCard(el) {
    if (!this.isActive || el._tcc_card) return;

    const props = this.getCardProps(el);
    if (!props) {
      this.log.warn("[ClassicClips] No clip data found for card", el);
      return;
    }

    // Channel clips page shows the game's box art, category clips page shows the channel's avatar.
    const card = this.buildCard(props.clip, this.router.current_name === "user-clips");
    el._tcc_card = card;
    el.appendChild(card);
    el.classList.add("tcc-active");

    this.applyFilters(el, props.clip);
  }

  applyFilters(el, clip) {
    // Run FFZ's own directory card logic on the card, so hidden thumbnails,
    // blurred titles and blocked users / titles work like on the old cards.
    this.site.children.directory._updateCard(el, false, {
      type: "clips",
      slug: clip.slug,
      title: clip.title,
      categoryName: clip.game?.name,
      channelID: clip.broadcaster?.id,
      channelLogin: clip.broadcaster?.login,
      viewCount: clip.viewCount
    }, null);
  }

  updateFilters() {
    this.PortraitClipCard.each(el => {
      if (!el._tcc_card) return;
      const props = this.getCardProps(el);
      if (props) this.applyFilters(el, props.clip);
    });
  }

  clearCard(el) {
    if (el._tcc_card) {
      el._tcc_card.remove();
      el._tcc_card = null;
    }
    el.classList.remove("tcc-active", "ffz-hide-thumbnail", "tw-hide");
  }

  handleClick(event) {
    // Leave modified / middle clicks alone so "open in new tab" still works.
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;

    const link = event.currentTarget;
    const href = link.getAttribute("href");
    event.preventDefault();

    // Clip links: click Twitch's own (hidden) link for this clip, so the
    // clip feed state (category, filter, cursor) is kept like it normally is.
    if (link.dataset.tccClip) {
      const card = link.closest(".tcc-active");
      const original = card && Array.from(card.querySelectorAll(":scope > :not(.tcc-card) a"))
        .find(a => a.getAttribute("href") === href);
      if (original) {
        original.click();
        return;
      }
    }

    this.router.push(href);
  }

  buildCard(clip, isChannelPage) {
    const login = clip.broadcaster?.login;
    const name = clip.broadcaster?.displayName || login;
    const clipURL = `/${login}/clip/${clip.slug}`;
    const landscape = clip.assets?.find(asset => asset?.id?.endsWith("/LANDSCAPE"));
    const thumbnail = landscape?.thumbnailURL || clip.thumbnailURL;
    const accent = clip.broadcaster?.primaryColorHex ? `#${clip.broadcaster.primaryColorHex}` : "var(--color-fill-brand)";

    const curatorName = clip.curator?.login;
    const curator = curatorName && (clip.isAutoCurated
      ? this.i18n.t("addon.trubbel.directory.clips.auto-clipped-by", "Auto Clip by {name}", { name: curatorName })
      : this.i18n.t("addon.trubbel.directory.clips.clipped-by", "Clipped by {name}", { name: curatorName }));

    const views = new Intl.NumberFormat(this.i18n.locale, { notation: "compact", maximumFractionDigits: 1 }).format(clip.viewCount || 0);

    const transition = {
      transitionProperty: "transform",
      transitionTimingFunction: "ease",
      transitionDuration: "var(--timing-short)"
    };

    const stat = position => ({
      pointerEvents: "none",
      position: "absolute",
      margin: "var(--space-0100, 0.8rem)",
      ...position
    });

    const statBox = {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "0 0.4rem",
      background: "var(--color-background-overlay-alt)",
      color: "var(--color-text-overlay)",
      fontSize: "var(--font-size-4)",
      borderRadius: "var(--border-radius-small)"
    };

    const metaLine = {
      fontSize: "var(--font-size-4)",
      color: "var(--color-text-alt-2)",
      lineHeight: "var(--line-height-body)",
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis"
    };

    // Hover accent pieces, each with its resting and hovered transform.
    const cornerTop = (<div style={{
      ...transition,
      position: "absolute",
      top: "0",
      left: "0",
      width: "0",
      height: "0",
      borderTop: "0.6rem solid transparent",
      borderBottom: "0.6rem solid transparent",
      borderRight: `0.6rem solid ${accent}`,
      transformOrigin: "left center 0",
      transform: "translateY(-0.6rem) scale(0)"
    }} />);

    const cornerBottom = (<div style={{
      ...transition,
      position: "absolute",
      bottom: "0",
      right: "0",
      width: "0",
      height: "0",
      borderLeft: "0.6rem solid transparent",
      borderRight: "0.6rem solid transparent",
      borderTop: `0.6rem solid ${accent}`,
      transformOrigin: "center bottom 0",
      transform: "translateX(0.6rem) scale(0)"
    }} />);

    const edgeLeft = (<div style={{
      ...transition,
      position: "absolute",
      top: "0",
      bottom: "0",
      left: "0",
      width: "0.6rem",
      background: accent,
      transformOrigin: "0 100% 0",
      transform: "scaleX(0)"
    }} />);

    const edgeBottom = (<div style={{
      ...transition,
      position: "absolute",
      bottom: "0",
      left: "0",
      right: "0",
      height: "0.6rem",
      background: accent,
      transformOrigin: "0 100% 0",
      transform: "scaleY(0)"
    }} />);

    const imageLink = (<a
      data-a-target="preview-card-image-link"
      data-tcc-clip="true"
      tabindex="-1"
      href={clipURL}
      style={{ display: "block", width: "100%", height: "100%", color: "var(--color-text-base)" }}
    >
      <div style={{ position: "relative" }}>
        <div class="tw-aspect" style={{ position: "relative", width: "100%", overflow: "hidden" }}>
          <div style={{ paddingBottom: "56.25%" }} />
          <div style={{
            position: "absolute",
            top: "0",
            left: "0",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
            background: "black"
          }}>
            <img
              src={thumbnail}
              alt={clip.title}
              loading="lazy"
              decoding="async"
              style={{ objectFit: "contain", objectPosition: "50% 50%", maxWidth: "100%", maxHeight: "100%" }}
            />
          </div>
        </div>
        <div style={stat({ top: "0", left: "0" })}>
          <div style={statBox}>{print_duration(clip.durationSeconds || 0)}</div>
        </div>
        <div style={stat({ bottom: "0", left: "0" })}>
          <div style={statBox}>{this.i18n.t("addon.trubbel.directory.clips.views", "{views} {count,plural,one {view} other {views}}", { views, count: clip.viewCount || 0 })}</div>
        </div>
        <div style={stat({ bottom: "0", right: "0" })}>
          <div style={statBox}>{this.i18n.toRelativeTime(new Date(clip.createdAt))}</div>
        </div>
      </div>
    </a>);

    const transformWrapper = (<div style={transition}>{imageLink}</div>);

    // Hovering the thumbnail slides it up/right and reveals the accent, like Twitch's tw-hover-accent-effect.
    const setAccent = hovered => {
      const delay = hovered ? "75ms" : "0ms";
      cornerTop.style.transform = hovered ? "translateY(-0.6rem) scale(1)" : "translateY(-0.6rem) scale(0)";
      cornerBottom.style.transform = hovered ? "translateX(0.6rem) scale(1)" : "translateX(0.6rem) scale(0)";
      edgeLeft.style.transform = hovered ? "scaleX(1)" : "scaleX(0)";
      edgeBottom.style.transform = hovered ? "scaleY(1)" : "scaleY(0)";
      transformWrapper.style.transform = hovered ? "translate3d(0.6rem, -0.6rem, 0)" : "";
      for (const piece of [cornerTop, cornerBottom, edgeLeft, edgeBottom, transformWrapper])
        piece.style.transitionDelay = delay;
    };

    const wrapper = (<div
      style={{ position: "relative" }}
      onMouseEnter={() => setAccent(true)}
      onMouseLeave={() => setAccent(false)}
    >
      {cornerTop}
      {cornerBottom}
      {edgeLeft}
      {edgeBottom}
      {transformWrapper}
    </div>);

    const links = [imageLink];
    const link = (href, children, extra = {}) => {
      const a = createElement("a", {
        href,
        style: { textDecoration: "none", color: "inherit" },
        onMouseEnter: e => e.currentTarget.style.color = "var(--color-text-link-hover)",
        onMouseLeave: e => e.currentTarget.style.color = "inherit",
        ...extra
      }, children);
      links.push(a);
      return a;
    };

    const card = (<div class="tcc-card" style={{ display: "flex", flexDirection: "column", marginBottom: "2rem" }}>
      {wrapper}
      <div style={{ display: "flex", flexWrap: "nowrap", marginTop: "8px" }}>
        <div style={{ order: "2", flex: "1 1 auto", width: "100%", minWidth: "0" }}>
          <div style={{ color: "var(--color-text-alt)" }}>
            {link(clipURL,
              <h4 dir="auto" title={clip.title} style={{
                fontFamily: "var(--font-body)",
                fontSize: "var(--font-size-4)",
                fontWeight: "var(--font-weight-semibold)",
                lineHeight: "var(--line-height-body)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis"
              }}>{clip.title}</h4>,
              { "data-tcc-clip": "true" }
            )}
          </div>
          <div style={{ marginTop: "2px", marginBottom: "4px" }}>
            <p style={metaLine}>
              {link(`/${login}`,
                <div style={{ display: "flex" }}>
                  {name}
                  {clip.broadcaster?.roles?.isPartner && (<div style={{
                    display: "flex",
                    alignItems: "center",
                    marginLeft: "0.2rem",
                    fill: "var(--color-fill-brand)"
                  }}>
                    <svg width="12" height="12" viewBox="0 0 12 12" aria-label="Verified Partner">
                      <path fill-rule="evenodd" d="M10 2 6 1 2 2 1 6l1 4 4 1 4-1 1-4-1-4ZM5.5 8.5 9 5 7.5 3.5l-2 2-1-1L3 6l2.5 2.5Z" clip-rule="evenodd" />
                    </svg>
                  </div>)}
                </div>
              )}
            </p>
            {curator && (<p style={metaLine}>
              {link(`/${clip.curator.login}`, curator)}
            </p>)}
          </div>
        </div>
        <div style={{ order: "1", flex: "0 0 4rem", marginRight: "var(--space-1, 1rem)" }}>
          {isChannelPage && clip.game
            // Channel clips page: the game's box art, like the old cards.
            ? link(`/directory/category/${clip.game.slug}`,
              <div class="tw-aspect" style={{ position: "relative", width: "100%", overflow: "hidden" }}>
                <div style={{ paddingBottom: "133.333%" }} />
                <img
                  class="tw-image"
                  src={clip.game.boxArtURL}
                  alt={clip.game.name}
                  style={{ position: "absolute", left: "0", top: "50%", width: "100%", minHeight: "100%", transform: "translateY(-50%)" }}
                />
              </div>,
              { "data-a-target": "preview-card-boxart-link" }
            )
            // Category clips page: the channel's avatar.
            : link(`/${login}`,
              <img
                class="tw-image-avatar"
                src={clip.broadcaster?.profileImageURL}
                alt={name}
                style={{ display: "block", width: "4rem", height: "4rem", borderRadius: "var(--border-radius-rounded)", objectFit: "cover" }}
              />,
              { tabindex: "-1" }
            )}
        </div>
      </div>
    </div>);

    for (const a of links)
      on(a, "click", this.handleClick);

    return card;
  }
}