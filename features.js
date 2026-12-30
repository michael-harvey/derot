// Shared by the popup and the content script.
// Feature ids are also the storage keys and the names used in content.css.
// Switches are on by default unless marked `off`. Sliders go from 0 (off) to 100.
const SECTIONS = [
  {
    id: "home",
    title: "Home",
    features: [
      { id: "redirectHome", label: "Go to Subscriptions instead", hint: "When you're signed in" },
      { id: "hideHomeFeed", label: "Hide the whole feed", hint: "Leaves a blank page with search" },
      { id: "hideHomeShorts", label: "Hide Shorts" },
      { id: "hideHomeTopics", label: "Hide topic buttons", hint: "The row above the feed", off: true },
    ],
  },
  {
    id: "subscriptions",
    title: "Subscriptions",
    features: [
      { id: "hideSubscriptionsShorts", label: "Hide Shorts" },
      { id: "hideSubscriptionsMostRelevant", label: "Hide “Most relevant”", hint: "Keeps the latest videos", off: true },
      { id: "hideSubscriptionsLive", label: "Hide live streams", off: true },
    ],
  },
  {
    id: "search",
    title: "Search",
    features: [
      { id: "hideSearchShorts", label: "Hide Shorts", hint: "Results and the filter button" },
      { id: "hideSearchSuggestedGroups", label: "Hide suggested groups", hint: "Such as “People also watched”", off: true },
      { id: "hideSearchLive", label: "Hide live streams", off: true },
    ],
  },
  {
    id: "watch",
    title: "Watching a video",
    features: [
      { id: "disableAutoplay", label: "Turn off autoplay", hint: "Playlists still advance" },
      { id: "hideRelatedVideos", label: "Hide related videos" },
      { id: "hideRelatedShorts", label: "Hide Shorts in related videos" },
      { id: "hideFullscreenSuggestions", label: "Hide fullscreen suggestions", hint: "The grid under the video" },
      { id: "hideEndCards", label: "Hide end cards", hint: "Boxes over the last few seconds" },
      { id: "hideEndSuggestions", label: "Hide suggestions after the end" },
      { id: "hideInfoCards", label: "Hide info card pop-ups", hint: "In the video's top corner", off: true },
      { id: "hideComments", label: "Hide comments" },
      { id: "hideLiveChat", label: "Hide live chat", off: true },
      { id: "hideMerch", label: "Hide merch and tickets", off: true },
    ],
  },
  {
    id: "channel",
    title: "Channels",
    features: [
      { id: "hideChannelShorts", label: "Hide Shorts", hint: "The tab and any shelves" },
      { id: "hideChannelFeaturedVideo", label: "Hide the featured video", hint: "It plays by itself", off: true },
      { id: "hidePostComments", label: "Hide comments on posts" },
    ],
  },
  {
    id: "thumbnails",
    title: "Thumbnails",
    features: [
      { id: "thumbnailGrayscale", label: "Remove colour", hint: "Hover previews too", slider: true },
      { id: "replaceThumbnails", label: "Replace with a frame from the video", hint: "From about 25% in; live streams go grey", off: true },
    ],
  },
  {
    id: "menu",
    title: "Menu and top bar",
    features: [
      { id: "hideMenuShorts", label: "Hide Shorts" },
      { id: "hideMenuExplore", label: "Hide Explore links", hint: "Gaming, charts, playables and so on", off: true },
      { id: "hideMenuDots", label: "Hide new-video dots" },
      { id: "hideNotificationBell", label: "Hide the notification bell" },
      { id: "hideUnreadCount", label: "Hide the unread count", hint: "In the browser tab's title" },
    ],
  },
  {
    id: "other",
    title: "Everywhere else",
    features: [
      { id: "openShortsInPlayer", label: "Open Shorts in the normal player" },
      { id: "hideOtherShorts", label: "Hide Shorts on other pages", hint: "Such as History and hashtags" },
    ],
  },
];

const DEFAULTS = Object.fromEntries(
  SECTIONS.flatMap(({ features }) => features).map(({ id, off, slider }) => [id, slider ? 0 : !off]),
);
