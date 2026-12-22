// ================= Toast Helper =================
const toastEl = document.getElementById("toast");
let toastTimer = null;

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1600);
}

// ================= View Switching =================
const views = {
  license: document.getElementById("view-license"),
  main: document.getElementById("view-main"),
  http: document.getElementById("view-http"),
};

let currentView = "license";
let previousView = "license";

function showView(name) {
  if (!views[name]) return;
  currentView = name;
  Object.values(views).forEach((v) => v.classList.remove("active"));
  views[name].classList.add("active");
}

// ================= Toggles =================
function bindToggle(el, initialOn = true, onChange = null) {
  let state = initialOn;

  const render = () => el.classList.toggle("off", !state);
  render();

  el.addEventListener("click", () => {
    state = !state;
    render();
    if (onChange) onChange(state);
  });

  return {
    getState: () => state,
    setState: (val) => {
      state = val;
      render();
    },
  };
}

const activateToggleCtrl = bindToggle(
  document.getElementById("activateToggle"),
  true,
  (on) => {
    if (on) {
      showView("main");
    } else {
      showView("license");
    }
  }
);

bindToggle(document.getElementById("warmingToggle"), true);

// ================= License View =================
document.getElementById("applyLicenseBtn").addEventListener("click", () => {
  const key = document.getElementById("licenseInput").value.trim();
  if (!key) {
    showToast("Please enter license key");
    return;
  }
  showToast("License applied");
  activateToggleCtrl.setState(true);
  showView("main");
});

// ================= Main View Actions =================
document.getElementById("changeModeBtn").addEventListener("click", () => {
  showToast("Mode changed");
});

document.getElementById("placeBetBtn").addEventListener("click", async () => {
  showToast("PLACE A BET clicked");
});

// ================= HTTP Proxy View =================
document.getElementById("openHttpBtn").addEventListener("click", () => {
  if (currentView !== "http") {
    previousView = currentView;
  }
  showView("http");
});

document.getElementById("closeHttpBtn").addEventListener("click", () => {
  showView(previousView || "main");
});

document.getElementById("connectBtn").addEventListener("click", () => {
  const ip = document.getElementById("proxyIp").value.trim();
  if (!ip) {
    showToast("IP দিন");
    return;
  }
  showToast("Connected");
  showView(previousView || "main");
});

// ================= Top Right Icons =================
document.getElementById("shareBtn").addEventListener("click", () => {
  showToast("Share clicked");
});

// Popout Icon -> আলাদা নতুন উইন্ডোতে এক্সটেনশন খুলবে
document.getElementById("popoutBtn").addEventListener("click", async () => {
  try {
    const url = chrome.runtime.getURL(`popup.html?view=${currentView}`);
    await chrome.windows.create({
      url,
      type: "popup",
      width: 410,
      height: 520,
      focused: true
    });
    window.close();
  } catch (e) {
    showToast("Cannot open separate window");
  }
});

// ================= URL থেকে ভিউ রিস্টোর (Separate Window) =================
(function initFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get("view");

  if (viewParam && views[viewParam]) {
    if (viewParam === "license") {
      activateToggleCtrl.setState(false);
    } else {
      activateToggleCtrl.setState(true);
    }
    showView(viewParam);
  }
})();

// ================= Page Copy Functions =================
function grab(type) {
  if (type === "selection") {
    return (window.getSelection()?.toString() || "").trim();
  }

  if (type === "text") {
    return document.body?.innerText ?? "";
  }

  if (type === "links") {
    return [
      ...new Set(
        [...document.links]
          .map((a) => a.href)
          .filter((h) => h && !h.startsWith("javascript:") && !h.startsWith("#"))
      ),
    ].join("\n");
  }

  return [...document.querySelectorAll("table")]
    .map((t) =>
      [...t.rows]
        .map((r) =>
          [...r.cells]
            .map((c) => c.innerText.replace(/\s+/g, " ").trim())
            .join("\t")
        )
        .join("\n")
    )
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

    const text = results
      .map((r) => r.result)
      .filter(Boolean)
      .join("\n\n");

    if (!text) {
      showToast("Nothing found");
      return;
    }

    await navigator.clipboard.writeText(text);
    showToast("Copied!");
  } catch (e) {
    showToast("Cannot copy from this page");
  }
}