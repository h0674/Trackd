# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Late-night music fans & vinyl/album obsessives logging listens, comparing half-star ratings, curating ranked lists, and browsing weighted genre charts on desktop & mobile. Secondary roles: Verified Critics (publication-backed scores) and Catalog Moderators (catalog submissions & role curation).

## Product Purpose

A human-curated social music discovery and logging platform ("Letterboxd for Music") where listeners search live music metadata, automatically import albums with official cover art and full song tracklists/durations, log a chronological Listening Diary, display Top 4 Favorite Albums, compare Verified Critic vs. Audience scores, compute Taste-Match % between listeners, and explore Bayesian weighted genre charts.

## Positioning

Live metadata search + instant automatic import paired with dual Critic vs. Audience scoring, MongoDB Bayesian genre charts, and album+genre Taste-Match % — focused strictly on albums, liner notes, and listening rituals without streaming bloat.

## Operating Context

Evening/late-night desktop and mobile browsing alongside turntable or headphone sessions; fast search -> inspect tracklist/scores -> rate/log listen -> explore charts/profiles.

## Capabilities and Constraints

MERN stack (Express 5, MongoDB/Mongoose, React 19, Vite 6, Tailwind CSS v4, Recharts). Live metadata via Spotify Web API Client Credentials Flow with automatic zero-key iTunes Search API fallback; Spotify cover art must remain uncropped and unmodified with attribution link when present. RBAC roles: `user`, `critic`, `moderator`. Zero hardcoded catalog albums.

## Brand Commitments

Product name **Trackd**. Elevate visual hierarchy, spacing, typography, and signature music details so it feels like a flagship product rather than generic dark cards.

## Product Principles

1. Album art and tracklists lead; chrome stays disciplined.
2. Dual Critic vs. Audience consensus and half-star ratings are legible at a glance.
3. Logging a listen or finding an album via live search takes seconds.
4. Charts, Taste-Match %, and Listening Diary honor tabular clarity and archival precision.
