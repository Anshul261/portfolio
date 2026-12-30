# Anshul Raj Portfolio

A small static portfolio site built with plain HTML, CSS, and JavaScript, deployed
on Cloudflare Pages at https://anshulraj.lucidlab.app/

## Design

Retro-minimal, in Vercel's palette (colours taken from the Vercel DESIGN.md in
awesome-design-md): ink `#171717`, canvas `#fafafa` / `#ffffff`, gray steps
`#4d4d4d` / `#888888` / `#a1a1a1` / `#ebebeb`, and Link Blue `#0070f3` as the single
accent. Dark mode is black with `#171717` panels. Geist sets everything people
read (800 weight for headings), Geist Mono the terminal details, and VT323 only the
Keeper, the boot screen and the logo. Scanlines show on the Keeper's screen only. Window
chrome and a blinking cursor carry the retro feel on the page. All colours are tokens at the top of
`styles.css`.

## Game-style intro

Once per browser session:

1. **Boot screen** — BIOS-style log that reports the live GitHub project count.
   Any key or click skips it.
2. **The Keeper** — a hooded pixel-art warrior before an eclipse (`images/keeper.png`, eight
   220px frames) offers the site's sections as a menu. Arrow keys / W·S / J·K to choose, Enter or
   1–6 to select, Esc to close. Choosing an option scrolls to that section.

The menu can be reopened any time from **Menu** in the nav. Visitors who prefer reduced
motion skip the boot and intro and land on the page directly.

**Sound** is on by default. Browsers block audio until the first click, tap or key press, so
it starts then. **Sound** in the nav, or the **M** key anywhere, turns it off, and the choice
is remembered in that browser.

## Projects are pulled from GitHub

`script.js` fetches public repos for `Anshul261` from the GitHub API on page load
(cached in `sessionStorage` for 30 minutes) and lists them under "More projects", latest
push first. The published paper and the three featured projects have their own blocks in
`index.html`; their repos are marked `featured` in `OVERRIDES` so the list skips them.
Only relevant repos are shown:

- every repo listed in `OVERRIDES` in `script.js` (with hand-written title, note, tags,
  category, and optional `featured` flag), and
- **any public repo tagged with the `portfolio` topic on GitHub.** To add a new project,
  open the repo on GitHub, click the gear next to About, and add the topic `portfolio`.
  No code change or redeploy needed.

Stars, language, last-updated, and (for tagged repos) the description always come live
from GitHub. Tagged repos are sorted into AI & Agents, ML & Research, or Tools by keywords.

The four "More projects" rows in `index.html` are the no-JS / GitHub-unreachable fallback.

## Files

- `index.html` page content, metadata, boot screen markup, static project fallback.
- `styles.css` design tokens, both themes, layout, boot screen, responsive rules.
- `script.js` GitHub pull, boot sequence, theme toggle, nav, filters, copy.
- `sound.js` menu sounds, synthesised with Web Audio, and playback of the music loop. On
  by default; the loop is downloaded at the first click, tap or key press.
- `audio/loop.mp3` original 38 second synth loop, made by `tools/music.py`.
- `tools/` Python that draws the Keeper and renders the loop (numpy, scipy, pillow).
- `_headers` security and caching headers, read automatically by Cloudflare Pages.

## Run locally

Open `index.html` in a browser, or serve the folder with any static server.

```bash
uv run python -m http.server 8000
```

Then visit `http://localhost:8000`.
