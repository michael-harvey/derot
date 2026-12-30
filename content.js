let settings = null; // null until loaded from storage

const SUBSCRIPTIONS = "/feed/subscriptions";

// YouTube's own scripts read this cookie, and it exists only when signed in.
const isSignedIn = () => /(?:^|;\s*)(?:SAPISID|__Secure-3PAPISID)=/.test(document.cookie);

// Where a YouTube URL should lead instead, or null to leave it alone.
function redirectFor(url) {
  if (!settings || url.origin !== location.origin) return null;
  if (settings.redirectHome && url.pathname === "/" && isSignedIn()) return SUBSCRIPTIONS;
  if (settings.openShortsInPlayer) {
    const id = url.pathname.match(/^\/shorts\/([\w-]+)/)?.[1];
    if (id) return `/watch?v=${id}`;
  }
  return null;
}

function redirectPage() {
  const target = redirectFor(new URL(location.href));
  if (target) location.replace(target);
}

// Catch plain clicks before YouTube starts loading the page we'd leave anyway.
function onClick(event) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.composedPath().find((el) => el instanceof HTMLAnchorElement && el.href);
  const target = link && redirectFor(new URL(link.href));
  if (!target) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  location.assign(target);
}

// Runs as video plays, so it works however late the player appears.
let lastAutoplayClick = 0;
function turnOffAutoplay() {
  if (!settings?.disableAutoplay || Date.now() - lastAutoplayClick < 2000) return;
  const button = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
  if (!button) return;
  lastAutoplayClick = Date.now();
  button.click();
}

// YouTube puts the unread count in the tab title: "(3) Video name - YouTube".
function cleanTitle() {
  if (!settings?.hideUnreadCount || !isSignedIn()) return;
  const count = document.title.match(/^\(\d+\+?\) /)?.[0];
  if (!count) return;
  // Leave videos really called something like "(500) Days of Summer".
  const heading = document.querySelector("ytd-watch-metadata h1")?.textContent.trim();
  if (heading?.startsWith(count) && !document.title.startsWith(count + count)) return;
  document.title = document.title.slice(count.length);
}

// The search filter's "Shorts" button has nothing but its text to identify it.
// YouTube reuses these elements, so re-mark all of them each time.
function markShortsChips() {
  for (const chip of document.querySelectorAll("yt-chip-cloud-chip-renderer")) {
    chip.toggleAttribute("data-derot-shorts", chip.textContent.trim() === "Shorts");
  }
}

// YouTube saves frames from each video beside its thumbnail; number 1 is from
// about 25% in. Names like hqdefault_12345.jpg are chapter frames, not
// thumbnails, so they don't match. "oar" and "sar" are upright Shorts images.
const THUMBNAIL =
  /^(https:\/\/\w+\.ytimg\.com\/)vi(?:_webp)?(\/[\w-]+\/)(?:default|(?:mq|hq|sd|maxres)(?:default|[1-3])|hq720|((?:oar|sar)(?:default|\d)))(?:_custom_\d+|_live)?\.(?:jpg|webp)/;

function frameFor(src) {
  const match = src.match(THUMBNAIL);
  return match && `${match[1]}vi${match[2]}${match[3] ? "oar1" : "hq1"}.jpg`;
}

function replaceThumbnail(img) {
  const frame = frameFor(img.src);
  if (!frame || frame === img.src) return;
  img.dataset.derotOriginal = img.src;
  img.src = frame;
}

function restoreThumbnail(img) {
  const original = img.dataset.derotOriginal;
  // YouTube may have reused the element for something else since.
  if (img.src === frameFor(original)) img.src = original;
  delete img.dataset.derotOriginal;
}

// Runs before the page is drawn, so the real thumbnails don't flash up.
const thumbnailObserver = new MutationObserver((mutations) => {
  for (const { type, target, addedNodes } of mutations) {
    if (type === "attributes") {
      if (target instanceof HTMLImageElement) replaceThumbnail(target);
      continue;
    }
    for (const node of addedNodes) {
      if (node instanceof HTMLImageElement) replaceThumbnail(node);
      else if (node instanceof Element) node.querySelectorAll("img").forEach(replaceThumbnail);
    }
  }
});

function updateThumbnails() {
  thumbnailObserver.disconnect();
  if (settings.replaceThumbnails) {
    document.querySelectorAll("img").forEach(replaceThumbnail);
    thumbnailObserver.observe(document, {
      subtree: true,
      childList: true,
      attributeFilter: ["src"],
    });
  } else {
    document.querySelectorAll("img[data-derot-original]").forEach(restoreThumbnail);
  }
}

// Tell content.css which features are switched off.
function markSwitchedOff(values) {
  document.documentElement.dataset.derotOff = Object.keys(DEFAULTS)
    .filter((id) => !values[id])
    .join(" ");
}

function apply() {
  markSwitchedOff(settings);
  document.documentElement.style.setProperty("--derot-grayscale", `${settings.thumbnailGrayscale}%`);
  updateThumbnails();
  redirectPage();
  cleanTitle();
}

markSwitchedOff(DEFAULTS); // until the saved settings load
chrome.storage.sync.get(DEFAULTS).then((stored) => {
  settings = stored;
  apply();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync" || !settings) return;
  for (const [id, { newValue }] of Object.entries(changes)) {
    if (id in DEFAULTS) settings[id] = newValue ?? DEFAULTS[id];
  }
  apply();
});

// The popup asks which section matches this page, so it can open there.
function currentSection() {
  const path = location.pathname;
  if (path === "/") return "home";
  if (path === SUBSCRIPTIONS) return "subscriptions";
  if (path === "/results") return "search";
  if (/^\/(watch|live\/)/.test(path)) return "watch";
  if (/^\/(@|channel\/|c\/|user\/|post\/)/.test(path)) return "channel";
  return "other";
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message === "section") respond(currentSection());
});

window.addEventListener("click", onClick, true);
document.addEventListener("timeupdate", turnOffAutoplay, true);
// YouTube fires this after each in-page navigation, including back and forward.
document.addEventListener("yt-navigate-finish", () => {
  redirectPage();
  markShortsChips();
});
document.addEventListener("yt-page-data-updated", markShortsChips);

document.addEventListener("DOMContentLoaded", () => {
  cleanTitle();
  new MutationObserver(cleanTitle).observe(document.head, {
    childList: true,
    subtree: true,
    characterData: true,
  });
});
