# Current direction: December 2, 2026

The homepage reads like a printed book's table of contents, modelled on a reference the user supplied. It sits on warm light-grey paper (#e6e2da) in near-black ink (#1d1b18). At the top is "MARCO OPERTTI" in letterspaced caps with an italic "Contents" under it, and no subtitle. Each entry is an uppercase label on the left, then a dotted leader built from real periods, then a Roman numeral on the right (I–V). The first entry (About, with the Uruguay flag) hangs slightly further left and right than the rest, as in the reference. Everything, on every page, is set in one family, EB Garamond (Google Fonts); there is no second display or sans face. Colour stays minimal: ink, a softer grey (#5e5a53) for secondary text, and nothing louder. Chapter pages share the same book language: a running head ("← Contents" / "Marco Opertti"), a centered letterspaced "CHAPTER TWO" over the title, a short rule, the body, a ruled "← I. About · Contents · III. Software →" footer, and an italic lowercase folio (i, ii, …). Sections: about/, experience/, software/, free-time/. Design links to the existing design/ portfolio, which keeps its own light styling and still loads ../style.css; its base rules are untouched. América Invertida sits small and faint in the bottom-right corner (multiply blend, no caption). The hobby dialog on Free time now takes the thumbnail's resolved URL, so it works from the subfolder. Rejected directions: the navy IM Fell "pirate" look; the near-black Instrument Serif/Sans look with per-chapter colours; centered TOC rows with dots on both sides. The 10 explorations that led here are in .claude/explorations/ (git-ignored), with a contact sheet at index.html / contact-sheet.png. The old light-leak CSS/JS is kept but inactive. Read README.md and the current code first.

Update (same day): the warm grey paper was replaced by a Rauno Freiberg-style layout, with a white sheet framed by light grey (#e4e4e1; body.book::before is the sheet and ::after is the rounded mask). A single orange circle (`.sun`, #ff5a1f, mix-blend-mode multiply) sits over the contents on the cover and behind the chapter title on chapter pages. The Uruguay flag was removed everywhere at the user's request. The user then picked Newsreader (Google Fonts, opsz axis) from the gitignored specimen page `explorations/fonts.html`. It replaces EB Garamond everywhere, with the body at 17px.

Update 2 (same day). Chapter pages no longer show a "Chapter One"-style label. Hobby photos zoom only slightly on hover (1.08). Smooth reads "500+ downloads". Fonts:
- Name: Gambarino, from Fontshare (api.fontshare.com, ITF Free Font License), with Instrument Serif as the fallback. Syne was tried and rejected.
- Chapter titles: Geist.
- Body and contents labels: Newsreader.
- Bottom links (cover links, chapter nav, design index): Geist Mono.

Layout and color:
- The orange circle appears only on the cover. Chapter pages are plain white sheet, black and grey text.
- About is the exception: light blue accents (body.page-about: kicker, rule, ring bullets, a pale-blue photo backing), with the text left and the photo right.
- About sits in line with the other contents entries, no longer hanging left.

Pages:
- Free time lists Activities first, then Hobbies. Hobby photos scale up on hover, on hover-capable devices only.
- América Invertida appears only on the Free time page.
- design/index.html now uses the book chapter format (Chapter Four, runhead, chapter nav). design.css was adjusted to match.

Update 3 (same day). Chapter pages:
- Every chapter page uses the cover's font scheme: Gambarino titles (with a soft fade-and-rise animation on load, plus the rule under the title drawing in), Newsreader body, and Geist Mono for the "← Contents" link.
- There's no "Marco Opertti" running head and no bottom prev/next nav or folio; "← Contents" at the top is the way back.
- Each chapter's only colour is a faint tint in the frame around the white sheet, set as --frame on the body class: page-about pale blue, page-experience sage, page-software lavender, page-design pink, page-free-time butter. Text and bullets stay black and grey.

About:
- Short black dash bullets.
- The photo has a white backing with a 1px black outline.
- Education text is left-aligned.

Update 4 (same day). Free time:
- Activities use "Label: detail" with colons.
- "Captain of the Dolphinos" opens the team photo (`assets/hobbies/dolphinos.jpg`) in the hobby dialog.
- The gallery is hidden behind a bold "Hobbies" item. Next to it is a tapping pixel-art hand (inline SVG, `.reveal` / `.clicker`), and clicking it reveals `#hobby-gallery`.
- The dialog's fallback image path is `../assets/hobbies/`.

Software: Smooth has its Website link again (smooth-for-students.netlify.app).

Update 5 (same day). Free time kick (`kick.js`, loaded only on the cover and on free-time/):
- Clicking FREE TIME on the cover plays a ~1.8 s animation. The orange circle drops to the floor and shrinks to ball size. A line-drawn SVG stick figure (black strokes, drawn each frame from simple joint angles) runs in, kicks it and raises its arms. The sheet then pans left after the ball while the frame warms to the Free time butter tint.
- At the top of the ball's arc the page swaps. The ball's position is passed in `sessionStorage` ('kick'). On free-time/, an inline head script adds `html.kick-arrive` so the page starts off to the right. kick.js slides it in while the ball falls, bounces twice and comes to rest small in the bottom-right corner of the sheet (`.kick-ball--rest`). It is only there after a kick. Below 1000px wide it fades out while an activity sketch is showing, so the two don't overlap.
- Both pages opt into `@view-transition { navigation: auto; }` so the swap crossfades. `pageswap` skips the transition for every other navigation, so other links and the back button stay plain.
- Esc or any click skips the animation and goes straight to the page. The other links, modifier-clicks and `prefers-reduced-motion` go straight there as well. Keyboard Enter plays the animation. Coming back from bfcache resets the cover.
- The kick CSS lives in `kick.css`, loaded after style.css on both pages. An older copy of the `.kick-*` block is still at the end of style.css; kick.css overrides it, and the old block can be deleted.
- Smoothing pass: the pan and slide-in use a sine ease-in-out. Everything comes to a stop at the top of the ball's arc, so the page swap happens at rest. The swap is instant (`::view-transition-old/new(root) { animation: none }`), which avoids a crossfade that would show two balls. The arrival clock starts on the first painted frame. The bounces are gentler.

---

# Handoff — Marco Opertti portfolio

Paste this to a fresh Claude Code session (e.g. in VS Code) to pick up where the last one left off.

## What this is

A single-page personal portfolio for **Marco Opertti** (CS @ Penn, class of 2028). Audience is tech recruiters and engineers reviewing internship applications. Deploys to **GitHub Pages** at `https://marcomercader.github.io`.

- **Pure static site**: plain HTML, CSS, vanilla JS. No frameworks, no build step, no npm. Just files.
- Location on disk: **`/Users/marcoopertti/website/`**
- It is its own independent git repo. Do NOT couple it to the `~/monk` project (a previous session had to be told this twice).

## Run / preview it locally

No build. Serve the folder and open it:

```bash
cd /Users/marcoopertti/website
python3 -m http.server 8777 --bind 127.0.0.1
# then open http://127.0.0.1:8777/
```

(If port 8777 is busy: `lsof -ti:8777 | xargs kill -9`.)

## Current git state

- Branch: `main`, remote `origin` = https://github.com/Marcomercader/marcomercader.github.io (GitHub Pages serves it at https://marcomercader.github.io).
- Deploys automatically on push to `main` (Pages, deploy-from-branch, root folder). No Actions needed.
- Raw source material (`design minor/`, `Screenshots-projcovers/`, `hobbies/`) is gitignored; only the processed copies in `assets/` ship.
- NOTE: sections of this handoff below may be stale (the site has since gained coursework, hobbies, a design-minor easter egg, new colors, and Space Grotesk/Space Mono type). Trust the code first.

## File map

```
index.html   markup + content + meta/OG tags
style.css     theming (dark default + light), layout, animations
script.js     theme toggle + terminal + scroll-spy + scroll-reveal
README.md     deploy instructions
HANDOFF.md    this file
.gitignore    ignores .claude/ and .DS_Store
.claude/      local preview config, GIT-IGNORED (not part of the site)
assets/       screenshots / GIFs / OG image go here (currently just .gitkeep)
```

## What's already built

**Sections (single page, smooth-scroll nav):**
1. Hero — name, tagline, GitHub/LinkedIn/Email/Resume buttons, `/` hint.
2. Terminal (the "about" centerpiece) — see below.
3. Projects — LHF, Monk, Penn GeoGuessr (in that order), each with 16:9 placeholder media slot, tags, description, links.
4. Experience — compact vertical timeline, one line each.
5. Footer — name, links, "No frameworks were harmed."

**Interactive terminal (`script.js`):**
- Boots by auto-typing `whoami`, prints a 3-sentence bio + a hint.
- Real typed input via a transparent `<input>` overlaid on a rendered "mirror" (`#term-typed` + `.terminal__cursor` + `#term-ghost`). This is how the blinking block cursor and inline ghost-autocomplete are drawn. If you touch the input, keep the mirror in sync via `syncRender()`.
- Commands: `help`, `whoami`, `projects`, `skills`, `languages`, `contact`, `ls`, `theme`, `despacito`, `soccer`, `snowboard`, `clear`, and the easter egg `sudo hire-me`. Unknown → `command not found: try 'help'`.
- Up/down arrow history; **Tab** accepts the ghost completion.
- Clickable command **chips** below the terminal (`data-cmd` attr) run commands.
- Global **`/`** shortcut scrolls to + focuses the terminal.

**Other behavior:**
- Theme toggle: dark default + light. Persisted in a JS variable only — **no localStorage** (hard requirement).
- Scroll-spy: active nav link gets `.is-active`.
- Scroll-reveal: `.project` and `.timeline__item` fade in via IntersectionObserver; degrades gracefully and respects `prefers-reduced-motion`.

## Design constraints (keep these)

- **Monospace everywhere.** Whole site uses JetBrains Mono (loaded from Google Fonts). No Inter / sans anymore. `--font-mono` in `:root`.
- One accent color, used sparingly: teal `--accent: #2dd4bf`.
- Dark theme by default, light mode via toggle. Terminal stays dark in both.
- Generous whitespace, subtle hover states. Avoid heavy animation, parallax, particles.
- Fully responsive; must look good on mobile.
- **No em dashes anywhere in the copy.** (Use hyphens or rewrite.)
- Accessible: keyboard focus states, aria labels on icon links, terminal input labeled.
- Lighthouse-friendly: no render-blocking junk, system-font fallbacks.

## Content facts (so you don't reinvent them)

- Name: Marco Opertti. From Washington DC and Montevideo, Uruguay. Bilingual (English + Spanish, both native).
- GitHub: https://github.com/Marcomercader · LinkedIn: https://www.linkedin.com/in/marco-opertti · Email: opertti@sas.upenn.edu
- Resume PDF: https://github.com/Marcomercader/resume/raw/main/Marco%20Opertti%20Resume%202026.pdf
- Projects: **LHF** (Swift/SwiftUI assignment tracker, built with a friend, Marco owns UI/design), **Monk** (TS/Next.js/Supabase/Claude API productivity+meditation app), **Penn GeoGuessr** (Java, solo, 50+ campus locations, **written by hand with no AI** — this is a point of pride, keep the badge).
- Experience: LightFeather (Tech Intern, DC, Summer 2026); TakeOff Media (Jr Web Dev, Montevideo, Summer 2025, semantic search w/ Ollama+Qdrant over 1,000+ videos); MIDES Uruguay (Data Analyst Intern, **2024**); North-West Soccer Camp (Founder, DC, 2024).
- Fun facts used in terminal: co-organizes Penn's largest Latino festival (2,000+ attendees, $10,000+ raised); ran a DC youth soccer camp for 50+ kids at 18; snowboards competitively.

## Open TODOs / placeholders

Search the code for `TODO` and "coming soon":
- **Project links are `href="#"`**: LHF repo, Monk demo + repo, Penn GeoGuessr repo. Need real URLs.
- **Media placeholders**: three 16:9 `.project__media` divs + a GeoGuessr gameplay GIF. Replace with `<img>` once Marco provides files (drop in `assets/`).
- **OG image**: `assets/og-image.png` (1200×630) + uncomment the `og:image` meta in `<head>` for rich link previews.

## Suggested next improvements (not yet done)

Roughly in priority order:
1. **Mobile nav gap** — below 560px the nav links are hidden with no replacement. Add a compact menu or anchor row so phone users can still jump between sections.
2. Add the real screenshots/GIF and fill in the real project URLs (biggest content wins).
3. OG image + `JSON-LD Person` schema + canonical URL for sharing/SEO.
4. Self-host the JetBrains Mono subset to drop the Google Fonts render dependency (faster first paint).
5. `404.html` for a branded GitHub Pages not-found page.
6. Deep-link terminal output (clicking a `projects`/`contact` line scrolls to the relevant card); copy-email-to-clipboard with a small toast; a couple more gag commands (`pwd`, `date`).

## Gotchas

- The terminal input is visually transparent by design (the mirror draws the text). If typing ever looks invisible, JS failed to run — check the console; don't "fix" it by making the input opaque.
- Keep everything working as plain files opened over `file://` or a static server. No bundler, no server-side anything.
