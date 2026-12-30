const root = document.documentElement;
// If sound.js did not load, carry on in silence.
const sound = window.sound || { supported: false, isOn: () => false, isPlaying: () => false, play() {}, speak() {}, setActive() {} };
const GITHUB_USER = "Anshul261";
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes
const LATEST_COUNT = 3;

/*
  Which repos appear: anything listed in OVERRIDES below, plus any public repo
  tagged with the "portfolio" topic on GitHub (repo page > About > Topics).
  Tagging a new repo is all it takes to add it; no code change needed.
  Stars, language, description and last-updated always come live from GitHub.
*/
const PORTFOLIO_TOPIC = "portfolio";
const CACHE_VERSION = "repos:v5";

/* Short copy for known repos. `fixed` repos are written into index.html, so the live rows skip them. */
const OVERRIDES = {
  "workspace-council": { fixed: true },
  "masters-dissertation": { fixed: true },
  "agentic-ai-agno": { fixed: true },
  bachelors_dissertation: { fixed: true },
  agentic_rag: { title: "Agentic RAG", note: "retrieval as a reasoning choice" },
  data_agent: { title: "Data Agent", note: "plain questions into analysis" },
  pdf_inspector_improved: { title: "PDF Inspector+", note: "PDF extraction with an OCR fallback" },
  grammar_smol: { title: "Grammar Smol", note: "a small, fast grammar model" },
  systemone_demos: { title: "SystemOne Demos", note: "use cases built on Jev models" },
  mail_agent: { title: "Mail Agent", note: "reads, triages and analyses email" },
  mlops_demo: { title: "MLOps Demo", note: "end-to-end MLOps with MLflow and DVC" },
  stock_tracker: { title: "Stock Tracker", note: "a superfast tracker on the IBKR API" },
};

const storage = {
  get(area, key) {
    try {
      return window[area].getItem(key);
    } catch {
      return null;
    }
  },
  set(area, key, value) {
    try {
      window[area].setItem(key, value);
    } catch {
      /* storage unavailable; nothing to persist */
    }
  },
};

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ==========================================================================
   GitHub: fetch public repos, normalise into project records
   ========================================================================== */

const ACRONYMS = { ai: "AI", llm: "LLM", rag: "RAG", ml: "ML", mlops: "MLOps", pdf: "PDF", mcp: "MCP", api: "API", ibkr: "IBKR" };

function humanise(name) {
  return name
    .replace(/[_-]+/g, " ")
    // Split camelCase ("SystemOne" -> "System One") but leave aLtErNaTiNg names alone.
    .replace(/([a-z]{2,})([A-Z][a-z]{2,})/g, "$1 $2")
    .split(" ")
    .filter(Boolean)
    .map((word) => ACRONYMS[word.toLowerCase()] || word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function toProject(repo) {
  const o = OVERRIDES[repo.name.toLowerCase()] || {};
  return {
    url: repo.html_url,
    title: o.title || humanise(repo.name),
    note: o.note || repo.description || "work in progress",
    fixed: Boolean(o.fixed),
    pushed: repo.pushed_at,
  };
}

async function fetchRepos() {
  const cached = storage.get("sessionStorage", CACHE_VERSION);
  if (cached) {
    try {
      const { at, repos } = JSON.parse(cached);
      if (Date.now() - at < CACHE_TTL && Array.isArray(repos)) return repos;
    } catch {
      /* corrupt cache, refetch */
    }
  }

  const res = await fetch(`https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=pushed&type=owner`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub responded ${res.status}`);
  const data = await res.json();

  const repos = data
    .filter((r) => !r.fork && !r.private)
    .filter((r) => OVERRIDES[r.name.toLowerCase()] || (r.topics || []).includes(PORTFOLIO_TOPIC))
    .map(toProject)
    .sort((a, b) => new Date(b.pushed) - new Date(a.pushed));

  storage.set("sessionStorage", CACHE_VERSION, JSON.stringify({ at: Date.now(), repos }));
  return repos;
}

// Start immediately so the boot screen can report on it.
const reposPromise = fetchRepos();

/* ==========================================================================
   Boot screen
   ========================================================================== */

const bootEl = document.querySelector("[data-boot]");
const bootLog = document.querySelector("[data-boot-log]");
const bootBar = document.querySelector("[data-boot-bar]");
let bootDone = false;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function finishBoot(event) {
  if (bootDone) return;
  // Keep Enter or Space from also pressing the menu option that gets focus.
  if (event?.key === "Enter" || event?.key === " ") event.preventDefault();
  bootDone = true;
  storage.set("sessionStorage", "booted", "1");
  window.removeEventListener("keydown", finishBoot);
  bootEl?.removeEventListener("click", finishBoot);

  // The failsafe already uncovered the page, so do not cover it again.
  if (root.classList.contains("intro-missed")) return;

  if (!bootEl || !root.classList.contains("booting")) {
    root.classList.remove("booting");
    // No boot this time (already seen this session): go straight to the Keeper.
    if (!prefersReducedMotion) openIntro();
    return;
  }
  // Open the Keeper's menu underneath, so the boot screen's power-off reveals it.
  openIntro();
  bootEl.classList.add("is-off");
  root.classList.remove("booting");
  setTimeout(() => bootEl.remove(), 600);
}

function logLine(text, cls) {
  const line = document.createElement("span");
  if (cls) line.className = cls;
  line.textContent = text;
  bootLog.append(line, "\n");
  return line;
}

async function dotLine(label, result, resultCls = "ok") {
  const width = 30;
  const line = logLine(label + " ");
  const dots = Math.max(3, width - label.length);
  for (let i = 0; i < dots && !bootDone; i += 3) {
    line.textContent += "...";
    await wait(14);
  }
  const value = typeof result === "function" ? await result() : result;
  const tag = document.createElement("span");
  tag.className = resultCls;
  tag.textContent = " " + value;
  line.append(tag);
}

async function runBoot() {
  if (!root.classList.contains("booting") || !bootLog) return finishBoot();
  if (prefersReducedMotion) return finishBoot();

  window.addEventListener("keydown", finishBoot);
  bootEl.addEventListener("click", finishBoot);

  const steps = [
    () => logLine("Booting anshul-raj.portfolio", "dim"),
    () => dotLine("Memory test", "640K OK"),
    () => dotLine("Loading model weights", "OK"),
    () => dotLine("Mounting /agents", "OK"),
    () =>
      dotLine(`Dialing github/${GITHUB_USER}`, async () => {
        try {
          const repos = await Promise.race([reposPromise, wait(2500).then(() => null)]);
          return repos ? `${repos.length} PROJECTS` : "SLOW LINE, CONTINUING";
        } catch {
          return "OFFLINE, USING CACHE";
        }
      }),
    () => logLine("> Ready.", "ok"),
  ];

  for (let i = 0; i < steps.length && !bootDone; i += 1) {
    await steps[i]();
    if (bootBar) bootBar.style.width = `${Math.round(((i + 1) / steps.length) * 100)}%`;
    await wait(i === 0 ? 220 : 120);
  }
  if (!bootDone) await wait(380);
  finishBoot();
}

/* ==========================================================================
   Intro: the Keeper offers the site's sections as a game-style menu
   ========================================================================== */

const intro = document.querySelector("[data-intro]");
const introLine = intro?.querySelector("[data-intro-line]");
const introFigure = intro?.querySelector("[data-intro-figure]");
const introList = intro?.querySelector("[data-intro-options]");
const introButtons = [...(intro?.querySelectorAll("[data-go]") || [])];
const pageRegions = document.querySelectorAll("main, .skip-link");
const KEEPER_GREETING = "Welcome, traveller. These halls hold the works of Anshul Raj. Where shall I guide you?";
const KEEPER_RETURN = "Back again? Choose your path.";
let introOpen = false;
let introIndex = 0;
let introOpenedAt = 0;
let typeTimer;

introButtons.forEach((button, i) => button.closest("li")?.style.setProperty("--n", String(i)));

function typeLine(text, speed = 24) {
  clearInterval(typeTimer);
  if (!introLine) return;
  if (prefersReducedMotion || speed === 0) {
    introLine.textContent = text;
    return;
  }
  let i = 0;
  introLine.textContent = "";
  typeTimer = setInterval(() => {
    i += 1;
    introLine.textContent = text.slice(0, i);
    if (i % 3 === 1 && /\w/.test(text[i - 1])) sound.speak(text[i - 1]);
    if (i >= text.length) clearInterval(typeTimer);
  }, speed);
}

// Slide the highlight and arrow to the selected row.
function placeCursor() {
  const row = introButtons[introIndex]?.closest("li");
  if (!row || !introOpen) return;
  introList.style.setProperty("--y", `${row.offsetTop}px`);
  introList.style.setProperty("--h", `${row.offsetHeight}px`);
}
window.addEventListener("resize", placeCursor);
document.fonts?.ready.then(placeCursor);

// The Keeper flares when the selection moves, and more when a path is chosen.
function flare(strength) {
  if (prefersReducedMotion) return;
  introFigure?.animate([{ filter: `brightness(${strength})` }, { filter: "brightness(1)" }], { duration: 420, easing: "steps(6)" });
}

function selectOption(index, focus = true) {
  const next = (index + introButtons.length) % introButtons.length;
  if (introOpen && next !== introIndex) {
    sound.play("move");
    flare(1.35);
  }
  introIndex = next;
  introButtons.forEach((button, i) => button.classList.toggle("is-selected", i === introIndex));
  placeCursor();
  if (focus) introButtons[introIndex]?.focus({ preventScroll: true });
}

function openIntro(returning = false) {
  if (!intro || introOpen) return;
  introIndex = 0;
  introOpen = true;
  sound.setActive(true);
  sound.play("open");
  introOpenedAt = performance.now();
  intro.hidden = false;
  root.classList.remove("intro-pending");
  intro.classList.remove("is-off", "is-ready");
  root.classList.add("intro-open");
  pageRegions.forEach((el) => (el.inert = true));
  typeLine(returning ? KEEPER_RETURN : KEEPER_GREETING);
  // Options arrive just after the Keeper starts speaking.
  setTimeout(() => intro.classList.add("is-ready"), returning ? 150 : 700);
  selectOption(0);
}

// Bring the chosen section into view and dim the rest for a moment.
let guideTimer;
function guideTo(section) {
  const page = section?.parentElement;
  if (!page) return;
  section.scrollIntoView({ block: "center", behavior: prefersReducedMotion ? "auto" : "smooth" });
  if (section.id === "home") return;
  page.querySelector(".is-guided")?.classList.remove("is-guided");
  section.classList.add("is-guided");
  page.classList.add("is-guiding");
  clearTimeout(guideTimer);
  guideTimer = setTimeout(() => page.classList.remove("is-guiding"), 2600);
}

function closeIntro(target) {
  if (!intro || !introOpen) return;
  introOpen = false;
  clearInterval(typeTimer);
  sound.setActive(false); // the page itself is silent
  intro.classList.add("is-off");
  setTimeout(() => {
    intro.hidden = true;
    intro.classList.remove("is-off", "is-ready");
    root.classList.remove("intro-open");
    pageRegions.forEach((el) => (el.inert = false));
    introButtons.forEach((b) => b.classList.remove("is-chosen"));
    if (target) guideTo(document.querySelector(target));
  }, prefersReducedMotion ? 0 : 480);
}

introButtons.forEach((button, i) => {
  button.addEventListener("pointerenter", () => selectOption(i, false));
  button.addEventListener("focus", () => selectOption(i, false));
  button.addEventListener("click", () => {
    if (!introOpen) return;
    selectOption(i, false);
    button.classList.add("is-chosen");
    sound.play("select");
    flare(2.2);
    typeLine("As you wish...", 0);
    setTimeout(() => closeIntro(button.dataset.go), prefersReducedMotion ? 0 : 420);
  });
});

window.addEventListener("keydown", (event) => {
  if (!introOpen || event.ctrlKey || event.metaKey || event.altKey) return;
  // Ignore the keypress that skipped the boot screen.
  if (performance.now() - introOpenedAt < 300) return event.preventDefault();
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key; // Caps Lock safe
  if (key === "ArrowDown" || key === "s" || key === "j") {
    event.preventDefault();
    selectOption(introIndex + 1);
  } else if (key === "ArrowUp" || key === "w" || key === "k") {
    event.preventDefault();
    selectOption(introIndex - 1);
  } else if (key === "Enter" || key === " ") {
    event.preventDefault();
    introButtons[introIndex]?.click();
  } else if (key === "Escape") {
    event.preventDefault();
    sound.play("close");
    closeIntro(null); // close in place
  } else if (/^[1-9]$/.test(key) && introButtons[Number(key) - 1]) {
    event.preventDefault();
    introButtons[Number(key) - 1].click();
  } else if (key === "Tab") {
    // Keep focus inside the menu.
    event.preventDefault();
    selectOption(introIndex + (event.shiftKey ? -1 : 1));
  }
});

document.querySelector("[data-open-intro]")?.addEventListener("click", () => openIntro(true));

/* ==========================================================================
   Sound: on by default, the choice is remembered per browser (see sound.js)
   ========================================================================== */

const soundToggles = document.querySelectorAll("[data-sound-toggle]");

function paintSound() {
  document.querySelectorAll("[data-sound-label]").forEach((label) => (label.textContent = !sound.isOn() ? "Music off" : sound.isPlaying() ? "Music on" : "Start music"));
  root.classList.toggle("sound-on", sound.isPlaying()); // bars move only while it is audible
}

async function toggleSound() {
  const isOn = await sound.toggle();
  paintSound();
  if (isOn) sound.play("open");
}

window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() !== "m" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (sound.supported && introOpen) toggleSound();
});

sound.onChange = paintSound;

soundToggles.forEach((button) => {
  button.hidden = !sound.supported;
  button.addEventListener("click", () => {
    toggleSound();
    selectOption(introIndex); // keep the keyboard on the menu
  });
});
paintSound();

/* ==========================================================================
   Theme
   ========================================================================== */

const themeToggle = document.querySelector("[data-theme-toggle]");
const themeLabel = document.querySelector("[data-theme-label]");

function paintToggle(theme) {
  if (themeLabel) themeLabel.textContent = theme === "dark" ? "Light" : "Dark";
  themeToggle?.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
}

paintToggle(root.dataset.theme || "dark");

themeToggle?.addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  storage.set("localStorage", "theme", next);
  paintToggle(next);
});

/* ==========================================================================
   Projects: refresh the latest rows from GitHub
   ========================================================================== */

const list = document.querySelector("[data-project-list]");

function buildRow(project) {
  const row = document.createElement("li");
  row.dataset.latest = "";
  const link = document.createElement("a");
  link.href = project.url;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = project.title;
  const note = document.createElement("span");
  note.textContent = project.note;
  row.append(link, note);
  return row;
}

reposPromise
  .then((repos) => {
    const latest = repos.filter((p) => !p.fixed).slice(0, LATEST_COUNT);
    if (!latest.length) return;
    list.querySelectorAll("[data-latest]").forEach((row) => row.remove());
    list.append(...latest.map(buildRow));
  })
  .catch((error) => console.warn("GitHub unreachable, showing the saved projects.", error));

/* ==========================================================================
   Copy to clipboard
   ========================================================================== */

const copyButtons = document.querySelectorAll("[data-copy]");
const copyStatus = document.querySelector("[data-copy-status]");
const copyStatusIdle = copyStatus?.textContent.trim() || "";
let copyResetTimer;

function legacyCopy(text) {
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  field.remove();
  return ok;
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* fall through */
    }
  }
  return legacyCopy(text);
}

function reportCopy(ok, text) {
  if (copyStatus) {
    copyStatus.textContent = ok ? `Copied ${text} to your clipboard.` : `Could not reach the clipboard. Select and copy ${text} manually.`;
  }
  clearTimeout(copyResetTimer);
  copyResetTimer = setTimeout(() => {
    if (copyStatus) copyStatus.textContent = copyStatusIdle;
  }, 2600);
}

copyButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    const text = button.dataset.copy;
    const ok = await copyText(text);
    reportCopy(ok, text);
  });
});

// Start last, once every handler above is defined.
runBoot();
