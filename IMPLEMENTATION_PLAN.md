# Trackd — "Letterboxd for Music" Implementation Plan

Trackd is a MERN social music discovery, rating, listening diary, and catalog moderation platform powered by live metadata search and automatic import.

## Architecture
- **Backend (`Trackd/backend`)**: Node.js + Express 5 + TypeScript (`tsx`) + Mongoose 8 + Zod + JWT + bcryptjs + `mongodb-memory-server` (automatic persistent fallback when local MongoDB/Docker is unavailable, and isolated test runner).
- **Frontend (`Trackd/frontend`)**: React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + React Router v7 + Lucide React + Recharts + Sonner.
- **Live Metadata Engine (`musicMetadata.service.ts`)**: Uses Spotify Web API Client Credentials Flow when configured, with automatic zero-key iTunes Search API fallback (`600×600` artwork, full tracklist, `m:ss` durations, runtime, label, genres).

## Data Models (`backend/src/models/`)
- `User`: username, email, passwordHash, displayName, bio, role (`user` | `critic` | `moderator`), criticPublication, avatarColor, topFourAlbums (max 4), followers, following.
- `Album`: slug, title, artist, releaseYear, label, runtimeMinutes, genres, secondaryGenres, description, tracklist (with `duration` & `previewUrl`), `coverImageUrl`, `spotifyId`, `spotifyUrl`, `externalId`, `externalSource`, fallback `coverArt`, aggregated `stats` (`criticScore`, `audienceScore`, `scoreSpread`, `histogram`).
- `Review`: unique `{ user, album }`, rating (`0.5`–`5.0` step `0.5`), reviewText, favoriteTrack, authorRoleSnapshot, likes, likesCount.
- `DiaryEntry`: user, album, listenedOn, rating, format (`Digital` | `Vinyl` | `CD` | `Cassette` | `Live`), isRelisten, notes, reviewRef.
- `AlbumList`: slug, owner, title, description, isRanked, tags, items (`album`, `rank`, `note`), likes, likesCount.
- `AlbumSubmission`: submittedBy, full album metadata + tracklist + coverArt/coverImageUrl, status (`pending` | `approved` | `rejected`), reviewedBy, reviewerNote, createdAlbumId.

## MongoDB Aggregation Pipelines
1. **Weighted Genre Charts (`charts.service.ts`)**: Computes cohort mean `C`, applies Bayesian weighting `((v / (v + m)) * R) + ((m / (v + m)) * C)` (`m = 3`) across `blended`, `critic`, or `audience` score modes, plus `$facet` genre/decade counts.
2. **Taste-Match % (`tasteMatch.service.ts`)**: Uses `$facet` on `Review` to compute shared-album rating similarity (`1 - |rA - rB| / 4.5`), high-rated genre cosine similarity, confidence blending, top 3 agreements, and top 3 disagreements.
3. **Album Stats & Listening DNA (`albumStats.service.ts`, `userInsights.service.ts`)**: Aggregates Verified Critic vs. Audience scores, 10-bucket histograms, top genres, decades, and formats.
