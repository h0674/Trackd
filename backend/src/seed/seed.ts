import { User } from '../models/User.js';
import { Album } from '../models/Album.js';
import { Review } from '../models/Review.js';
import { DiaryEntry } from '../models/DiaryEntry.js';
import { AlbumList } from '../models/AlbumList.js';
import { AlbumSubmission } from '../models/AlbumSubmission.js';
import { recomputeAllAlbumStats } from '../services/albumStats.service.js';

export interface SeedSummary {
  albumsCount: number;
  usersCount: number;
  reviewsCount: number;
  diaryCount: number;
  listsCount: number;
  submissionsCount: number;
}

/**
 * Resets or normalizes the database without creating any hardcoded profiles.
 */
export async function seedDatabase(forceReset = false): Promise<SeedSummary> {
  if (forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Album.deleteMany({}),
      Review.deleteMany({}),
      DiaryEntry.deleteMany({}),
      AlbumList.deleteMany({}),
      AlbumSubmission.deleteMany({}),
    ]);
  } else {
    await Promise.all([
      User.updateMany(
        { role: { $ne: 'user' } },
        { $set: { role: 'user' }, $unset: { criticPublication: '' } }
      ),
      Review.updateMany(
        { authorRoleSnapshot: { $ne: 'user' } },
        { $set: { authorRoleSnapshot: 'user' } }
      ),
    ]);
    await recomputeAllAlbumStats();
  }

  return {
    albumsCount: await Album.countDocuments(),
    usersCount: await User.countDocuments(),
    reviewsCount: await Review.countDocuments(),
    diaryCount: await DiaryEntry.countDocuments(),
    listsCount: await AlbumList.countDocuments(),
    submissionsCount: await AlbumSubmission.countDocuments(),
  };
}

export const seedDemoUsers = seedDatabase;
