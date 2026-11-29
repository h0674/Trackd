import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../app.js';
import { seedDemoUsers } from '../seed/seed.js';
import { Album } from '../models/Album.js';
import {
  clearGlobalTop50Cache,
  clearSpotifyTokenCache,
} from '../services/musicMetadata.service.js';

let mongod: MongoMemoryServer;
const app = createApp();

let userToken = '';
let secondUserToken = '';
let modToken = '';

let importedRamSlug = '';
let importedRamId = '';
let importedKobSlug = '';
let importedKobId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('trackd_test'));
  await seedDemoUsers(true);
  clearGlobalTop50Cache();
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

describe('Trackd Metadata-First Integration Suite', () => {
  it('1. Bootstraps cleanly with 0 hardcoded albums and 3 user/moderator accounts', async () => {
    const albumsRes = await request(app).get('/api/albums');
    expect(albumsRes.status).toBe(200);
    expect(albumsRes.body.total).toBe(0);
    expect(albumsRes.body.items).toHaveLength(0);

    const usersRes = await request(app).get('/api/users');
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.items).toHaveLength(3);
  });

  it('2. Authenticates Listener, Peer Listener, Moderator and enforces RBAC on /api/moderation', async () => {
    const loginUser = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'maya_vinyl', password: 'Password123!' });
    expect(loginUser.status).toBe(200);
    expect(loginUser.body.user.role).toBe('user');
    userToken = loginUser.body.token;

    const loginPeer = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'alex_crates', password: 'Password123!' });
    expect(loginPeer.status).toBe(200);
    expect(loginPeer.body.user.role).toBe('user');
    secondUserToken = loginPeer.body.token;

    const loginMod = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'admin', password: 'Password123!' });
    expect(loginMod.status).toBe(200);
    expect(loginMod.body.user.role).toBe('moderator');
    modToken = loginMod.body.token;

    const userModAttempt = await request(app)
      .get('/api/moderation/queue')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userModAttempt.status).toBe(403);

    const peerModAttempt = await request(app)
      .get('/api/moderation/queue')
      .set('Authorization', `Bearer ${secondUserToken}`);
    expect(peerModAttempt.status).toBe(403);

    const modQueue = await request(app)
      .get('/api/moderation/queue?status=pending')
      .set('Authorization', `Bearer ${modToken}`);
    expect(modQueue.status).toBe(200);
    expect(modQueue.body.items).toHaveLength(0);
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

  it('8. Handles rare manual Album Submission -> Moderator Approve & Reject, plus Role Management', async () => {
    const sub1 = await request(app)
      .post('/api/submissions')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Private Press Tape',
        artist: 'Rare Trio',
        releaseYear: 1995,
        label: 'Self-Released',
        runtimeMinutes: 38,
        genres: ['Jazz'],
        description: 'Limited cassette session not listed on streaming platforms.',
        tracklist: [{ number: 1, title: 'Side A', duration: '18:20', isHighlight: true }],
      });
    expect(sub1.status).toBe(201);

    const sub2 = await request(app)
      .post('/api/submissions')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Bootleg Duplicate',
        artist: 'Unknown',
        releaseYear: 2001,
        label: 'Boot',
        runtimeMinutes: 40,
        genres: ['Electronic'],
        description: 'Unofficial bootleg pressing.',
        tracklist: [{ number: 1, title: 'Track 1', duration: '4:00', isHighlight: false }],
      });
    expect(sub2.status).toBe(201);

    const approveRes = await request(app)
      .post(`/api/moderation/submissions/${sub1.body.submission._id}/approve`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ reviewerNote: 'Verified rare tape.' });
    expect(approveRes.status).toBe(200);
    expect(await Album.countDocuments()).toBe(4);

    const rejectRes = await request(app)
      .post(`/api/moderation/submissions/${sub2.body.submission._id}/reject`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ reviewerNote: 'Bootleg releases are not eligible.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.submission.status).toBe('rejected');

    const usersRes = await request(app)
      .get('/api/moderation/users?q=maya_vinyl')
      .set('Authorization', `Bearer ${modToken}`);
    const maya = usersRes.body.items[0];
    const promoteRes = await request(app)
      .patch(`/api/moderation/users/${maya._id}/role`)
      .set('Authorization', `Bearer ${modToken}`)
      .send({ role: 'moderator' });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.user.role).toBe('moderator');
  });
});
