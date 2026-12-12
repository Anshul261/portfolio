const root = document.documentElement;
const GITHUB_USER = "Anshul261";
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes
const LIST_LIMIT = 8;

/*
  Which repos appear: anything listed in OVERRIDES below, plus any public repo
  tagged with the "portfolio" topic on GitHub (repo page > About > Topics).
  Tagging a new repo is all it takes to add it; no code change needed.
  Stars, language, description and last-updated always come live from GitHub.
*/
const PORTFOLIO_TOPIC = "portfolio";
const CACHE_VERSION = "repos:v3";

/* Hand-written copy for key projects. Everything else is derived from GitHub. */
const OVERRIDES = {
  "workspace-council": { title: "Workspace Council", type: "Governed agent team", note: "Research, critique, approval, and publishing in one coordinated system.", tags: "Agno / MCP / AG-UI / CopilotKit", category: "agents", featured: true, rank: 2 },
  "agentic-ai-agno": { title: "Agentic AI AGNO", type: "Agent architecture", note: "Tools become decisions, not fixed pipeline steps.", tags: "MCP / Agents / Tool use", category: "agents", featured: true, rank: 4 },
  agentic_rag: { title: "Agentic RAG", type: "Retrieval system", note: "Retrieval becomes a choice inside the reasoning loop.", tags: "TypeScript / Retrieval / LLMs", category: "agents" },
  data_agent: { title: "Data Agent", type: "Analytics agent", note: "Natural language translated into structured analysis.", tags: "TypeScript / Analytics / Automation", category: "agents" },
  "masters-dissertation": { title: "Robust ML for Financial Fraud Detection", type: "Adversarial ML research", note: "Unified model baselines tested against black-box adversarial attacks.", tags: "Jupyter / CatBoost / Adversarial ML", category: "research", featured: true, rank: 3 },
  pdf_inspector_improved: { title: "PDF Inspector+", type: "Document AI", note: "Hybrid PDF extraction: Firecrawl pdf-inspector first, PaddleOCR-VL when the text layer fails.", tags: "Python / OCR / Document AI", category: "agents" },
  grammar_smol: { title: "Grammar Smol", type: "Small language model", note: "A small, fast model for grammar and sentence correction.", tags: "SLM / Fine-tuning / NLP", category: "research" },
  systemone_demos: { title: "SystemOne Demos", type: "Applied use cases", note: "Use cases built on Jev / SystemOne models.", tags: "Python / LLMs / Demos", category: "agents" },
  mail_agent: { title: "Mail Agent", type: "Email agent", note: "An agent that reads, triages, and analyses email.", tags: "Python / Agents / Email", category: "agents" },
  mlops_demo: { title: "MLOps Demo", type: "MLOps pipeline", note: "End-to-end MLOps for traditional ML, tracked with MLflow and DVC.", tags: "Python / MLflow / DVC", category: "research" },
  stock_tracker: { title: "Stock Tracker", type: "Market tool", note: "A superfast stock tracker built on the IBKR API.", tags: "HTML / IBKR / Realtime", category: "tools" },
  bachelors_dissertation: { title: "Early Detection of Cardiovascular Diseases", type: "Published research", note: "Published by Springer in 2025. ML methods for earlier detection of cardiovascular disease.", tags: "Research / Springer publication / 2025", category: "research", featured: true, rank: 1, badge: "Published" },
};

const CATEGORY_LABEL = { agents: "AI & agents", research: "ML & research", tools: "Tooling" };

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

const pad2 = (n) => String(n).padStart(2, "0");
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

function categorise(repo) {
  const text = `${repo.name} ${repo.description || ""} ${(repo.topics || []).join(" ")}`.toLowerCase();
  if (/dissertation|classif|predict|forecast|price|sales|housing|traffic|historical|fine.?tun|mlops|research|dashboard/.test(text)) return "research";
  if (/agent|rag|mcp|llm|\bai\b|ai_|council|assist|search|model|grammar|hermes|bonsai|systemone/.test(text)) return "agents";
  return "tools";
}

function timeAgo(iso) {
  if (!iso) return "—";
  const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
  if (days < 1) return "today";
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

function toProject(repo) {
  const o = OVERRIDES[repo.name.toLowerCase()] || {};
  const category = o.category || categorise(repo);
  const lang = repo.language === "Jupyter Notebook" ? "Jupyter" : repo.language || "—";
  return {
    file: repo.name,
    url: repo.html_url,
    title: o.title || humanise(repo.name),
    type: o.type || CATEGORY_LABEL[category],
    note: o.note || repo.description || "Work in progress. Read the source on GitHub.",
    tags: o.tags || [lang, ...(repo.topics || []).filter((t) => t !== PORTFOLIO_TOPIC).slice(0, 2)].filter((t) => t && t !== "—").join(" / ") || "Repository",
    category,
    featured: Boolean(o.featured),
    rank: o.rank || 0,
    badge: o.badge || (o.featured ? "Featured" : ""),
    lang,
    stars: repo.stargazers_count || 0,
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
    // Pinned projects (rank) first, in order; everything else by latest activity.
    .sort((a, b) => (a.rank || 99) - (b.rank || 99) || new Date(b.pushed) - new Date(a.pushed));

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

function finishBoot() {
  if (bootDone) return;
  bootDone = true;
  storage.set("sessionStorage", "booted", "1");
  window.removeEventListener("keydown", finishBoot);
  bootEl?.removeEventListener("click", finishBoot);
  bootEl?.removeEventListener("touchstart", finishBoot);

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
  bootEl.addEventListener("touchstart", finishBoot, { passive: true });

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
const introButtons = [...(intro?.querySelectorAll("[data-go]") || [])];
const pageRegions = document.querySelectorAll(".site-header, main, .footer, .skip-link");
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
    if (i >= text.length) clearInterval(typeTimer);
  }, speed);
}

function selectOption(index, focus = true) {
  introIndex = (index + introButtons.length) % introButtons.length;
  introButtons.forEach((button, i) => button.classList.toggle("is-selected", i === introIndex));
  if (focus) introButtons[introIndex]?.focus({ preventScroll: true });
}

function openIntro(returning = false) {
  if (!intro || introOpen) return;
  introOpen = true;
  introOpenedAt = performance.now();
  closeNav();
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

function closeIntro(target) {
  if (!intro || !introOpen) return;
  introOpen = false;
  clearInterval(typeTimer);
  intro.classList.add("is-off");
  setTimeout(() => {
    intro.hidden = true;
    intro.classList.remove("is-off", "is-ready");
    root.classList.remove("intro-open");
    pageRegions.forEach((el) => (el.inert = false));
    introButtons.forEach((b) => b.classList.remove("is-chosen"));
    if (!target) return;
    const section = document.querySelector(target);
    if (section && target !== "#home") section.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
    else window.scrollTo({ top: 0 });
  }, prefersReducedMotion ? 0 : 480);
}

introButtons.forEach((button, i) => {
  button.addEventListener("pointerenter", () => selectOption(i, false));
  button.addEventListener("focus", () => selectOption(i, false));
  button.addEventListener("click", () => {
    if (!introOpen) return;
    selectOption(i, false);
    button.classList.add("is-chosen");
    typeLine("As you wish...", 0);
    setTimeout(() => closeIntro(button.dataset.go), prefersReducedMotion ? 0 : 420);
  });
});

window.addEventListener("keydown", (event) => {
  if (!introOpen) return;
  // Ignore the keypress that skipped the boot screen.
  if (performance.now() - introOpenedAt < 300) return event.preventDefault();
  const key = event.key;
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
   Navigation
   ========================================================================== */

const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");
const sectionLinks = document.querySelectorAll(".nav-links a[href^='#']");

function closeNav() {
  navLinks?.classList.remove("is-open");
  document.body.classList.remove("nav-open");
  navToggle?.setAttribute("aria-expanded", "false");
}

navToggle?.addEventListener("click", () => {
  const isOpen = navLinks?.classList.toggle("is-open");
  document.body.classList.toggle("nav-open", isOpen);
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

sectionLinks.forEach((link) => link.addEventListener("click", closeNav));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navLinks?.classList.contains("is-open")) {
    closeNav();
    navToggle?.focus();
  }
});

document.addEventListener("click", (event) => {
  if (!navLinks?.classList.contains("is-open")) return;
  if (navLinks.contains(event.target) || navToggle?.contains(event.target)) return;
  closeNav();
});

/* ==========================================================================
   Projects: render, filter, preview
   ========================================================================== */

const list = document.querySelector("[data-project-list]");
const filterButtons = document.querySelectorAll("[data-filter]");
const filterStatus = document.querySelector("[data-filter-status]");
const showMore = document.querySelector("[data-show-more]");
const moreCount = document.querySelector("[data-more-count]");
const syncStatus = document.querySelector("[data-sync-status]");
const repoCount = document.querySelector("[data-repo-count]");
const preview = document.querySelector(".project-preview");
const previewSlots = {};
["number", "file", "type", "title", "note", "lang", "stars", "updated"].forEach((key) => {
  previewSlots[key] = preview?.querySelector(`[data-preview-${key}]`);
});

let activeFilter = "all";
let expanded = false;
let previewTimer;

const rows = () => [...(list?.querySelectorAll(".project-row") || [])];

function setProjectPreview(row) {
  rows().forEach((item) => item.classList.toggle("is-current", item === row));
  if (!preview || !row) return;

  preview.classList.remove("is-changing");
  void preview.offsetWidth; // restart the flicker animation
  preview.classList.add("is-changing");
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => preview.classList.remove("is-changing"), 400);

  Object.entries(previewSlots).forEach(([key, slot]) => {
    const value = row.dataset[`preview${key.charAt(0).toUpperCase()}${key.slice(1)}`];
    if (slot && value !== undefined) slot.textContent = value;
  });
}

function applyFilter() {
  const all = rows();
  const matching = all.filter((row) => activeFilter === "all" || row.dataset.category === activeFilter);
  const limited = !expanded && matching.length > LIST_LIMIT + 2;

  all.forEach((row) => row.classList.add("is-hidden"));
  matching.forEach((row, i) => row.classList.toggle("is-hidden", limited && i >= LIST_LIMIT));

  if (showMore) {
    showMore.hidden = !limited;
    if (moreCount) moreCount.textContent = `(${matching.length})`;
  }

  const current = all.find((row) => row.classList.contains("is-current") && !row.classList.contains("is-hidden"));
  if (!current && matching[0]) setProjectPreview(matching[0]);

  const shown = matching.filter((row) => !row.classList.contains("is-hidden")).length;
  if (filterStatus) filterStatus.textContent = `Showing ${shown} of ${matching.length} ${matching.length === 1 ? "project" : "projects"}.`;
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((item) => {
      const isActive = item === button;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-pressed", String(isActive));
    });
    applyFilter();
  });
});

showMore?.addEventListener("click", () => {
  expanded = true;
  applyFilter();
});

function bindRow(row) {
  row.addEventListener("pointerenter", () => setProjectPreview(row));
  row.addEventListener("focus", () => setProjectPreview(row));
}

function buildRow(project, index) {
  const a = document.createElement("a");
  a.className = "project-row stepin";
  a.href = project.url;
  a.target = "_blank";
  a.rel = "noreferrer";
  Object.assign(a.dataset, {
    category: project.category,
    previewNumber: pad2(index + 1),
    previewFile: project.file,
    previewType: project.type,
    previewTitle: project.title,
    previewNote: project.note,
    previewLang: project.lang,
    previewStars: String(project.stars),
    previewUpdated: timeAgo(project.pushed),
  });

  const num = document.createElement("span");
  num.className = "project-number";
  num.textContent = pad2(index + 1);

  const copy = document.createElement("span");
  copy.className = "project-copy";
  const strong = document.createElement("strong");
  strong.textContent = project.title;
  if (project.badge) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = project.badge;
    if (project.badge === "Published") badge.classList.add("badge-published");
    strong.append(badge);
  }
  const small = document.createElement("small");
  small.textContent = `${project.tags} · ${timeAgo(project.pushed)}`;
  copy.append(strong, small);

  const arrow = document.createElement("span");
  arrow.className = "project-arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↗";

  a.append(num, copy, arrow);
  return a;
}

function renderProjects(projects) {
  if (!list || !projects.length) return;

  const counts = { all: projects.length, agents: 0, research: 0, tools: 0 };
  projects.forEach((p) => (counts[p.category] += 1));
  filterButtons.forEach((btn) => {
    const key = btn.dataset.filter;
    const slot = btn.querySelector("[data-count]");
    if (slot) slot.textContent = pad2(counts[key] || 0);
    btn.hidden = key !== "all" && !counts[key];
  });

  list.replaceChildren(...projects.map(buildRow));
  rows().forEach(bindRow);
  observeSteps(rows());
  if (repoCount) repoCount.textContent = pad2(projects.length);
  if (syncStatus) {
    syncStatus.textContent = "Live from GitHub";
    syncStatus.classList.add("is-live");
  }

  setProjectPreview(rows()[0]);
  applyFilter();
}

rows().forEach(bindRow);

reposPromise.then(renderProjects).catch(() => {
  if (syncStatus) syncStatus.textContent = "GitHub unreachable, showing saved list";
});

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

function reportCopy(button, ok, text) {
  const verb = button.querySelector("[data-copy-verb]");
  if (verb) verb.textContent = ok ? "Copied" : "Select";
  button.classList.toggle("is-copied", ok);
  if (copyStatus) {
    copyStatus.textContent = ok ? `Copied ${text} to your clipboard.` : `Could not reach the clipboard. Select and copy ${text} manually.`;
  }
  clearTimeout(copyResetTimer);
  copyResetTimer = setTimeout(() => {
    if (verb) verb.textContent = "Copy";
    button.classList.remove("is-copied");
    if (copyStatus) copyStatus.textContent = copyStatusIdle;
  }, 2600);
}

copyButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    const text = button.dataset.copy;
    reportCopy(button, await copyText(text), text);
  });
});

/* ==========================================================================
   Footer year, staggered rows, active nav
   ========================================================================== */

const yearSlot = document.querySelector("[data-year]");
if (yearSlot) yearSlot.textContent = String(new Date().getFullYear());

const stepObserver =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const index = Number(entry.target.dataset.step || 0);
            entry.target.style.animationDelay = `${(index % LIST_LIMIT) * 45}ms`;
            entry.target.classList.add("is-visible");
            stepObserver.unobserve(entry.target);
          });
        },
        { threshold: 0.1 }
      )
    : null;

function observeSteps(items) {
  items.forEach((item, index) => {
    item.dataset.step = String(index);
    if (stepObserver) stepObserver.observe(item);
    else item.classList.add("is-visible");
  });
}

if ("IntersectionObserver" in window) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        sectionLinks.forEach((link) => {
          link.classList.toggle("active", link.getAttribute("href") === `#${entry.target.id}`);
        });
      });
    },
    { rootMargin: "-30% 0px -60% 0px" }
  );
  document.querySelectorAll("main section[id]").forEach((section) => sectionObserver.observe(section));
}

// Start last, once every handler above is defined.
runBoot();
