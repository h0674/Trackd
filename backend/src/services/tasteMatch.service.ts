import mongoose, { Types } from 'mongoose';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';

export interface SharedAlbumComparison {
  albumId: string;
  slug: string;
  title: string;
  artist: string;
  releaseYear: number;
  coverArt: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    motif: string;
    labelCode: string;
  };
  coverImageUrl?: string;
  ratingA: number;
  ratingB: number;
  diff: number;
  avgRating: number;
}

export interface TasteMatchResult {
  percentage: number;
  tier: string;
  confidence: 'Low' | 'Moderate' | 'High';
  sharedAlbumsCount: number;
  albumAgreementPct: number | null;
  genreOverlapPct: number;
  sharedGenres: string[];
  userATotals: number;
  userBTotals: number;
  biggestAgreements: SharedAlbumComparison[];
  biggestDisagreements: SharedAlbumComparison[];
}

export interface KindredListenerItem {
  user: {
    _id: string;
    username: string;
    displayName: string;
    role: string;
    criticPublication?: string;
    avatarColor: string;
  };
  percentage: number;
  sharedAlbumsCount: number;
  tier: string;
}

function getTier(pct: number, sharedCount: number): string {
  if (sharedCount === 0) return 'Uncharted';
  if (pct >= 88) return 'Sonic Soulmates';
  if (pct >= 75) return 'Kindred Crate-Diggers';
  if (pct >= 60) return 'Aligned Ears';
  if (pct >= 45) return 'Friendly Sparring';
  return 'Opposite Turntables';
}

function getConfidence(sharedCount: number): 'Low' | 'Moderate' | 'High' {
  if (sharedCount >= 8) return 'High';
  if (sharedCount >= 3) return 'Moderate';
  return 'Low';
}

export async function computeTasteMatch(
  userAId: Types.ObjectId | string,
  userBId: Types.ObjectId | string
): Promise<TasteMatchResult> {
  const idA =
    typeof userAId === 'string' ? new mongoose.Types.ObjectId(userAId) : userAId;
  const idB =
    typeof userBId === 'string' ? new mongoose.Types.ObjectId(userBId) : userBId;

  const [agg] = await Review.aggregate<{
    sharedAlbums: SharedAlbumComparison[];
    genreDot: {
      dotProduct: number;
      normASq: number;
      normBSq: number;
      sharedGenres: string[];
    }[];
    totals: { _id: Types.ObjectId; count: number }[];
  }>([
    { $match: { user: { $in: [idA, idB] } } },
    {
      $facet: {
        sharedAlbums: [
          {
            $group: {
              _id: '$album',
              ratingA: {
                $max: { $cond: [{ $eq: ['$user', idA] }, '$rating', null] },
              },
              ratingB: {
                $max: { $cond: [{ $eq: ['$user', idB] }, '$rating', null] },
              },
            },
          },
          {
            $match: {
              ratingA: { $ne: null },
              ratingB: { $ne: null },
            },
          },
          {
            $lookup: {
              from: 'albums',
              localField: '_id',
              foreignField: '_id',
              as: 'albumDoc',
            },
          },
          { $unwind: '$albumDoc' },
          {
            $addFields: {
              diff: { $abs: { $subtract: ['$ratingA', '$ratingB'] } },
              avgRating: { $divide: [{ $add: ['$ratingA', '$ratingB'] }, 2] },
            },
          },
          {
            $project: {
              _id: 0,
              albumId: { $toString: '$_id' },
              slug: '$albumDoc.slug',
              title: '$albumDoc.title',
              artist: '$albumDoc.artist',
              releaseYear: '$albumDoc.releaseYear',
              coverArt: '$albumDoc.coverArt',
              coverImageUrl: '$albumDoc.coverImageUrl',
              ratingA: 1,
              ratingB: 1,
              diff: { $round: ['$diff', 2] },
              avgRating: { $round: ['$avgRating', 2] },
            },
          },
        ],
        genreDot: [
          { $match: { rating: { $gte: 3.5 } } },
          {
            $lookup: {
              from: 'albums',
              localField: 'album',
              foreignField: '_id',
              as: 'albumDoc',
            },
          },
          { $unwind: '$albumDoc' },
          { $unwind: '$albumDoc.genres' },
          {
            $group: {
              _id: '$albumDoc.genres',
              weightA: {
                $sum: { $cond: [{ $eq: ['$user', idA] }, '$rating', 0] },
              },
              weightB: {
                $sum: { $cond: [{ $eq: ['$user', idB] }, '$rating', 0] },
              },
            },
          },
          {
            $group: {
              _id: null,
              dotProduct: {
                $sum: { $multiply: ['$weightA', '$weightB'] },
              },
              normASq: {
                $sum: { $multiply: ['$weightA', '$weightA'] },
              },
              normBSq: {
                $sum: { $multiply: ['$weightB', '$weightB'] },
              },
              sharedGenres: {
                $push: {
                  $cond: [
                    {
                      $and: [
                        { $gt: ['$weightA', 0] },
                        { $gt: ['$weightB', 0] },
                      ],
                    },
                    '$_id',
                    '$$REMOVE',
                  ],
                },
              },
            },
          },
        ],
        totals: [{ $group: { _id: '$user', count: { $sum: 1 } } }],
      },
    },
  ]);

  const shared = agg?.sharedAlbums ?? [];
  const sharedCount = shared.length;

  const albumSimilarity =
    sharedCount > 0
      ? shared.reduce((acc, item) => acc + (1 - item.diff / 4.5), 0) / sharedCount
      : 0;

  const gRow = agg?.genreDot?.[0];
  let genreCosine = 0;
  if (gRow && gRow.normASq > 0 && gRow.normBSq > 0) {
    genreCosine = gRow.dotProduct / (Math.sqrt(gRow.normASq) * Math.sqrt(gRow.normBSq));
  }

  const alpha = sharedCount / (sharedCount + 3);
  const blended =
    sharedCount === 0 && genreCosine === 0
      ? 0
      : alpha * albumSimilarity + (1 - alpha) * genreCosine;

  const percentage = Math.max(0, Math.min(100, Math.round(blended * 100)));

  const sortedByAgreement = [...shared].sort(
    (a, b) => a.diff - b.diff || b.avgRating - a.avgRating
  );
  const sortedByDisagreement = [...shared]
    .filter((a) => a.diff > 0)
    .sort((a, b) => b.diff - a.diff || a.title.localeCompare(b.title));

  const totalsMap = new Map(
    (agg?.totals ?? []).map((t) => [t._id.toString(), t.count])
  );

  return {
    percentage,
    tier: getTier(percentage, sharedCount || (gRow?.sharedGenres?.length ?? 0)),
    confidence: getConfidence(sharedCount),
    sharedAlbumsCount: sharedCount,
    albumAgreementPct:
      sharedCount > 0 ? Math.round(albumSimilarity * 100) : null,
    genreOverlapPct: Math.round(genreCosine * 100),
    sharedGenres: gRow?.sharedGenres ?? [],
    userATotals: totalsMap.get(idA.toString()) ?? 0,
    userBTotals: totalsMap.get(idB.toString()) ?? 0,
    biggestAgreements: sortedByAgreement.slice(0, 3),
    biggestDisagreements: sortedByDisagreement.slice(0, 3),
  };
}

export async function getKindredListeners(
  currentUserId: Types.ObjectId | string,
  limit = 8
): Promise<KindredListenerItem[]> {
  const viewerId =
    typeof currentUserId === 'string'
      ? new mongoose.Types.ObjectId(currentUserId)
      : currentUserId;

  // Fetch viewer ratings map via aggregation & compare against all other users in a single MongoDB pipeline
  const viewerReviews = await Review.find(
    { user: viewerId },
    { album: 1, rating: 1 }
  ).lean();

  if (viewerReviews.length === 0) {
    const others = await User.find(
      { _id: { $ne: viewerId } },
      { username: 1, displayName: 1, role: 1, criticPublication: 1, avatarColor: 1 }
    )
      .limit(limit)
      .lean();
    return others.map((u) => ({
      user: {
        _id: u._id.toString(),
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        criticPublication: u.criticPublication,
        avatarColor: u.avatarColor,
      },
      percentage: 0,
      sharedAlbumsCount: 0,
      tier: 'Uncharted',
    }));
  }

  const albumIds = viewerReviews.map((r) => r.album);
  const switchBranches = viewerReviews.map((r) => ({
    case: { $eq: ['$album', r.album] },
    then: r.rating,
  }));

  const peers = await Review.aggregate<{
    _id: Types.ObjectId;
    sharedAlbumsCount: number;
    avgSimilarity: number;
    userDoc: {
      _id: Types.ObjectId;
      username: string;
      displayName: string;
      role: string;
      criticPublication?: string;
      avatarColor: string;
    };
  }>([
    {
      $match: {
        user: { $ne: viewerId },
        album: { $in: albumIds },
      },
    },
    {
      $addFields: {
        viewerRating: {
          $switch: {
            branches: switchBranches,
            default: null,
          },
        },
      },
    },
    { $match: { viewerRating: { $ne: null } } },
    {
      $addFields: {
        pairSimilarity: {
          $subtract: [
            1,
            {
              $divide: [
                { $abs: { $subtract: ['$rating', '$viewerRating'] } },
                4.5,
              ],
            },
          ],
        },
      },
    },
    {
      $group: {
        _id: '$user',
        sharedAlbumsCount: { $sum: 1 },
        avgSimilarity: { $avg: '$pairSimilarity' },
      },
    },
    {
      $addFields: {
        weightedMatch: {
          $multiply: [
            '$avgSimilarity',
            {
              $divide: [
                '$sharedAlbumsCount',
                { $add: ['$sharedAlbumsCount', 2] },
              ],
            },
          ],
        },
      },
    },
    { $sort: { weightedMatch: -1, sharedAlbumsCount: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'userDoc',
      },
    },
    { $unwind: '$userDoc' },
  ]);

  return peers.map((p) => {
    const pct = Math.max(0, Math.min(100, Math.round(p.avgSimilarity * 100)));
    return {
      user: {
        _id: p.userDoc._id.toString(),
        username: p.userDoc.username,
        displayName: p.userDoc.displayName,
        role: p.userDoc.role,
        criticPublication: p.userDoc.criticPublication,
        avatarColor: p.userDoc.avatarColor,
      },
      percentage: pct,
      sharedAlbumsCount: p.sharedAlbumsCount,
      tier: getTier(pct, p.sharedAlbumsCount),
    };
  });
}
