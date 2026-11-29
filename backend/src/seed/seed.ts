import bcrypt from 'bcryptjs';
import { User, type UserRole } from '../models/User.js';
import { Album } from '../models/Album.js';
import { Review } from '../models/Review.js';
import { DiaryEntry } from '../models/DiaryEntry.js';
import { AlbumList } from '../models/AlbumList.js';
import { AlbumSubmission } from '../models/AlbumSubmission.js';
import { recomputeAllAlbumStats } from '../services/albumStats.service.js';

interface DemoAccountSpec {
  username: string;
  email: string;
  displayName: string;
  role: UserRole;
  bio: string;
  avatarColor: string;
}

const DEMO_ACCOUNTS: DemoAccountSpec[] = [
  {
    username: 'admin',
    email: 'admin@trackd.fm',
    displayName: 'Elena Rostova',
    role: 'moderator',
    bio: 'Catalog Moderator keeping Trackd releases and metadata sharp.',
    avatarColor: '#F5B82E',
  },
  {
    username: 'alex_crates',
    email: 'alex@trackd.fm',
    displayName: 'Alex Rivera',
    role: 'user',
    bio: 'Listener rating new drops, synth-pop, and late-night records.',
    avatarColor: '#FF3D5A',
  },
  {
    username: 'maya_vinyl',
    email: 'maya@trackd.fm',
    displayName: 'Maya Chen',
    role: 'user',
    bio: 'Listener logging daily spins, rating songs & albums, and curating lists.',
    avatarColor: '#38E08D',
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

  // Migrate any legacy critic accounts from prior runs into standard user accounts
  await Promise.all([
    User.updateMany(
      { role: { $nin: ['user', 'moderator'] } },
      { $set: { role: 'user' }, $unset: { criticPublication: '' } }
    ),
    Review.updateMany(
      { authorRoleSnapshot: { $nin: ['user', 'moderator'] } },
      { $set: { authorRoleSnapshot: 'user' } }
    ),
  ]);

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
        avatarColor: spec.avatarColor,
        topFourAlbums: [],
      });
      createdCount += 1;
    }
  }

  if (!forceReset) {
    await recomputeAllAlbumStats();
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
