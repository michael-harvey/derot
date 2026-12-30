const container = document.getElementById("sections");
const status = document.getElementById("status");

function createSwitch({ id, label, hint }, on, onSaved) {
  const row = document.createElement("label");
  const text = document.createElement("span");
  const input = document.createElement("input");

  text.textContent = label;
  if (hint) {
    const small = document.createElement("small");
    small.textContent = hint;
    small.id = `${id}-hint`;
    text.append(small);
    input.setAttribute("aria-describedby", small.id);
  }

  input.type = "checkbox";
  input.setAttribute("role", "switch");
  input.setAttribute("aria-label", label);
  input.id = id;
  input.checked = on;
  input.addEventListener("change", async () => {
    try {
      await chrome.storage.sync.set({ [id]: input.checked });
      status.textContent = "";
    } catch {
      input.checked = !input.checked;
      status.textContent = "Couldn't save that. Try again in a minute.";
    }
    onSaved();
  });

  row.append(text, input);
  return row;
}

// Sliders save shortly after they stop moving, so the page updates while
// dragging without exceeding Chrome's limit on synced writes.
function createSlider({ id, label, hint }, value, onSaved) {
  const row = document.createElement("div");
  const text = document.createElement("label");
  const small = document.createElement("small");
  const output = document.createElement("output");
  const input = document.createElement("input");
  row.className = "slider";

  text.textContent = label;
  text.htmlFor = id;
  small.textContent = hint;
  small.id = `${id}-hint`;
  output.htmlFor = id;

  input.type = "range";
  input.id = id;
  input.max = 100;
  input.step = 5;
  input.value = value;
  input.setAttribute("aria-describedby", small.id);

  const showValue = () => {
    output.textContent = `${input.value}%`;
    input.setAttribute("aria-valuetext", output.textContent);
  };
  const save = async () => {
    clearTimeout(timer);
    try {
      await chrome.storage.sync.set({ [id]: input.valueAsNumber });
      status.textContent = "";
    } catch {
      input.value = (await chrome.storage.sync.get(DEFAULTS))[id];
      status.textContent = "Couldn't save that. Try again in a minute.";
    }
    showValue();
    onSaved();
  };
  let timer;
  input.addEventListener("input", () => {
    showValue();
    clearTimeout(timer);
    timer = setTimeout(save, 150);
  });
  input.addEventListener("change", save);
  input.addEventListener("settingschange", showValue);

  showValue();
  row.append(text, output, small, input);
  return row;
}

function createSection({ id, title, features }, settings) {
  const section = document.createElement("details");
  const summary = document.createElement("summary");
  const count = document.createElement("span");
  section.id = `section-${id}`;
  count.className = "count";
  summary.append(title, count);

  const updateCount = () => {
    const on = [...section.querySelectorAll("input")].filter((input) =>
      input.type === "range" ? input.valueAsNumber > 0 : input.checked,
    ).length;
    count.textContent = `${on} of ${features.length} on`;
  };
  section.append(
    summary,
    ...features.map((feature) => {
      const create = feature.slider ? createSlider : createSwitch;
      return create(feature, settings[feature.id], updateCount);
    }),
  );
  section.addEventListener("settingschange", updateCount);
  updateCount();
  return section;
}

// The section for the YouTube page in the current tab, or Home elsewhere.
async function sectionForTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return (await chrome.tabs.sendMessage(tab.id, "section")) ?? "home";
  } catch {
    return "home"; // not a YouTube tab
  }
}

// Save a full set of settings and show it in the popup.
async function replaceSettings(settings) {
  await chrome.storage.sync.set(settings);
  for (const [id, value] of Object.entries(settings)) {
    const input = document.getElementById(id);
    if (input.type === "range") input.value = value;
    else input.checked = value;
    input.dispatchEvent(new Event("settingschange"));
  }
  for (const section of container.children) section.dispatchEvent(new Event("settingschange"));
}

const panels = ["export", "import"].map((name) => ({
  button: document.getElementById(name),
  panel: document.getElementById(`${name}-panel`),
}));
const undoButton = document.getElementById("undo");
const fileInput = document.getElementById("file");
const codeInput = document.getElementById("code");
let beforeImport = null;

// Open one panel, or close them all when given none.
function showPanel(name) {
  for (const { button, panel } of panels) {
    panel.hidden = button.id !== name;
    button.setAttribute("aria-expanded", !panel.hidden);
  }
}

for (const { button, panel } of panels) {
  button.addEventListener("click", () => {
    status.textContent = "";
    showPanel(panel.hidden ? button.id : null);
  });
}

document.getElementById("save-file").addEventListener("click", async () => {
  const json = settingsToJson(await chrome.storage.sync.get(DEFAULTS));
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `derot-settings-${new Date().toLocaleDateString("en-CA")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});

document.getElementById("copy-text").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(settingsToCode(await chrome.storage.sync.get(DEFAULTS)));
    status.textContent = "Copied. Anyone with Derot can paste it into Import.";
  } catch {
    status.textContent = "Couldn't copy your settings. Try again.";
  }
});

async function importFrom(text) {
  let imported;
  try {
    imported = readSettings(text);
  } catch (error) {
    status.textContent = `${error.message} Nothing was changed.`;
    return;
  }
  try {
    const previous = await chrome.storage.sync.get(DEFAULTS);
    await replaceSettings(imported);
    beforeImport = previous;
    undoButton.hidden = false;
    codeInput.value = "";
    showPanel(null);
    status.textContent = "Settings imported.";
  } catch {
    status.textContent = "Couldn't save those settings. Try again in a minute.";
  }
}

document.getElementById("choose-file").addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", async () => {
  const [file] = fileInput.files;
  if (!file) return;
  try {
    await importFrom(await file.text());
  } catch {
    status.textContent = "Couldn't read that file. Nothing was changed.";
  }
  fileInput.value = ""; // so the same file can be chosen again
});

document.getElementById("import-panel").addEventListener("submit", (event) => {
  event.preventDefault();
  importFrom(codeInput.value);
});

undoButton.addEventListener("click", async () => {
  try {
    await replaceSettings(beforeImport);
    undoButton.hidden = true;
    status.textContent = "Your previous settings are back.";
  } catch {
    status.textContent = "Couldn't undo that. Try again in a minute.";
  }
});

async function start() {
  const [settings, current] = await Promise.all([
    chrome.storage.sync.get(DEFAULTS),
    sectionForTab(),
  ]);
  container.append(...SECTIONS.map((section) => createSection(section, settings)));
  document.getElementById(`section-${current}`).open = true;
}

start();
