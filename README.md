# Trackd — Social Music Discovery, Ratings & Curated Lists

**Trackd** is a full-stack MERN ("Letterboxd for Music") web application styled in a high-contrast dark palette (`#0A0A0E` ground, `#14141C` elevated surfaces, `#FF3D5A` crimson focal accent, and `#38E08D` emerald ratings accent). Real users sign up directly on the landing page, search any song or album using live streaming platform metadata, publish half-star ratings out of 5, listen across major music apps, explore curated genre feeds, curate ranked lists, and compare Taste-Match % with fellow listeners.

---

## Screenshots

### Landing Page (Sign Up / Sign In + Live Global Top 50 Preview)
![Trackd Landing Page](docs/screenshots/landing.png)

### Discover & Personalized Recommendations (`Your Next Listen`)
![Trackd Discover](docs/screenshots/discover.png)

### Explore Genres & Bollywood Picks + India Top 50
![Trackd Explore Bollywood](docs/screenshots/explore-bollywood.png)

### Release Detail Page (Out-of-5 User Rating, Streaming Deep Links, Histogram & Tracklist)
![Trackd Album Detail](docs/screenshots/album-detail.png)

### Global Top 50 & Community Charts
![Trackd Charts](docs/screenshots/charts.png)

### Curated Lists & Add-to-List Workflow
![Trackd Curated Lists](docs/screenshots/lists.png)

---

## Core Features

- **Real-User Landing Page (`/` — Signed Out)**:
  - Embedded **Create account** (Sign Up) and **Sign in** card right on the landing page alongside a live **Global Top 50** trending strip (`0` hardcoded demo accounts, `0` admin/moderator gates).
- **Live Song & Album Search (`/` Discover & Top Navbar)**:
  - Search any album or song in real time with automatic catalog import of official cover art, genres, tracklists, and exact `m:ss` track durations.
  - Supports **Spotify Web API** (when `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` are provided) and works out of the box via zero-key **iTunes Search** & **Deezer** feeds.
- **Personalized Discover (`/` — Signed In)**:
  - **Your Next Listen** adapts to your top-rated genres and favorite artists with a **Refresh** control to rotate fresh picks, plus **Community Spotlight** and recent reviews.
- **Explore Genres (`/explore`)**:
  - Browse real streaming feeds across **Pop**, **Hip-Hop**, **Rap**, **Indie Rock**, **Shoegaze**, **Bollywood** (**Bollywood Recommendations** with Refresh + **India Top 50** chart), **R&B / Neo-Soul**, **Electronic**, **Jazz**, **Rock**, and **Alternative**.
- **Out-of-5 User Ratings, Reviews & Streaming Platform Links (`/albums/:slug`)**:
  - Half-star user ratings (`0.5`–`5.0 / 5`), 10-bucket rating distribution histogram, standout track tagging, review likes, and one-click streaming platform buttons (**Spotify**, **Apple Music**, **YouTube Music**, **Amazon Music**, **Deezer**, **SoundCloud**).
- **Universal Three-Dot (`⋮`) Add-to-List Menu & Lists Tab (`/lists`)**:
  - Click `⋮` on any song, album, chart row, or tracklist track to add it to an existing list or create a new list inline via modal, plus a dedicated **Curated Lists** directory and builder (`/lists/new`).
- **Global Top 50 & Community Bayesian Charts (`/charts`)**:
  - Live **Global Top 50 Songs** chart with filtering and instant click-to-review, plus **Community Charts** ranked via a MongoDB Bayesian weighted aggregation pipeline.
- **Personal Rated Catalog (`/albums`)**:
  - Dedicated shelf showing every song and album you have rated or reviewed, filterable by genre, decade, and sort order.
- **Community & Listener Profiles (`/community`, `/u/:username`)**:
  - Browse fellow listeners, follow accounts, pin **Top 4 Favorite Albums**, and view **Taste-Match %** + kindred listeners computed across shared ratings and genre overlap.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Recharts, Lucide Icons, Sonner
- **Backend**: Node.js, Express 5, TypeScript, Mongoose (MongoDB), Zod, JWT + HTTP-only cookies, Helmet, CORS, Express Rate Limit
- **Testing**: Vitest + Supertest + `mongodb-memory-server`

---

## Quick Start (Local Development)

### 1. Install Dependencies
```bash
cd Trackd
npm run install:all
```

### 2. Configure Environment (Optional)
Create `Trackd/backend/.env` if you want to connect your own MongoDB URI or Spotify credentials (by default, the backend uses a persistent local `MongoMemoryServer` automatically if `mongod` is not running):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/trackd
MONGO_FALLBACK_MEMORY=true
JWT_SECRET=change-this-secret
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
```

### 3. Run Backend & Frontend
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend App (http://localhost:5173)
npm run dev:frontend
```

Open `http://localhost:5173` and create your own account right on the landing page.

---

## Hosting in Production (Vercel/Netlify + Render + MongoDB Atlas)

The repo includes [`render.yaml`](render.yaml), [`frontend/vercel.json`](frontend/vercel.json), and [`frontend/public/_redirects`](frontend/public/_redirects):

1. **MongoDB Atlas**: Create a free M0 cluster, add a database user, allow network access (`0.0.0.0/0`), and copy the `MONGODB_URI` connection string.
2. **Render (Backend)**: Deploy `backend` (`Build: npm install && npm run build`, `Start: npm start`) with `NODE_ENV=production`, `MONGO_FALLBACK_MEMORY=false`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN` set to your deployed frontend URL.
3. **Vercel or Netlify (Frontend)**: Deploy `frontend` (`Build: npm run build`, `Output: dist`) with environment variable `VITE_API_URL` set to your Render backend URL.

---

## Tests & Production Build

```bash
# Run backend integration tests
npm test

# Build both backend and frontend
npm run build
```
