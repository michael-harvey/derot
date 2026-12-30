// Settings can be exported two ways:
// - a JSON file: { app, formatVersion, exportedAt, settings: { hideComments: true, ... } }
// - plain text that survives chat apps, where "end" shows it wasn't cut short:
//     Derot settings v1; on: hideHomeFeed; off: hideLiveChat; levels: thumbnailGrayscale 60; end
const APP = "Derot for YouTube";
const FORMAT_VERSION = 1;

function settingsToJson(settings) {
  const file = {
    app: APP,
    formatVersion: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    settings: Object.fromEntries(Object.keys(DEFAULTS).map((id) => [id, settings[id]])),
  };
  return JSON.stringify(file, null, 2) + "\n";
}

function settingsToCode(settings) {
  const list = (on) =>
    Object.keys(DEFAULTS).filter((id) => settings[id] === on).join(", ");
  const levels = Object.keys(DEFAULTS)
    .filter((id) => typeof DEFAULTS[id] === "number")
    .map((id) => `${id} ${settings[id]}`)
    .join(", ");
  return `Derot settings v${FORMAT_VERSION}; on: ${list(true)}; off: ${list(false)}; levels: ${levels}; end`;
}

function readJson(data) {
  if (data?.app !== APP || typeof data.settings !== "object" || !data.settings) {
    throw new Error("That file isn't a Derot settings file.");
  }
  if (data.formatVersion !== FORMAT_VERSION) {
    throw new Error("Those settings need a different version of Derot.");
  }
  return data.settings;
}

function readCode(text) {
  const match = text.match(
    /Derot settings v1;\s*on:([\w\s,]*);\s*off:([\w\s,]*);\s*(?:levels:([\w\s,]*);\s*)?end\b/i,
  );
  if (!match) throw new Error("Those aren't complete Derot settings.");
  const [on, off] = match.slice(1, 3).map((ids) => ids.split(/[\s,]+/).filter(Boolean));
  const levels = [...(match[3] ?? "").matchAll(/(\w+)\s+(\d+)/g)];
  return Object.fromEntries([
    ...off.map((id) => [id, false]),
    ...on.map((id) => [id, true]),
    ...levels.map(([, id, level]) => [id, Number(level)]),
  ]);
}

// Switches are true or false; sliders are whole numbers from 0 to 100.
function isValid(id, value) {
  return typeof DEFAULTS[id] === "number"
    ? Number.isInteger(value) && value >= 0 && value <= 100
    : typeof value === "boolean";
}

// Reads either format and returns a full set of settings, or throws an Error
// whose message can be shown. Settings it doesn't mention get their defaults
// and unknown ones are ignored, so exports work between versions of Derot.
function readSettings(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    // Not JSON, so treat it as text.
  }
  const found = data === undefined ? readCode(text) : readJson(data);
  const known = Object.keys(DEFAULTS).filter((id) => Object.hasOwn(found, id));
  if (!known.length) throw new Error("Those settings have nothing this version of Derot knows.");
  if (known.some((id) => !isValid(id, found[id]))) {
    throw new Error("Those settings are damaged: some values aren't valid.");
  }
  return { ...DEFAULTS, ...Object.fromEntries(known.map((id) => [id, found[id]])) };
}
