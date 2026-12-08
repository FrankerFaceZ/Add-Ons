import { formatTime } from "../../../utilities/format";

const { createElement, setChildren } = FrankerFaceZ.utilities.dom;

// Start skipping slightly before the muted segment begins
const LOOKAHEAD = 0.5;
// Muted segments closer together than this (in seconds) are treated as one block
const MERGE_GAP = 1;
// A position change larger than this (in seconds) between two updates is treated as a seek, not playback
const MAX_PLAYBACK_STEP = 5;
// Ignore repeat skips of the same segment within this window (multiple seekbar instances / stale updates)
const SKIP_DEDUPE_MS = 2000;

const NOTICE_POSITIONS = ["top-left", "top-right", "bottom-left", "bottom-right"];

const NOTICE_CSS = `
.trubbel-muted-notice {
  position: absolute;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 1rem;
  max-width: 32rem;
  padding: 1rem 1.4rem 1rem 1rem;
  border-radius: var(--border-radius-medium);
  background: var(--color-background-overlay-base);
  color: var(--color-text-overlay);
  pointer-events: none;
  opacity: 0;
  transition: opacity .15s ease-out;
}
.trubbel-muted-notice--visible {
  opacity: 1;
}
.trubbel-muted-notice--top-left { top: 1rem; left: 1rem; }
.trubbel-muted-notice--top-right { top: 1rem; right: 1rem; }
.trubbel-muted-notice--bottom-left { bottom: 10rem; left: 2rem; }
.trubbel-muted-notice--bottom-right { bottom: 10rem; right: 2rem; }
.trubbel-muted-notice__icon {
  display: flex;
  flex-shrink: 0;
  width: 2.4rem;
  height: 2.4rem;
}
.trubbel-muted-notice__title {
  font-weight: var(--font-weight-semibold);
}
.trubbel-muted-notice__detail {
  font-size: var(--font-size-6);
  color: var(--color-text-alt-2);
}
`;

export default class AutoSkipMutedSegments {
  constructor(parent) {
    this.parent = parent;
    this.settings = parent.settings;
    this.router = parent.router;
    this.style = parent.style;
    this.site = parent.site;
    this.log = parent.log;

    this.isActive = false;
    this.VODSeekbar = null;

    // Merged segments, keyed by Twitch's mutedSegmentConnection.nodes array
    this.segmentCache = new WeakMap();
    // Last known playback position per seekbar instance
    this.lastPositions = new WeakMap();
    this.lastSkip = null;

    this.notice = null;

    this.handleNavigation = this.handleNavigation.bind(this);
    this.handleSettingChange = this.handleSettingChange.bind(this);
    this.enable = this.enable.bind(this);
    this.disable = this.disable.bind(this);
    this.onSeekbarUpdate = this.onSeekbarUpdate.bind(this);
    this.updateNoticePosition = this.updateNoticePosition.bind(this);
    this.hideNotice = this.hideNotice.bind(this);
  }

  initialize() {
    const enabled = this.settings.get("addon.trubbel.channel.vods.segments.skip_muted");
    if (enabled) {
      this.handleNavigation();
    } else {
      this.disable();
    }
  }

  handleSettingChange(enabled) {
    if (enabled) {
      this.log.info("[Auto-Skip Muted Segments] Enabling auto-skip muted segments");
      this.handleNavigation();
    } else {
      this.log.info("[Auto-Skip Muted Segments] Disabling auto-skip muted segments");
      this.disable();
    }
  }

  handleNavigation() {
    const enabled = this.settings.get("addon.trubbel.channel.vods.segments.skip_muted");
    if (enabled) {
      this.enable();
    } else {
      this.disable();
    }
  }

  enable() {
    if (this.isActive) return;

    this.log.info("[Auto-Skip Muted Segments] Setting up auto-skip muted segments");
    this.isActive = true;

    this.style.set("trubbel-muted-notice", NOTICE_CSS);

    // Twitch's VOD seekbar data component (VideoPlayer_VODSeekbar query owner).
    // It holds the muted segments, the playback position and the player instance.
    if (!this.VODSeekbar) {
      this.VODSeekbar = this.site.children.fine.define(
        "trubbel-vod-seekbar",
        n => n.handleBufferUpdate && n.handleDurationChange && n.handleSeekComplete && n.props?.mediaPlayerInstance
      );
    }

    this.VODSeekbar.on("mount", this.onSeekbarUpdate, this);
    this.VODSeekbar.on("update", this.onSeekbarUpdate, this);

    this.VODSeekbar.ready(() => {
      if (!this.isActive) return;
      for (const inst of this.VODSeekbar.instances)
        this.onSeekbarUpdate(inst);
    });
  }

  disable() {
    if (!this.isActive) return;

    this.VODSeekbar.off("mount", this.onSeekbarUpdate, this);
    this.VODSeekbar.off("update", this.onSeekbarUpdate, this);

    this.removeNotice();
    this.style.delete("trubbel-muted-notice");

    this.lastPositions = new WeakMap();
    this.lastSkip = null;
    this.isActive = false;
  }

  getSegments(inst) {
    const nodes = inst.props.data?.video?.muteInfo?.mutedSegmentConnection?.nodes;
    if (!nodes?.length) return [];

    let segments = this.segmentCache.get(nodes);
    if (segments) return segments;

    const raw = nodes
      .map(({ offset, duration }) => ({ start: offset, end: offset + duration }))
      .sort((a, b) => a.start - b.start);

    segments = [{ ...raw[0] }];
    for (let i = 1; i < raw.length; i++) {
      const last = segments[segments.length - 1];
      if (raw[i].start - last.end <= MERGE_GAP) {
        last.end = Math.max(last.end, raw[i].end);
      } else {
        segments.push({ ...raw[i] });
      }
    }

    this.segmentCache.set(nodes, segments);
    this.log.info(`[Auto-Skip Muted Segments] Found ${raw.length} individual muted segments in video ${inst.props.vodID}, merged into ${segments.length} blocks:`, segments);

    return segments;
  }

  onSeekbarUpdate(inst) {
    if (!this.isActive || !inst?.props) return;

    const { contentType, isDVR, editingSegments, mediaPlayerInstance } = inst.props;
    if (contentType !== "vod" || isDVR || editingSegments || !mediaPlayerInstance) return;

    const position = inst.state?.thumbLocation;
    const previous = this.lastPositions.get(inst);
    this.lastPositions.set(inst, position);

    if (position == null || inst.isDragging) return;

    const segments = this.getSegments(inst);
    if (!segments.length) return;

    this.updateUpcomingNotice(inst, segments, position);

    const segment = segments.find(seg => position >= seg.start - LOOKAHEAD && position < seg.end);
    if (!segment) return;

    // Optionally leave segments alone when the user seeked into them themselves
    if (this.settings.get("addon.trubbel.channel.vods.segments.skip_muted.manual_seek") && !this.isPlaybackEntry(previous, position, segment)) return;

    this.skipSegment(inst, segment);
  }

  isPlaybackEntry(previous, position, segment) {
    if (previous == null) return false;
    const step = position - previous;
    return previous < segment.start - LOOKAHEAD && step >= 0 && step < MAX_PLAYBACK_STEP;
  }

  skipSegment(inst, segment) {
    const vodID = inst.props.vodID;
    const now = Date.now();

    if (this.lastSkip && this.lastSkip.vodID === vodID && this.lastSkip.start === segment.start && now - this.lastSkip.time < SKIP_DEDUPE_MS) return;
    this.lastSkip = { vodID, start: segment.start, time: now };

    const vodLength = inst.state.vodLength || segment.end;
    inst.props.mediaPlayerInstance.seekTo(Math.min(segment.end + 0.1, vodLength));

    const startTime = formatTime(segment.start);
    const endTime = formatTime(segment.end);
    const segmentDuration = formatTime(segment.end - segment.start);

    this.log.info(`[Auto-Skip Muted Segments] Skipped muted segment: ${startTime} → ${endTime} (${segmentDuration} duration)`);

    if (this.settings.get("addon.trubbel.channel.vods.segments.skip_muted.notification")) {
      const noticeDuration = this.settings.get("addon.trubbel.channel.vods.segments.skip_muted.notification.duration") * 1000;
      this.showNotice(inst, "skipped", "Skipped muted segment", `${startTime} → ${endTime} (${segmentDuration})`, noticeDuration);
    } else if (this.notice?.mode === "upcoming") {
      this.hideNotice();
    }
  }

  updateUpcomingNotice(inst, segments, position) {
    if (!this.settings.get("addon.trubbel.channel.vods.segments.skip_muted.upcoming")) return;

    // How many seconds before a muted segment the notice appears
    const noticeTime = this.settings.get("addon.trubbel.channel.vods.segments.skip_muted.upcoming.duration");

    // Only while playing, and only before the segment has started
    const upcoming = inst.props.isPlaying && segments.find(seg => position >= seg.start - noticeTime && position < seg.start - LOOKAHEAD);

    if (upcoming) {
      const secondsLeft = Math.max(1, Math.ceil(upcoming.start - LOOKAHEAD - position));
      const segmentDuration = formatTime(upcoming.end - upcoming.start);
      this.showNotice(inst, "upcoming", "Upcoming muted segment", `Skipping ${segmentDuration} in ${secondsLeft}s`);
    } else if (this.notice?.mode === "upcoming") {
      this.hideNotice();
    }
  }

  getNoticeContainer(inst) {
    const node = this.site.children.fine.getHostNode(inst);
    return node instanceof Element ? node.closest(".video-player__container") : null;
  }

  getNoticeClass(visible) {
    let position = this.settings.get("addon.trubbel.channel.vods.segments.skip_muted.notice_position");
    if (!NOTICE_POSITIONS.includes(position)) position = "bottom-right";
    return `trubbel-muted-notice trubbel-muted-notice--${position}${visible ? " trubbel-muted-notice--visible" : ""}`;
  }

  createNotice() {
    const titleEl = <p className="trubbel-muted-notice__title" />;
    const detailEl = <p className="trubbel-muted-notice__detail" />;

    const el = (
      <div className={this.getNoticeClass(false)} role="status" aria-live="polite">
        <div className="trubbel-muted-notice__icon">
          <svg width="24" height="24" viewBox="0 0 24 24" focusable="false" aria-hidden="true" role="presentation" style={{ width: "100%", height: "100%" }}>
            <path fill-rule="evenodd" clip-rule="evenodd" d="M12.146 2.857 7 8.004H4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h3l5.146 5.146a.5.5 0 0 0 .854-.353V3.21a.5.5 0 0 0-.854-.354ZM20.5 15.5l-2-2-2 2L15 14l2-2-2-2 1.5-1.5 2 2 2-2L22 10l-2 2 2 2-1.5 1.5Z" fill="currentColor" />
          </svg>
        </div>
        <div>
          {titleEl}
          {detailEl}
        </div>
      </div>
    );

    this.notice = { el, titleEl, detailEl, mode: null, title: null, detail: null, hideTimer: null };
  }

  showNotice(inst, mode, title, detail, timeout) {
    const container = this.getNoticeContainer(inst);
    if (!container) return;

    if (!this.notice) this.createNotice();
    const notice = this.notice;

    if (notice.el.parentElement !== container)
      container.appendChild(notice.el);

    if (notice.title !== title) {
      setChildren(notice.titleEl, [title]);
      notice.title = title;
    }
    if (notice.detail !== detail) {
      setChildren(notice.detailEl, [detail]);
      notice.detail = detail;
    }

    notice.el.className = this.getNoticeClass(true);
    notice.mode = mode;

    clearTimeout(notice.hideTimer);
    notice.hideTimer = timeout ? setTimeout(this.hideNotice, timeout) : null;
  }

  hideNotice() {
    if (!this.notice) return;

    clearTimeout(this.notice.hideTimer);
    this.notice.hideTimer = null;
    this.notice.mode = null;
    this.notice.el.className = this.getNoticeClass(false);
  }

  removeNotice() {
    if (!this.notice) return;

    clearTimeout(this.notice.hideTimer);
    this.notice.el.remove();
    this.notice = null;
  }

  updateNoticePosition() {
    if (!this.notice) return;
    this.notice.el.className = this.getNoticeClass(!!this.notice.mode);
  }
}