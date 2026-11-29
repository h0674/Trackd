# Trackd Design System — Kinetic Stage-Black Album Wall

Visual reference captured directly from the live Trackd frontend (`frontend/index.html`, `frontend/src/index.css`, components, and pages).

## 1. Visual Direction & Surface Architecture
- **Aesthetic Direction**: Kinetic Stage-Black Album Wall (`pop-culture-shelf-streaming-title-card-wall`). Deep stage-black canvases give album artwork and editorial scores physical presence without competing chrome.
- **Background & Surface Ladder**:
  - Stage Canvas (`--bg-stage`): `#0A0A0E` — App shell background, inputs, recessed stat cells, chart tooltips.
  - Sticky Stage Rail (`--bg-rail`): `#121219` — Sticky top navbar and page footer.
  - Card Surface (`--bg-surface`): `#14141C` — Album cards, panels, modals, review cards, table containers.
  - Elevated / Hover Surface (`--bg-elevated`): `#1C1C28` — Interactive list rows and elevated states.
- **Borders & Hairlines**:
  - Subtle Border (`--border-subtle`): `#242433` — Card outlines, dividers, artwork frames.
  - Strong / Input Border (`--border-strong`, `#2F2F42` / `#323246`) — Form controls, search pills, hover dividers.

## 2. Ink & Semantic Color Roles
- **Ink Hierarchy** (WCAG AA >= 4.5:1 against `#0A0A0E` and `#14141C`):
  - Primary Ink (`--ink-primary`): `#F5F3EE` — Headings, album titles, primary stats.
  - Secondary Ink (`--ink-secondary`): `#A9A6B3` — Artist names, review excerpts, metadata labels.
  - Muted Ink (`--ink-muted`): `#8D8A9B` — Timestamps, helper captions, table headers, placeholders.
- **Semantic Accents**:
  - **Stage Coral (`--accent-coral`: `#FF3D5A`, hover `#FF556E`)**: Brand wordmark, Global Top 50 chart ranks, active navigation links, primary submit/filter pills, rating histogram `<4★` bars, and taste-match debates.
  - **Vinyl Mint (`--accent-mint`: `#38E08D`, hover `#49EB9B`)**: User Score badges & stars, live metadata import CTA, `+ Log Listen`, Taste-Match compatibility %, genre affinity pills, rating histogram `>=4★` bars, and moderation approval actions.
  - **Stage Amber (`--accent-amber`: `#F5B82E`)**: Secondary status badge accent where a third status tone is required.
- **Music Streaming Icons**: Review pages render `StreamingLinksBar` (`Spotify`, `Apple Music`, `YouTube Music`, `Amazon Music`, `Deezer`, `SoundCloud`) with brand-colored vector glyphs inside `#0A0A0E` / `#242433` rounded pills linking straight to the song or release.

## 3. Typography
- **Display (`--font-display`)**: `"Bricolage Grotesque", system-ui, sans-serif` (weights 600, 700, 800; tight `-0.028em` tracking on headings).
- **UI & Body (`--font-sans`)**: `"Work Sans", system-ui, sans-serif` (weights 400, 500, 600, 700).
- **Tabular Numerals (`--font-mono`, `.font-mono-num`)**: `"JetBrains Mono", ui-monospace, monospace` with `font-variant-numeric: tabular-nums` for critic/audience scores, track durations, release years, chart ranks, and follower counts.

## 4. Signature Motion & Wall Interaction
- **`.stage-wall` + `.stage-tile`** (`frontend/src/index.css`):
  - On pointer devices (`@media (hover: hover)`), hovering or focusing any `.stage-tile` lifts it (`transform: translateY(-4px) scale(1.03)`), illuminates its border (`--accent-coral`), adds a stage shadow (`0 20px 44px rgba(0, 0, 0, 0.7)`), and dims sibling tiles (`opacity: 0.66`).
  - Reduced motion (`@media (prefers-reduced-motion: reduce)`) disables transform scaling and sibling dimming cleanly, leaving only subtle border feedback.

## 5. Component & Craft-Floor Conventions
- **Uncropped 1:1 Album Artwork**: Real `coverImageUrl` sleeves render edge-to-edge inside `aspect-square` frames with `object-cover` and zero text overlaid on top of the cover art. External Spotify album links remain visible alongside live-imported records.
- **Pill Controls & Form Rhythm**: Primary action buttons, filter chips, and search bars use `rounded-full` with `whitespace-nowrap`; structured panels use `rounded-xl` or `rounded-2xl` without stacked nested card borders.
- **Proportional Tracklist Rows**: Tracklists show tabular track duration plus subtle relative duration bars scaled against the longest track on the album.
- **Craft Floor Enforcement**: No uppercase eyebrow kickers above section headings, no gradient text, no thick colored left/right accent bars, standard dark browser scrollbars and `color-scheme: dark` form surfaces, and `lucide-react` icons throughout.
