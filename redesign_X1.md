# Redesign X1: YuleLabs

**Status:** built locally (P1–P4 done), awaiting review before push
**Date:** 2026-12-09

---

## 1. What the site is today

- **Engine:** Jekyll on GitHub Pages, using the stock *Beautiful Jekyll* theme (Bootstrap 4, jQuery, Lora/Open Sans fonts, light grey navbar, white page). Served at `www.yulelabs.com`.
- **Homepage (`index.html`):** one long text page titled *"Where Work Meets Nature"*. It already has a quiet, poetic voice, built around three layers:
  - **Advisory and knowledge work:** guidance and strategy, "behind closed doors".
  - **Workspaces:** offices with good connectivity, "spaces to think in".
  - **Living and working on the land:** residences, food from the ground to the table, animals, a river, a village nearby, bicycles.
  - It closes with: *"Not everything we do is visible. But everything is intentional."*
- **Hidden corner:** an "Experimental zen…" button in the navbar opens a private menu of learning games for Mateus and Joanna (`/experimental-zen`, `/games`, `/counting-games-1`, `/connect-the-dots`, `/learn-grammar-pt`). These pages have their own layouts, CSS and JS.
- **Leftover theme material:**
  - 4 placeholder pages (`Custom-Software-Development`, `Custom-ECommerce-Store-Development`, `Social-Networks-Automation`, `Software-Engineers-For-Hire`) that all say *"Why you'd want to go on a date with me"*.
  - 2 demo blog posts from 2020.
  - A South Park 404 image.
  - An RSS description that reads *"This website is a virtual proof that I'm awesome"*.
  - Facebook, Twitter and LinkedIn share buttons.
- **Committed build output:** `_site/` and `.jekyll-cache/` are in the repo. GitHub Pages rebuilds these itself, so they're only noise.
- **Logo:** `yulelabs.png` (orange and blue circuit block, "YULELABS, LDA" on a grey background). It won't sit cleanly on black.

---

## 2. Direction

> **A dark, quiet signal from somewhere slightly ahead of now.**

- **Mystery first.** The site suggests and never explains. No service list, no pricing, no "our team". Visitors should leave curious, not informed.
- **Poetry.** Short lines, lots of air, and abstract nouns paired with concrete ones ("soil and silicon", "rooms that think").
- **AI as a quiet force.** AI shows up as something the company *grows with*: in the software it builds and in the experiences it offers (spaces, land, stays). The tone is never a hype buzzword. It's an unseen collaborator, part of the infrastructure.
- **From the future.** The visual language borrows from instruments, terminals, star charts and signal readouts, then strips them down to almost nothing.

---

## 3. Visual system

| Element | Decision |
|---|---|
| **Background** | Pure black `#000`. Sections are separated by space, not boxes. |
| **Text** | Off-white `#EDEDED` for primary text. Grey `#6B6B6B` for secondary text and metadata. |
| **Accent** | One accent only, a cold signal tone (e.g. ice-cyan `#7CF7FF`), used sparingly: the cursor, one live dot, hover states. |
| **Type** | A modern grotesk for the poetry, in large, light weights (e.g. **Geist** / **Inter Tight**), plus a **monospace** for small labels, coordinates and indexes (e.g. **Geist Mono** / **JetBrains Mono**). |
| **Scale** | Huge headline lines (clamp around 3–7rem) next to tiny mono captions. The extreme contrast does most of the design work. |
| **Grid** | Wide margins. Text sits off-centre, never full-width. |
| **Motion** | Slow and deliberate. Lines fade and rise in as you scroll. One subtle generative background (a drifting dot field or slowly "breathing" grid on `<canvas>`) that reacts faintly to the cursor. Everything respects `prefers-reduced-motion`. |
| **Signature details** | A blinking cursor after key lines, a live clock or coordinates in the corner (Portugal time), and section indexes like `00 / 05`. Text that "decodes" from scrambled glyphs on first appearance, used once or twice only. |
| **Logo** | A text wordmark `YULELABS` (spaced mono or grotesk) plus a minimal glyph, such as a single dot or a node. The PNG logo stays in the repo but leaves the main page. |
| **Dependencies** | No Bootstrap, no jQuery, no Font Awesome. Hand-written CSS and a small vanilla JS file. Fast and light. |

---

## 4. Page structure: one long, quiet scroll

```
┌──────────────────────────────────────────────┐
│ YULELABS ·                    38.7°N  21:42  │  ← fixed top bar: wordmark, coordinates, live time
│                                              │
│                                              │
│   we build what                              │
│   has not been named yet_                    │  ← 00  SIGNAL (full-screen hero)
│                                              │
│                                 ↓ scroll     │
└──────────────────────────────────────────────┘
  01  ORIGIN        code, numbers, quiet rooms, then walls, land, sky
  02  LAYERS        three abstract fragments: thought · space · ground
  03  INTELLIGENCE  the AI section: an unseen collaborator, evolving
  04  RHYTHM        food, animals, river, bicycles, compressed into images
  05  CONTACT       one line and an email address. Nothing else.
  ─────────────────────────────────────────────
  © YULELABS, LDA · Portugal              ·      ← footer; "·" is the hidden door to Experimental zen
```

### Draft copy (tone sample, to refine together)

**00 · SIGNAL**
> we build what
> has not been named yet

**01 · ORIGIN**
> It began in quiet rooms.
> Code. Numbers. Problems solved before anyone noticed they existed.
> Then the ideas grew walls.
> Then they found land.
> Then sky.

**02 · LAYERS**
> **thought**: conversations behind closed doors, where clarity is built.
> **space**: rooms made for thinking. Who enters, and why, keeps changing.
> **ground**: days that move between screens and soil.

**03 · INTELLIGENCE**
> We do not work alone anymore.
> Something learns beside us:
> in the software we shape,
> in the rooms we prepare,
> in the seasons we read.
> It does not replace the hand.
> It extends it.
>
> *intelligence, applied quietly, for those we serve.*

**04 · RHYTHM**
> seed → table · river within hearing · bicycles waiting · nothing decorative

**05 · CONTACT**
> Not everything we do is visible.
> But everything is intentional.
>
> `yulelabs.com@gmail.com`

---

## 5. Technical plan

1. **New standalone layout** `_layouts/x1.html` with its own `<head>`, no theme includes, plus `assets/css/x1.css` and `assets/js/x1.js`. The homepage moves to it.
2. **Leave the game pages untouched.** They keep their own layouts. Only the entrance changes, from a visible navbar button to a discreet "·" in the footer, or a direct URL. See open question 3.
3. **Black 404 page** using the X1 layout ("this signal was lost").
4. **Clean up:**
   - Remove the 4 placeholder pages, the 2 demo posts, the South Park image and the share buttons.
   - Fix the RSS description.
   - Untrack `_site/` and `.jekyll-cache/` and add both to `.gitignore`, along with `.idea/`.
5. **Metadata:** proper title, description and Open Graph image (a black card with the wordmark) so links look right when shared. Add a favicon.
6. **Accessibility and performance:**
   - Real text, never text baked into images.
   - Contrast that meets AA.
   - Reduced-motion fallback.
   - Works without JS, with the canvas and animations as enhancements only.
   - Target well under 100 KB excluding fonts.
7. **Preview locally** with `bundle exec jekyll serve`, then review on desktop and mobile before anything is pushed.

### Phases

| Phase | Output |
|---|---|
| **P1: Copy** | Final poetic text for all sections, agreed with you. |
| **P2: Skeleton** | Layout, typography and black theme, with static text. |
| **P3: Motion** | Scroll reveals, generative background, cursor, clock and decode effect. |
| **P4: Cleanup** | Old pages, 404, metadata, `.gitignore`. |
| **P5: Ship** | Local review, then commit and push to `main`. GitHub Pages deploys it. |

---

## 6. Decisions (2026-12-09)

1. **Language:** English (`/`) and European Portuguese (`/pt/`), with an `EN / PT` switch in the top bar. Each page sets `hreflang` alternates.
2. **Logo:** a new mark. A crisp SVG glyph (a seed or node with an orbit: land and signal in one shape) plus the `YULELABS` wordmark. The imagery is rendered in **Blender** (Cycles): dark, abstract, cinematic stills for the hero and the three layers, an Open Graph card and a favicon. Final images are compressed WebP/JPEG.
3. **Hidden doors:** the footer holds two near-invisible glyphs. `·` leads to `/experimental-zen` and `∘` leads to `/X1_projects/`. The old navbar button goes away with the old theme. The X1_projects pages themselves stay untouched.
4. **Contact:** email, plus *Portugal*. The text says we work digitally with anywhere in the world, and that people are welcome on the farm and in the houses.
5. **Tone:** more abstract, but every line anchors to something real:
   - software
   - consulting
   - AI
   - coworking space in nature
   - houses to stay in
   - a working farm where guests gather their own food

### Implementation notes

- **No local Ruby/Jekyll.** The new pages are **plain static HTML** with no front matter. Jekyll copies them verbatim, so they can be previewed with any static server, and GitHub Pages serves them as they are.
- The game pages and X1_projects keep working exactly as before.

## 7. Revised copy (EN, abridged; PT mirrors it)

**00 · SIGNAL**
> we grow what has not been named yet_

**01 · ORIGIN**
> It began in quiet rooms: code, numbers, problems solved before anyone saw them.
> Then the ideas grew walls. Then they found soil. Then sky.

**02 · LAYERS**
> **code**: software shaped with patience, from first line to living system.
> **counsel**: conversations behind closed doors, where clarity is built.
> **space**: desks facing trees, fibre under the soil, rooms made for thinking.
> **ground**: a working farm. Guests pick what they will eat tonight.

**03 · INTELLIGENCE**
> We no longer work alone. Something learns beside us,
> in the software we write, the counsel we give,
> the rooms we prepare and the seasons we read.
> It does not replace the hand. It extends it.

**04 · RHYTHM**
> seed → table · river within hearing · bicycles waiting · nothing decorative

**05 · CONTACT**
> We work in signal, with anywhere on Earth.
> We work in soil, here, in Portugal. The door is open.
