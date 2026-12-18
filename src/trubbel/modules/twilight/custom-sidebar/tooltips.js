const { createElement } = FrankerFaceZ.utilities.dom;

const CLOCK_PATHS = [
  "M13 11.586V5h-2v7.414l3.293 3.293 1.414-1.414L13 11.586Z",
  "M1 12C1 5.925 5.925 1 12 1s11 4.925 11 11-4.925 11-11 11S1 18.075 1 12Zm11 9a9 9 0 1 1 0-18 9 9 0 0 1 0 18Z"
];

function createClockIcon() {
  return (
    <svg class="ts-icon" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path fill-rule="evenodd" clip-rule="evenodd" d={CLOCK_PATHS[0]} />
      <path fill-rule="evenodd" clip-rule="evenodd" d={CLOCK_PATHS[1]} />
    </svg>
  );
}

const COLLAB_VIEWERS_PATHS = [
  "M8 2a5 5 0 0 0-1 9.9v.1a1 1 0 0 1-1 1H5a3 3 0 0 0-3 3v6h2v-6a1 1 0 0 1 1-1h1a2.99 2.99 0 0 0 2-.764A2.99 2.99 0 0 0 10 15h1a1 1 0 0 1 1 1v6h2v-6a3 3 0 0 0-3-3h-1a1 1 0 0 1-1-1v-.1A5.002 5.002 0 0 0 8 2ZM5 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z",
  "M22 11a4.002 4.002 0 0 1-2.956 3.862A1.5 1.5 0 0 0 20.5 16a1.5 1.5 0 0 1 1.5 1.5V22h-5v-7.126A4.002 4.002 0 0 1 18 7a4 4 0 0 1 4 4Z"
];

const VIEWERS_PATHS = [
  "M6 8a6 6 0 1 1 7.025 5.913l.012.036A3 3 0 0 0 15.883 16H17a4 4 0 0 1 4 4v2h-2v-2a2 2 0 0 0-2-2h-1.117A5 5 0 0 1 12 16.15 5 5 0 0 1 8.117 18H7a2 2 0 0 0-2 2v2H3v-2a4 4 0 0 1 4-4h1.117a3 3 0 0 0 2.846-2.051l.012-.036A6.002 6.002 0 0 1 6 8Zm6 4a4 4 0 1 1 0-8 4 4 0 0 1 0 8Z"
];

const COSTREAM_PATHS = [
  "M7.375 16.254a7 7 0 1 1 9.25 0l.531 2.124a9 9 0 1 0-10.312 0l.53-2.124Z",
  "M8 22h2l1.752-7.008a4 4 0 0 0 .496 0L14 22h2l-1.899-7.596a4 4 0 1 0-4.202 0L8 22Z"
];

function createPathIcon(paths) {
  return (
    <svg class="ts-icon" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {paths.map(d => (
        <path fill-rule="evenodd" clip-rule="evenodd" d={d} />
      ))}
    </svg>
  );
}

function createViewerCount(viewers) {
  if (!viewers.own) return <span>{viewers.total} viewers</span>;

  return (
    <span class="ts-tip__viewers">
      {createPathIcon(viewers.type === "costream" ? COSTREAM_PATHS : COLLAB_VIEWERS_PATHS)}
      <span>{viewers.total}</span>
      <span class="ts-tip__viewers-own">
        ({createPathIcon(VIEWERS_PATHS)}
        {viewers.own})
      </span>
      <span>viewers</span>
    </span>
  );
}

function createIcon(icon) {
  return createElement(
    "svg",
    {
      class: "ts-icon",
      width: "24",
      height: "24",
      viewBox: icon.viewBox,
      "aria-hidden": "true"
    },
    icon.paths.map(path => {
      const attrs = {
        d: path.d,
        style: `fill: ${path.fill}`
      };

      if (path.evenodd) {
        attrs["fill-rule"] = "evenodd";
        attrs["clip-rule"] = "evenodd";
      }

      return createElement("path", attrs);
    })
  );
}

function createViewers(viewers, formatNumber) {
  if (viewers == null) return <span class="ts-tip__person-viewers">offline</span>;

  return (
    <span class="ts-tip__person-viewers">
      <span class="ts-live-dot" />
      <span>{formatNumber(viewers)}</span>
    </span>
  );
}

function personName(person) {
  return person.login && person.displayName.toLowerCase() !== person.login ? `${person.displayName} (${person.login})` : person.displayName;
}

function createPerson(person, formatNumber) {
  return (
    <div class="ts-tip__person">
      <img class="ts-tip__person-avatar" src={person.avatar} alt="" style={`outline-color: ${person.color}`} />
      <span class="ts-tip__person-name">{personName(person)}</span>
      {createViewers(person.viewers, formatNumber)}
    </div>
  );
}

function sortPeople(people, sort) {
  const name = person => (person.login || person.displayName || "").toLowerCase(),
    out = [...people];

  switch (sort) {
    case "viewers_asc":
    case "viewers_desc": {
      const dir = sort === "viewers_asc" ? 1 : -1;
      return out.sort((a, b) => {
        if (a.viewers == null || b.viewers == null) return a.viewers == null && b.viewers == null ? 0 : a.viewers == null ? 1 : -1;
        return (a.viewers - b.viewers) * dir;
      });
    }
    case "name_asc":
      return out.sort((a, b) => name(a).localeCompare(name(b)));
    case "name_desc":
      return out.sort((a, b) => name(b).localeCompare(name(a)));
  }

  return out;
}

function createCostream(costream, formatNumber, sort) {
  if (!costream) return null;

  if (costream.role !== "ORGANIZER") {
    if (!costream.organizer) return null;

    return (
      <div class="ts-tip__section">
        <p class="ts-tip__heading">Co-Streaming</p>
        {createPerson(costream.organizer, formatNumber)}
      </div>
    );
  }

  if (!costream.top.length) return null;

  const shown = costream.top.reduce((sum, person) => sum + (person.viewers || 0), 0),
    organizer = costream.organizer?.viewers || 0,
    remaining = costream.count - costream.top.length,
    remaining_viewers = costream.total - organizer - shown;

  return (
    <div class="ts-tip__section">
      <p class="ts-tip__heading">Co-streamers</p>
      <div class="ts-tip__people">
        {sortPeople(costream.top, sort).map(person => createPerson(person, formatNumber))}
        {remaining > 0 && (
          <div class="ts-tip__person ts-tip__person--more">
            <span class="ts-tip__person-name">
              + {formatNumber(remaining)} more {remaining === 1 ? "co-streamer" : "co-streamers"}
            </span>
            {remaining_viewers > 0 && createViewers(remaining_viewers, formatNumber)}
          </div>
        )}
      </div>
    </div>
  );
}

function createGuests(guests, formatNumber, sort) {
  if (!guests || !guests.length) return null;

  return (
    <div class="ts-tip__section">
      <p class="ts-tip__heading">Guests</p>
      <div class="ts-tip__people">{sortPeople(guests, sort).map(person => createPerson(person, formatNumber))}</div>
    </div>
  );
}

export function createCard(props) {
  const formatNumber = props.formatNumber || (n => String(n));

  return (
    <div class="ts-tip" style={props.width ? `width: ${props.width}px` : ""}>
      {createPreview(props)}
      <p class={`ts-tip__title ffz--line-clamp${props.hidden && props.hidden.title ? " ts-tip__title--hidden" : ""}`} style="--ffz-lines: 3" title={props.hidden && props.hidden.title ? "" : props.title}>
        {props.title}
      </p>
      {props.gameName && (
        <div class="ts-tip__section">
          <p class="tw-ellipsis">{props.gameName}</p>
        </div>
      )}
      {props.stats && (props.name || props.viewers || props.uptime) && (
        <div class="ts-tip__section">
          <p class="ts-tip__line">
            {props.name && <span class="ts-tip__name">{props.name}</span>}
            {props.name && (props.viewers || props.uptime) && <span>{"\u2022"}</span>}
            {props.viewers && createViewerCount(props.viewers)}
            {props.viewers && props.uptime && <span>{"\u2022"}</span>}
            {props.uptime && <span>{props.uptime}</span>}
          </p>
        </div>
      )}
      {(props.events || []).map(event => (
        <div class="ts-tip__section ts-tip__line">
          {event.image ? <img class="ts-icon ts-icon--image" src={event.image} alt="" /> : event.icon ? createIcon(event.icon) : null}
          <span class="tw-ellipsis">{event.tipLabel || event.label}</span>
        </div>
      ))}
      {createCostream(props.costream, formatNumber, props.costreamSort)}
      {createGuests(props.guests, formatNumber, props.guestSort)}
    </div>
  );
}

// Same image FFZ uses for "Replace Image"
const HIDDEN_THUMBNAIL = "https://static-cdn.jtvnw.net/ttv-static/404_preview-320x180.jpg";

function createPreview(props) {
  if (!props.image && !props.embed) return null;

  const hidden = props.hidden,
    media =
      hidden && hidden.replace ? (
        <img src={HIDDEN_THUMBNAIL} alt="" />
      ) : props.embed ? (
        <iframe src={props.embed} allow="autoplay; encrypted-media" frameBorder={0} />
      ) : (
        <img src={props.image} alt="" />
      );

  return (
    <div class={`ts-tip__preview${hidden && !hidden.replace ? " ts-tip__preview--blur" : ""}`}>
      {media}
      {(props.name || (props.streamType && props.streamType !== "live")) && (
        <div class="ts-tip__badges--left">
          {props.name && <div class="ts-tip__badge ts-tip__badge--name">{props.name}</div>}
          {props.streamType && props.streamType !== "live" && <div class="ts-tip__badge">{props.streamType.toUpperCase()}</div>}
        </div>
      )}
      {props.uptime && (
        <div class="ts-tip__badge ts-tip__badge--right">
          {createClockIcon()}
          <span>{props.uptime}</span>
        </div>
      )}
      {props.viewers && <div class="ts-tip__badge ts-tip__badge--bottom">{createViewerCount(props.viewers)}</div>}
    </div>
  );
}