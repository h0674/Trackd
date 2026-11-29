import bcrypt from 'bcryptjs';
import { User, type UserRole } from '../models/User.js';
import { Album } from '../models/Album.js';
import { Review } from '../models/Review.js';
import { DiaryEntry } from '../models/DiaryEntry.js';
import { AlbumList } from '../models/AlbumList.js';
import { AlbumSubmission } from '../models/AlbumSubmission.js';

interface DemoAccountSpec {
  username: string;
  email: string;
  displayName: string;
  role: UserRole;
  criticPublication?: string;
  bio: string;
  avatarColor: string;
}

const DEMO_ACCOUNTS: DemoAccountSpec[] = [
  {
    username: 'admin',
    email: 'admin@trackd.fm',
    displayName: 'Elena Rostova',
    role: 'moderator',
    bio: 'Catalog Moderator managing community album requests and Verified Critic credentials.',
    avatarColor: '#E5A93C',
  },
  {
    username: 'marcus_pitch',
    email: 'marcus@trackd.fm',
    displayName: 'Marcus Vance',
    role: 'critic',
    criticPublication: 'The Pitchline',
    bio: 'Verified Critic at The Pitchline.',
    avatarColor: '#E5A93C',
  },
  {
    username: 'maya_vinyl',
    email: 'maya@trackd.fm',
    displayName: 'Maya Chen',
    role: 'user',
    bio: 'Listener logging daily spins, rating albums, and curating lists.',
    avatarColor: '#34C77B',
  },
];

export interface SeedSummary {
  albumsCount: number;
  usersCount: number;
  reviewsCount: number;
  diaryCount: number;
  listsCount: number;
  submissionsCount: number;
}

export async function seedDemoUsers(forceReset = false): Promise<SeedSummary> {
  if (forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Album.deleteMany({}),
      Review.deleteMany({}),
      DiaryEntry.deleteMany({}),
      AlbumList.deleteMany({}),
      AlbumSubmission.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);
  let createdCount = 0;

  for (const spec of DEMO_ACCOUNTS) {
    const exists = await User.exists({ username: spec.username });
    if (!exists) {
      await User.create({
        username: spec.username,
        email: spec.email,
        passwordHash,
        displayName: spec.displayName,
        bio: spec.bio,
        role: spec.role,
        criticPublication: spec.criticPublication,
        avatarColor: spec.avatarColor,
        topFourAlbums: [],
      });
      createdCount += 1;
    }
  }

  const totalUsers = await User.countDocuments();
  return {
    albumsCount: await Album.countDocuments(),
    usersCount: createdCount > 0 ? createdCount : totalUsers,
    reviewsCount: await Review.countDocuments(),
    diaryCount: await DiaryEntry.countDocuments(),
    listsCount: await AlbumList.countDocuments(),
    submissionsCount: await AlbumSubmission.countDocuments(),
  };
}

export const seedDatabase = seedDemoUsers;
