import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../app.js';
import { seedDatabase } from '../seed/seed.js';
import {
  clearGlobalTop50Cache,
  clearSpotifyTokenCache,
  mapToCanonicalGenres,
  spreadSameAlbumAndArtist,
} from '../services/musicMetadata.service.js';

let mongod: MongoMemoryServer;
const app = createApp();

let userToken = '';
let secondUserToken = '';

let importedRamSlug = '';
let importedRamId = '';
let importedKobSlug = '';
let importedKobId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('trackd_test'));
  await seedDatabase(true);
  clearGlobalTop50Cache();
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

describe('Trackd Metadata-First Integration Suite', () => {
  it('1. Bootstraps cleanly with 0 hardcoded albums and 0 hardcoded profiles', async () => {
    const albumsRes = await request(app).get('/api/albums');
    expect(albumsRes.status).toBe(200);
    expect(albumsRes.body.total).toBe(0);
    expect(albumsRes.body.items).toHaveLength(0);

    const usersRes = await request(app).get('/api/users');
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.items).toHaveLength(0);
  });

  it('2. Registers real users, authenticates by username/email, and removes /api/moderation', async () => {
    const regUser = await request(app).post('/api/auth/register').send({
      username: 'maya_vinyl',
      displayName: 'Maya Chen',
      email: 'maya@example.com',
      password: 'Password123!',
    });
    expect(regUser.status).toBe(201);
    expect(regUser.body.user.role).toBe('user');
    userToken = regUser.body.token;

    const dupReg = await request(app).post('/api/auth/register').send({
      username: 'maya_vinyl',
      displayName: 'Maya Duplicate',
      email: 'maya2@example.com',
      password: 'Password123!',
    });
    expect(dupReg.status).toBe(409);

    const regPeer = await request(app).post('/api/auth/register').send({
      username: 'alex_crates',
      displayName: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'Password123!',
    });
    expect(regPeer.status).toBe(201);
    secondUserToken = regPeer.body.token;

    const loginByUsername = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'maya_vinyl', password: 'Password123!' });
    expect(loginByUsername.status).toBe(200);
    expect(loginByUsername.body.user.username).toBe('maya_vinyl');

    const loginByEmail = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'alex@example.com', password: 'Password123!' });
    expect(loginByEmail.status).toBe(200);
    expect(loginByEmail.body.user.username).toBe('alex_crates');

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.username).toBe('maya_vinyl');

    const modRes = await request(app)
      .get('/api/moderation/queue')
      .set('Authorization', `Bearer ${userToken}`);
    expect(modRes.status).toBe(404);
  });

  it('3. Searches live metadata (iTunes fallback + Spotify flow) and auto-imports albums without hardcoded catalog', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.startsWith('https://itunes.apple.com/search')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                collectionId: 99887766,
                collectionName: 'Random Access Memories',
                artistName: 'Daft Punk',
                releaseDate: '2013-05-17T07:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/100x100bb.jpg',
                trackCount: 13,
                primaryGenreName: 'Electronic',
              },
              {
                collectionId: 11223344,
                collectionName: 'Kind of Blue',
                artistName: 'Miles Davis',
                releaseDate: '1959-08-17T07:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Jazz/100x100bb.jpg',
                trackCount: 5,
                primaryGenreName: 'Jazz',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('id=99887766')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                wrapperType: 'collection',
                collectionId: 99887766,
                collectionName: 'Random Access Memories',
                artistName: 'Daft Punk',
                releaseDate: '2013-05-17T07:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Music/100x100bb.jpg',
                collectionViewUrl: 'https://music.apple.com/us/album/random-access-memories/99887766',
                primaryGenreName: 'Electronic',
                copyright: '℗ 2013 Columbia Records',
              },
              {
                wrapperType: 'track',
                kind: 'song',
                trackNumber: 1,
                trackName: 'Give Life Back to Music',
                trackTimeMillis: 274000,
              },
              {
                wrapperType: 'track',
                kind: 'song',
                trackNumber: 8,
                trackName: 'Get Lucky (feat. Pharrell Williams)',
                trackTimeMillis: 369000,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('id=11223344')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                wrapperType: 'collection',
                collectionId: 11223344,
                collectionName: 'Kind of Blue',
                artistName: 'Miles Davis',
                releaseDate: '1959-08-17T07:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Jazz/100x100bb.jpg',
                primaryGenreName: 'Jazz',
                copyright: '℗ 1959 Columbia',
              },
              {
                wrapperType: 'track',
                kind: 'song',
                trackNumber: 1,
                trackName: 'So What',
                trackTimeMillis: 562000,
              },
              {
                wrapperType: 'track',
                kind: 'song',
                trackNumber: 3,
                trackName: 'Blue in Green',
                trackTimeMillis: 337000,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === 'https://accounts.spotify.com/api/token') {
        return new Response(
          JSON.stringify({ access_token: 'mock-spotify-token', expires_in: 3600 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.startsWith('https://api.spotify.com/v1/albums/4m2880jivSbbyEGAKfITCa')) {
        return new Response(
          JSON.stringify({
            id: '4m2880jivSbbyEGAKfITCa',
            name: 'Random Access Memories',
            artists: [{ id: 'artist1', name: 'Daft Punk' }],
            release_date: '2013-05-17',
            label: 'Columbia',
            genres: [],
            images: [{ url: 'https://i.scdn.co/image/ram-640.jpg', width: 640, height: 640 }],
            external_urls: { spotify: 'https://open.spotify.com/album/4m2880jivSbbyEGAKfITCa' },
            total_tracks: 2,
            tracks: {
              items: [
                { track_number: 1, name: 'Give Life Back to Music', duration_ms: 274000 },
                { track_number: 2, name: 'Instant Crush', duration_ms: 337000 },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.startsWith('https://api.spotify.com/v1/artists/artist1')) {
        return new Response(
          JSON.stringify({ genres: ['french house', 'electronic'] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response('Not mocked', { status: 404 });
    });

    try {
      const searchRes = await request(app).get('/api/metadata/search?q=Daft+Punk');
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.provider).toBe('itunes');
      expect(searchRes.body.items[0].coverImageUrl).toContain('600x600bb.jpg');

      const guestImportRes = await request(app)
        .post('/api/metadata/import')
        .send({ provider: 'itunes', externalId: '99887766' });
      expect(guestImportRes.status).toBe(201);
      expect(guestImportRes.body.album.tracklist[0].title).toBe('Give Life Back to Music');
      expect(guestImportRes.body.album.appleMusicUrl).toContain('music.apple.com');
      importedRamSlug = guestImportRes.body.album.slug;
      importedRamId = guestImportRes.body.album._id;

      const dupImportRes = await request(app)
        .post('/api/metadata/import')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ provider: 'itunes', externalId: '99887766' });
      expect(dupImportRes.status).toBe(200);
      expect(dupImportRes.body.created).toBe(false);

      const kobImportRes = await request(app)
        .post('/api/metadata/import')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ provider: 'itunes', externalId: '11223344' });
      expect(kobImportRes.status).toBe(201);
      importedKobSlug = kobImportRes.body.album.slug;
      importedKobId = kobImportRes.body.album._id;

      process.env.SPOTIFY_CLIENT_ID = 'test-client-id';
      process.env.SPOTIFY_CLIENT_SECRET = 'test-client-secret';
      clearSpotifyTokenCache();

      const spDetail = await request(app).get(
        '/api/metadata/album/spotify/4m2880jivSbbyEGAKfITCa'
      );
      expect(spDetail.status).toBe(200);
      expect(spDetail.body.album.coverImageUrl).toBe('https://i.scdn.co/image/ram-640.jpg');
      expect(spDetail.body.album.tracklist[1].duration).toBe('5:37');
    } finally {
      delete process.env.SPOTIFY_CLIENT_ID;
      delete process.env.SPOTIFY_CLIENT_SECRET;
      clearSpotifyTokenCache();
      fetchSpy.mockRestore();
    }
  });

  it('4. Validates half-star ratings (0.5–5.0) and computes unified User Score without critic split', async () => {
    const badRating = await request(app)
      .put(`/api/albums/${importedKobSlug}/reviews`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ rating: 4.3, reviewText: 'Invalid increment' });
    expect(badRating.status).toBe(400);

    const userKob = await request(app)
      .put(`/api/albums/${importedKobSlug}/reviews`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ rating: 4.5, reviewText: 'Warm modal perfection.', favoriteTrack: 'Blue in Green' });
    expect(userKob.status).toBe(200);
    expect(userKob.body.albumStats.userScore).toBe(90);

    const peerKob = await request(app)
      .put(`/api/albums/${importedKobSlug}/reviews`)
      .set('Authorization', `Bearer ${secondUserToken}`)
      .send({ rating: 5.0, reviewText: 'A towering jazz benchmark.' });
    expect(peerKob.status).toBe(200);
    expect(peerKob.body.albumStats.userScore).toBe(95);
    expect(peerKob.body.albumStats.totalRatings).toBe(2);

    // Like and unlike peer's review
    const reviewId = peerKob.body.review._id;
    const likeRes = await request(app)
      .post(`/api/reviews/${reviewId}/like`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(likeRes.status).toBe(200);
    expect(likeRes.body.liked).toBe(true);
    expect(likeRes.body.likesCount).toBe(1);

    const revListAfterLike = await request(app)
      .get(`/api/albums/${importedKobSlug}/reviews`)
      .set('Authorization', `Bearer ${userToken}`);
    const likedItem = revListAfterLike.body.items.find((r: any) => r._id === reviewId);
    expect(likedItem.likedByViewer).toBe(true);
    expect(likedItem.likesCount).toBe(1);

    const unlikeRes = await request(app)
      .post(`/api/reviews/${reviewId}/like`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(unlikeRes.status).toBe(200);
    expect(unlikeRes.body.liked).toBe(false);
    expect(unlikeRes.body.likesCount).toBe(0);

    await request(app)
      .put(`/api/albums/${importedRamSlug}/reviews`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ rating: 4.5 });
    await request(app)
      .put(`/api/albums/${importedRamSlug}/reviews`)
      .set('Authorization', `Bearer ${secondUserToken}`)
      .send({ rating: 4.0 });
  });

  it('5. Logs Listening Diary entries and updates Top 4 Favorite Albums', async () => {
    const logRes = await request(app)
      .post('/api/diary')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        albumId: importedKobId,
        listenedOn: '2026-11-28',
        format: 'Vinyl',
        isRelisten: true,
        rating: 4.5,
        notes: 'Late night spin.',
      });
    expect(logRes.status).toBe(201);

    const top4Res = await request(app)
      .put('/api/users/me/top-four')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ albumIds: [importedKobId, importedRamId] });
    expect(top4Res.status).toBe(200);
    expect(top4Res.body.topFourAlbums).toHaveLength(2);
  });

  it('6. Creates and likes a Ranked List', async () => {
    const createRes = await request(app)
      .post('/api/lists')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Midnight Vinyl Picks',
        description: 'Essential late-night listens.',
        isRanked: true,
        tags: ['Jazz', 'Electronic'],
        items: [
          { albumId: importedKobId, note: 'Unbeatable atmosphere' },
          { albumId: importedRamId, note: 'Lush analog synths' },
        ],
      });
    expect(createRes.status).toBe(201);

    const likeRes = await request(app)
      .post(`/api/lists/${createRes.body.list.slug}/like`)
      .set('Authorization', `Bearer ${secondUserToken}`);
    expect(likeRes.status).toBe(200);
    expect(likeRes.body.likesCount).toBe(1);

    // Verify deduplication when adding an existing item
    const dupItemRes = await request(app)
      .post(`/api/lists/${createRes.body.list.slug}/items`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ albumId: importedKobId });
    expect(dupItemRes.status).toBe(200);
    expect(dupItemRes.body.added).toBe(false);
    expect(dupItemRes.body.alreadyExists).toBe(true);

    // Add a new list with 1 item and append the second item via POST /:slug/items
    const shortListRes = await request(app)
      .post('/api/lists')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Quick Queue',
        items: [{ albumId: importedKobId, note: '' }],
      });
    expect(shortListRes.status).toBe(201);

    const addItemRes = await request(app)
      .post(`/api/lists/${shortListRes.body.list.slug}/items`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ albumId: importedRamId, note: 'Track: Instant Crush' });
    expect(addItemRes.status).toBe(200);
    expect(addItemRes.body.added).toBe(true);
    expect(addItemRes.body.alreadyExists).toBe(false);
    expect(addItemRes.body.list.items).toHaveLength(2);
    expect(addItemRes.body.list.items[1].note).toBe('Track: Instant Crush');
  });

  it('7. Computes user-only MongoDB Bayesian Charts, Global Top 50 Songs, Song Import, and Taste-Match %', async () => {
    const chartRes = await request(app).get('/api/charts');
    expect(chartRes.status).toBe(200);
    expect(chartRes.body.items).toHaveLength(2);
    expect(chartRes.body.formula.m).toBe(3);

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('most-played/50/songs.json')) {
        return new Response(
          JSON.stringify({
            feed: {
              updated: '2026-11-29T12:00:00Z',
              results: [
                {
                  id: '777888999',
                  name: 'Midnight Groove',
                  artistName: 'Neon Skyline',
                  releaseDate: '2026-10-15',
                  artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/TopSong/100x100bb.jpg',
                  genres: [{ name: 'Pop' }],
                  url: 'https://music.apple.com/us/album/midnight-groove/777888000?i=777888999',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('lookup?id=777888999')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                wrapperType: 'track',
                kind: 'song',
                trackId: 777888999,
                trackName: 'Midnight Groove',
                artistName: 'Neon Skyline',
                collectionName: 'After Hours',
                trackTimeMillis: 205000,
                trackViewUrl: 'https://music.apple.com/us/album/midnight-groove/777888000?i=777888999',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/TopSong/100x100bb.jpg',
                primaryGenreName: 'Pop',
                releaseDate: '2026-10-15T07:00:00Z',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not mocked', { status: 404 });
    });

    try {
      clearGlobalTop50Cache();
      const top50Res = await request(app).get('/api/charts/global-50');
      expect(top50Res.status).toBe(200);
      expect(top50Res.body.items).toHaveLength(1);
      expect(top50Res.body.items[0].title).toBe('Midnight Groove');

      const india50Res = await request(app).get('/api/charts/india-50');
      expect(india50Res.status).toBe(200);
      expect(india50Res.body.items).toHaveLength(1);
      expect(india50Res.body.source).toBe('India Top 50 Songs');

      const songImportRes = await request(app)
        .post('/api/metadata/import-song')
        .send({ trackId: '777888999' });
      expect(songImportRes.status).toBe(201);
      expect(songImportRes.body.album.releaseType).toBe('song');
      expect(songImportRes.body.album.appleMusicUrl).toContain('music.apple.com');
    } finally {
      clearGlobalTop50Cache();
      fetchSpy.mockRestore();
    }

    const matchRes = await request(app).get(
      '/api/users/alex_crates/taste-match?against=maya_vinyl'
    );
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.match.sharedAlbumsCount).toBe(2);
    expect(matchRes.body.match.percentage).toBeGreaterThan(70);

    // Verify user-scoped Catalog (?mine=true) returns only signed-in user's rated releases
    const guestMineRes = await request(app).get('/api/albums?mine=true');
    expect(guestMineRes.status).toBe(200);
    expect(guestMineRes.body.items).toHaveLength(0);

    const userMineRes = await request(app)
      .get('/api/albums?mine=true')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userMineRes.status).toBe(200);
    expect(userMineRes.body.items).toHaveLength(2);
    expect(userMineRes.body.items[0].viewerRating).toBe(4.5);

    const recFetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('itunes.apple.com/search')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                wrapperType: 'collection',
                collectionId: 556677,
                collectionName: 'A Love Supreme',
                artistName: 'John Coltrane',
                releaseDate: '1965-02-01T07:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Jazz2/100x100bb.jpg',
                trackCount: 4,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not mocked', { status: 404 });
    });

    try {
      const recRes = await request(app)
        .get('/api/albums/discover/recommendations')
        .set('Authorization', `Bearer ${userToken}`);
      expect(recRes.status).toBe(200);
      expect(recRes.body.personalized).toBe(true);
      expect(recRes.body.basedOnGenres.length).toBeGreaterThan(0);
      expect(recRes.body.items.length).toBeGreaterThan(0);
      expect(typeof recRes.body.nextOffset).toBe('number');
    } finally {
      recFetchSpy.mockRestore();
    }
  });

  it('8. Spaces same-album tracks >=3 positions apart and scopes Community (?following=true) to followed users', async () => {
    const sample = [
      { provider: 'deezer' as const, resultType: 'song' as const, externalId: '1', title: 'Track A1', artist: 'Band A', releaseYear: 2024, coverImageUrl: 'https://cdn/coverA.jpg', trackCount: 1 },
      { provider: 'deezer' as const, resultType: 'song' as const, externalId: '2', title: 'Track A2', artist: 'Band A', releaseYear: 2024, coverImageUrl: 'https://cdn/coverA.jpg', trackCount: 1 },
      { provider: 'deezer' as const, resultType: 'song' as const, externalId: '3', title: 'Track B1', artist: 'Band B', releaseYear: 2024, coverImageUrl: 'https://cdn/coverB.jpg', trackCount: 1 },
      { provider: 'deezer' as const, resultType: 'song' as const, externalId: '4', title: 'Track C1', artist: 'Band C', releaseYear: 2024, coverImageUrl: 'https://cdn/coverC.jpg', trackCount: 1 },
      { provider: 'deezer' as const, resultType: 'song' as const, externalId: '5', title: 'Track D1', artist: 'Band D', releaseYear: 2024, coverImageUrl: 'https://cdn/coverD.jpg', trackCount: 1 },
      { provider: 'deezer' as const, resultType: 'song' as const, externalId: '6', title: 'Track E1', artist: 'Band E', releaseYear: 2024, coverImageUrl: 'https://cdn/coverE.jpg', trackCount: 1 },
    ];
    const spaced = spreadSameAlbumAndArtist(sample, 3);
    const idxA1 = spaced.findIndex((i) => i.externalId === '1');
    const idxA2 = spaced.findIndex((i) => i.externalId === '2');
    expect(Math.abs(idxA2 - idxA1)).toBeGreaterThanOrEqual(4);

    // Before following anyone, ?following=true returns 0 users
    const beforeFollow = await request(app)
      .get('/api/users?following=true')
      .set('Authorization', `Bearer ${userToken}`);
    expect(beforeFollow.status).toBe(200);
    expect(beforeFollow.body.items).toHaveLength(0);

    // Follow alex_crates, then ?following=true returns alex_crates
    const followRes = await request(app)
      .post('/api/users/alex_crates/follow')
      .set('Authorization', `Bearer ${userToken}`);
    expect(followRes.status).toBe(200);
    expect(followRes.body.following).toBe(true);

    const afterFollow = await request(app)
      .get('/api/users?following=true')
      .set('Authorization', `Bearer ${userToken}`);
    expect(afterFollow.status).toBe(200);
    expect(afterFollow.body.items).toHaveLength(1);
    expect(afterFollow.body.items[0].username).toBe('alex_crates');
    expect(afterFollow.body.items[0].isFollowing).toBe(true);
  });

  it('9. Classifies regional Indian soundtracks accurately and returns related-artist music via GET /api/albums/:slug/related', async () => {
    const kgfGenres = mapToCanonicalGenres(['Kannada', 'Original Soundtrack']);
    expect(kgfGenres.genres).toContain('Bollywood');
    expect(kgfGenres.genres).toContain('Soundtrack');
    expect(kgfGenres.genres).not.toContain('Indie Rock');

    const relatedSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('api.deezer.com/search/artist')) {
        return new Response(
          JSON.stringify({
            data: [{ id: 389540, name: 'Daft Punk' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.deezer.com/artist/389540/related')) {
        return new Response(
          JSON.stringify({
            data: [
              { id: 101, name: 'Basement' },
              { id: 102, name: 'Whirr' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.deezer.com/artist/101/top')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 9001,
                title: 'Covet',
                duration: 229,
                link: 'https://www.deezer.com/track/9001',
                artist: { name: 'Basement' },
                album: { cover_big: 'https://cdn.deezer.test/basement.jpg' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.deezer.com/artist/102/top')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 9002,
                title: 'Leave',
                duration: 204,
                link: 'https://www.deezer.com/track/9002',
                artist: { name: 'Whirr' },
                album: { cover_big: 'https://cdn.deezer.test/whirr.jpg' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not mocked', { status: 404 });
    });

    try {
      const res = await request(app).get(`/api/albums/${importedRamSlug}/related`);
      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThanOrEqual(2);
      const artists = res.body.items.map((item: { artist: string }) => item.artist);
      expect(artists).toContain('Basement');
      expect(artists).toContain('Whirr');
    } finally {
      relatedSpy.mockRestore();
    }
  });

  it('10. Scopes Discover Recent Reviews (/api/albums/spotlight/home) strictly to followed users', async () => {
    const guestSpot = await request(app).get('/api/albums/spotlight/home');
    expect(guestSpot.status).toBe(200);
    expect(guestSpot.body.recentReviews).toHaveLength(0);

    const peerSpot = await request(app)
      .get('/api/albums/spotlight/home')
      .set('Authorization', `Bearer ${secondUserToken}`);
    expect(peerSpot.status).toBe(200);
    expect(peerSpot.body.recentReviews).toHaveLength(0);

    const followerSpot = await request(app)
      .get('/api/albums/spotlight/home')
      .set('Authorization', `Bearer ${userToken}`);
    expect(followerSpot.status).toBe(200);
    expect(followerSpot.body.recentReviews).toHaveLength(1);
    expect(followerSpot.body.recentReviews[0].user.username).toBe('alex_crates');
  });

  it('11. Supports Search by Artist (GET /api/metadata/search?type=artist) using attribute=artistTerm and filters unrelated artists', async () => {
    const requestedUrls: string[] = [];
    const artistSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);
      if (url.includes('entity=album') && url.includes('attribute=artistTerm')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                wrapperType: 'collection',
                collectionId: 4001,
                collectionName: 'Discovery',
                artistName: 'Daft Punk',
                releaseDate: '2001-03-13T08:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Discovery/100x100bb.jpg',
                trackCount: 14,
              },
              {
                wrapperType: 'collection',
                collectionId: 4002,
                collectionName: 'Daft Punk - Single',
                artistName: 'Steven Alesso',
                releaseDate: '2020-01-01T08:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Other/100x100bb.jpg',
                trackCount: 1,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('entity=song') && url.includes('attribute=artistTerm')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                wrapperType: 'track',
                kind: 'song',
                trackId: 5001,
                trackName: 'One More Time',
                artistName: 'Daft Punk',
                trackTimeMillis: 320000,
                releaseDate: '2001-03-13T08:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/OMT/100x100bb.jpg',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('entity=album')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                wrapperType: 'collection',
                collectionId: 4003,
                collectionName: 'Daft - Single',
                artistName: 'Husky Loops',
                releaseDate: '2018-01-01T08:00:00Z',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Husky/100x100bb.jpg',
                trackCount: 1,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('entity=song')) {
        return new Response(JSON.stringify({ results: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('Not mocked', { status: 404 });
    });

    try {
      const res = await request(app).get('/api/metadata/search?q=Daft+Punk&type=artist');
      expect(res.status).toBe(200);
      expect(requestedUrls.some((u) => u.includes('attribute=artistTerm'))).toBe(true);
      expect(res.body.items.length).toBeGreaterThanOrEqual(2);
      expect(res.body.items.every((i: { artist: string }) => i.artist === 'Daft Punk')).toBe(
        true
      );
      expect(
        res.body.items.some((i: { artist: string }) => i.artist === 'Steven Alesso')
      ).toBe(false);

      const unifiedRes = await request(app).get('/api/metadata/search?q=Daft+Punk');
      expect(unifiedRes.status).toBe(200);
      expect(unifiedRes.body.items.length).toBeGreaterThanOrEqual(2);
      expect(unifiedRes.body.items[0].artist).toBe('Daft Punk');
      expect(
        unifiedRes.body.items.some((i: { title: string }) => i.title === 'One More Time')
      ).toBe(true);
    } finally {
      artistSpy.mockRestore();
    }
  });

  it('12. Personalizes Your Next Listen (/api/albums/discover/recommendations) from positive reviews via related artists and excludes low-rated music', async () => {
    const recSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('api.deezer.com/search/artist') && url.includes('Miles')) {
        return new Response(
          JSON.stringify({ data: [{ id: 201, name: 'Miles Davis' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.deezer.com/search/artist') && url.includes('Daft')) {
        return new Response(
          JSON.stringify({ data: [{ id: 202, name: 'Daft Punk' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.deezer.com/artist/201/related')) {
        return new Response(
          JSON.stringify({ data: [{ id: 301, name: 'John Coltrane' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.deezer.com/artist/202/related')) {
        return new Response(
          JSON.stringify({ data: [{ id: 302, name: 'Justice' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.deezer.com/artist/301/top')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 7001,
                title: 'Naima',
                duration: 261,
                artist: { name: 'John Coltrane' },
                album: { cover_big: 'https://cdn.deezer.test/coltrane.jpg' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.deezer.com/artist/302/top')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 7002,
                title: 'D.A.N.C.E.',
                duration: 242,
                artist: { name: 'Justice' },
                album: { cover_big: 'https://cdn.deezer.test/justice.jpg' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not mocked', { status: 404 });
    });

    try {
      const res = await request(app)
        .get('/api/albums/discover/recommendations?refresh=true')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(200);
      expect(res.body.personalized).toBe(true);
      expect(res.body.basedOnArtists).toEqual(
        expect.arrayContaining(['Miles Davis', 'Daft Punk'])
      );
      const artists = res.body.items.map((i: { artist: string }) => i.artist);
      expect(artists).toContain('John Coltrane');
      expect(artists).toContain('Justice');
      expect(artists).not.toContain('Miles Davis');
      expect(artists).not.toContain('Daft Punk');
    } finally {
      recSpy.mockRestore();
    }
  });

  it('13. Computes filtered data analytics across genre, scope, release type, and rating filters', async () => {
    const communityRes = await request(app)
      .get('/api/charts/analytics?scope=community')
      .set('Authorization', `Bearer ${userToken}`);
    expect(communityRes.status).toBe(200);
    expect(communityRes.body.kpis.totalReviews).toBeGreaterThanOrEqual(4);
    expect(communityRes.body.kpis.uniqueReleases).toBeGreaterThanOrEqual(2);
    expect(communityRes.body.ratingHistogram).toHaveLength(10);
    expect(communityRes.body.genreBreakdown.length).toBeGreaterThan(0);

    const jazzMineRes = await request(app)
      .get('/api/charts/analytics?scope=mine&genre=Jazz&minRating=4')
      .set('Authorization', `Bearer ${userToken}`);
    expect(jazzMineRes.status).toBe(200);
    expect(jazzMineRes.body.filters.scope).toBe('mine');
    expect(jazzMineRes.body.filters.genre).toBe('Jazz');
    expect(jazzMineRes.body.kpis.totalReviews).toBeGreaterThanOrEqual(1);
    expect(jazzMineRes.body.kpis.avgRating).toBeGreaterThanOrEqual(4);
    expect(jazzMineRes.body.topReleases[0].title).toBe('Kind of Blue');
  });

  it('14. Serves data-grounded Trackd AI Assistant chat and filtered analytics insights (local fallback + Gemini mode)', async () => {
    const prevGeminiKey = process.env.GEMINI_API_KEY;
    const prevGoogleKey = process.env.GOOGLE_API_KEY;
    const prevOpenAiKey = process.env.OPENAI_API_KEY;
    process.env.GEMINI_API_KEY = '';
    process.env.GOOGLE_API_KEY = '';
    process.env.OPENAI_API_KEY = '';

    try {
      const unauthRes = await request(app)
        .post('/api/ai/chat')
        .send({ message: 'Recommend an album' });
      expect(unauthRes.status).toBe(401);

      const statusRes = await request(app)
        .get('/api/ai/status')
        .set('Authorization', `Bearer ${userToken}`);
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.provider).toBe('local-engine');

      const analyzeRes = await request(app)
        .post('/api/ai/analyze')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ filters: { genre: 'Jazz', scope: 'community' } });
      expect(analyzeRes.status).toBe(200);
      expect(analyzeRes.body.activeFilterLabel).toContain('Jazz');
      expect(analyzeRes.body.summary).toContain('Kind of Blue');
      expect(analyzeRes.body.insights.length).toBeGreaterThanOrEqual(2);
      expect(analyzeRes.body.citedAlbums.length).toBeGreaterThanOrEqual(1);

      const tasteChatRes = await request(app)
        .post('/api/ai/chat')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          message: 'Am I a harsh or generous rater? Summarize my taste profile.',
          filters: { genre: 'Jazz', scope: 'community' },
        });
      expect(tasteChatRes.status).toBe(200);
      expect(tasteChatRes.body.mode).toBe('local-engine');
      expect(tasteChatRes.body.reply).toContain('Kind of Blue');
      expect(tasteChatRes.body.dataGrounded.userTotalRated).toBeGreaterThanOrEqual(2);

      const kindredChatRes = await request(app)
        .post('/api/ai/chat')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ message: 'Who has the closest Taste-Match to me?' });
      expect(kindredChatRes.status).toBe(200);
      expect(kindredChatRes.body.reply).toContain('Taste-Match');

      const peerRatingsChatRes = await request(app)
        .post('/api/ai/chat')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ message: 'show alexs ratings' });
      expect(peerRatingsChatRes.status).toBe(200);
      expect(peerRatingsChatRes.body.reply).toContain('Alex Rivera');
      expect(peerRatingsChatRes.body.reply).toContain('Kind of Blue');
      expect(peerRatingsChatRes.body.reply).not.toContain('@maya_vinyl');
      expect(peerRatingsChatRes.body.citedAlbums[0].reason).toContain('@alex_crates');
    } finally {
      if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGeminiKey;
      if (prevGoogleKey === undefined) delete process.env.GOOGLE_API_KEY;
      else process.env.GOOGLE_API_KEY = prevGoogleKey;
      if (prevOpenAiKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevOpenAiKey;
    }

    // Verify Gemini LLM mode (x-goog-api-key header, model fallback, and structured JSON analyze)
    const savedGeminiKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    const seenHeaders: string[] = [];
    const seenUrls: string[] = [];
    const geminiSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      seenUrls.push(url);
      const headers = new Headers(init?.headers);
      seenHeaders.push(headers.get('x-goog-api-key') || '');

      // Simulate 429 rate-limit on gemini-3-flash-preview to verify automatic fallback to gemini-3.1-flash-lite
      if (url.includes('models/gemini-3-flash-preview:generateContent')) {
        return new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.includes('models/gemini-3.1-flash-lite:generateContent')) {
        const bodyJson = JSON.parse(String(init?.body || '{}'));
        const isJsonMode = bodyJson?.generationConfig?.responseMimeType === 'application/json';
        const replyText = isJsonMode
          ? JSON.stringify({
              summary:
                'Gemini Analysis: Kind of Blue leads the Jazz cohort at 4.75★, outperforming the community baseline.',
              insights: [
                {
                  title: 'Jazz Outperformance',
                  detail: 'Kind of Blue drives strong listener consensus at 4.75★.',
                  metric: '4.75★ avg',
                  tone: 'positive',
                },
                {
                  title: 'High Positive Share',
                  detail: '100% of filtered Jazz ratings are 4.0★ or higher.',
                  metric: '100% ≥ 4★',
                  tone: 'highlight',
                },
              ],
              suggestedFollowUps: ['Which Jazz album should I rate next?'],
            })
          : 'Your Jazz filter is led by Kind of Blue at 4.75★, well above the community mean.';

        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: replyText }],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not mocked', { status: 404 });
    });

    try {
      const geminiStatusRes = await request(app)
        .get('/api/ai/status')
        .set('Authorization', `Bearer ${userToken}`);
      expect(geminiStatusRes.status).toBe(200);
      expect(geminiStatusRes.body.provider).toBe('gemini');
      expect(geminiStatusRes.body.llmConfigured).toBe(true);

      const geminiChatRes = await request(app)
        .post('/api/ai/chat')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          message: 'Summarize the active Jazz filter',
          filters: { genre: 'Jazz', scope: 'community' },
        });
      expect(geminiChatRes.status).toBe(200);
      expect(geminiChatRes.body.mode).toBe('gemini');
      expect(geminiChatRes.body.model).toBe('gemini-3.1-flash-lite');
      expect(geminiChatRes.body.reply).toContain('Kind of Blue');

      const geminiAnalyzeRes = await request(app)
        .post('/api/ai/analyze')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ filters: { genre: 'Jazz', scope: 'community' } });
      expect(geminiAnalyzeRes.status).toBe(200);
      expect(geminiAnalyzeRes.body.mode).toBe('gemini');
      expect(geminiAnalyzeRes.body.model).toBe('gemini-3.1-flash-lite');
      expect(geminiAnalyzeRes.body.summary).toContain('Gemini Analysis');
      expect(geminiAnalyzeRes.body.insights[0].title).toBe('Jazz Outperformance');
      expect(geminiAnalyzeRes.body.suggestedFollowUps[0]).toContain('Jazz');

      // Security check: API key passed via x-goog-api-key header, never in URL query string
      expect(seenHeaders.every((h) => h === 'test-gemini-key')).toBe(true);
      expect(seenUrls.every((u) => !u.includes('test-gemini-key'))).toBe(true);
    } finally {
      if (savedGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = savedGeminiKey;
      geminiSpy.mockRestore();
    }
  });
});
