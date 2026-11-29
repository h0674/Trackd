# Trackd — "Letterboxd for Music"

A MERN social music discovery, rating, listening diary, and catalog moderation platform powered by live metadata search & automatic import.

## Features
- **Live Metadata Search & Automatic Import**: Search any album (or paste a Spotify album link) across the Discover bar, Catalog search, `+ Log Listen` modal, Top 4 editor, and List creator — automatically importing official album cover art, full tracklists, and exact `m:ss` song durations into MongoDB.
- **Spotify Web API + Zero-Key iTunes Fallback**: Works immediately out of the box via the iTunes Search API; add `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in `Trackd/backend/.env` to use Spotify's Client Credentials Flow directly.
- **Half-Star Ratings (`0.5`–`5.0`) & Critic vs. Audience Split**: Compares **Verified Critic** scores against **Audience** scores with a 10-bucket distribution histogram.
- **Listening Diary & Top 4 Favorite Albums**: Log chronological spins with format (`Vinyl`, `Digital`, `CD`, `Cassette`, `Live`), relisten flags, standout song selection, and pin your Top 4 on your profile.
- **Curated Ranked Lists**: Build, reorder, annotate, and like ranked community lists.
- **MongoDB Aggregation Pipelines**:
  - **Weighted Genre Charts** (`/api/charts`): Bayesian weighted rating computed inside MongoDB (`(v/(v+m))*R + (m/(v+m))*C`).
  - **Taste-Match %** (`/api/users/:username/taste-match`): Shared-album rating similarity blended with high-rated genre cosine similarity, surfacing top agreements & biggest debates.
- **Catalog Moderation Queue**: Users can submit rare/custom album requests; Catalog Moderators (`@admin`) approve/reject submissions and promote/demote Verified Critics.

## Quick Start

```bash
cd Trackd
npm run install:all
```

### Run Backend & Frontend (2 terminals)
```bash
# Terminal 1 (auto-falls back to persistent local MongoMemoryServer if local mongod/Docker isn't running)
npm run dev:backend

# Terminal 2
npm run dev:frontend
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`

### Demo Role Accounts (Password: `Password123!`)
- **Listener**: `@maya_vinyl`
- **Verified Critic**: `@marcus_pitch` (*The Pitchline*)
- **Catalog Moderator**: `@admin` (*Elena Rostova*)

### Run Automated Integration Tests & Production Build
```bash
npm test
npm run build
```
