// ===== Toast =====
const toastEl = document.getElementById("toast");
let toastTimer = null;

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

// ===== Spinner =====
const host = document.getElementById("brand");
let spinner = null;

const SVG = `
  <svg class="spinner" viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <circle class="spinner-outer" cx="22" cy="22" r="16" stroke="#444444" stroke-width="3"
            stroke-linecap="round" stroke-dasharray="82 19"/>
    <circle class="spinner-inner" cx="22" cy="22" r="7.5" stroke="#00e5ff" stroke-width="3.5"
            stroke-linecap="round" stroke-dasharray="34 13"/>
  </svg>`;

function setSpinner(visible) {
  if (visible && !spinner) {
    host.insertAdjacentHTML("beforeend", SVG);
    spinner = host.lastElementChild;
  } else if (!visible && spinner) {
    spinner.remove();
    spinner = null;
  }
}

// ===== Views =====
const views = {
  license: document.getElementById("view-license"),
  main: document.getElementById("view-main"),
  http: document.getElementById("view-http"),
};

let current = "license";

const hasView = (name) => Object.hasOwn(views, name);
const getView = () => current;

function showView(name) {
  if (!hasView(name)) return;
  current = name;
  for (const [key, el] of Object.entries(views)) {
    el.classList.toggle("active", key === name);
  }
  setSpinner(name !== "license");
}

// ===== Toggle =====
function bindToggle(el, onChange) {
  const get = () => el.getAttribute("aria-checked") === "true";
  const set = (on) => el.setAttribute("aria-checked", String(on));

  el.addEventListener("click", () => {
    set(!get());
    onChange?.(get());
  });

  return { get, set };
}

// ===== Actions =====
const $ = (id) => document.getElementById(id);
let previousView = "license";

const activate = bindToggle($("activateToggle"), (on) => showView(on ? "main" : "license"));
bindToggle($("warmingToggle"));

/* License */
function applyLicense() {
  if (!$("licenseInput").value.trim()) {
    showToast("Please enter a license key");
    return;
  }
  showToast("Demo mode: the key is not verified");
  activate.set(true);
  showView("main");
}
$("applyLicenseBtn").addEventListener("click", applyLicense);
$("licenseInput").addEventListener("keydown", (e) => e.key === "Enter" && applyLicense());

/* Dashboard */
$("betAmount").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/\D/g, "");
});
$("changeModeBtn").addEventListener("click", () => showToast("Demo: mode change is not available"));
$("placeBetBtn").addEventListener("click", () => showToast("Demo: no bet was placed"));

/* Proxy */
const closeProxy = () => showView(previousView);

$("httpProxyBtn").addEventListener("click", () => {
  if (getView() !== "http") previousView = getView();
  showView("http");
});
$("closeHttpBtn").addEventListener("click", closeProxy);
$("connectBtn").addEventListener("click", () => {
  if (!$("proxyIp").value.trim()) {
    showToast("Please enter an IP address");
    return;
  }
  showToast("Demo: proxy is not connected");
});

/* Separate window */
$("popoutBtn").addEventListener("click", async () => {
  try {
    await chrome.windows.create({
      url: chrome.runtime.getURL(`popup.html?view=${getView()}`),
      type: "popup",
      width: 400,
      height: 580,
      focused: true,
    });
    window.close();
  } catch {
    showToast("Cannot open separate window");
  }
});

/* Restore the view in the separate window */
const requested = new URLSearchParams(location.search).get("view");
if (requested && hasView(requested)) {
  activate.set(requested !== "license");
  showView(requested);
}

// ===== Page copy =====
// Page copy helpers (no button uses them yet)

// Runs inside the web page, so it must be self-contained.
function grab(type) {
  if (type === "selection") return (window.getSelection()?.toString() || "").trim();
  if (type === "text") return document.body?.innerText ?? "";
  if (type === "links") {
    return [...new Set([...document.links].map((a) => a.href)
      .filter((h) => h && !h.startsWith("javascript:")))].join("\n");
  }
  return [...document.querySelectorAll("table")]
    .map((t) => [...t.rows]
      .map((r) => [...r.cells].map((c) => c.innerText.replace(/\s+/g, " ").trim()).join("\t"))
      .join("\n"))
    .join("\n\n");
}

async function copyFromPage(type) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: grab,
      args: [type],
    });
    const text = results.map((r) => r.result).filter(Boolean).join("\n\n");
    if (!text) return showToast("Nothing found");
    await navigator.clipboard.writeText(text);
    showToast("Copied!");
  } catch {
    showToast("Cannot copy from this page");
  }
}