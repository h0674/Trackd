export type UserRole = 'user' | 'critic' | 'moderator';

export type CoverMotif =
  | 'bauhaus'
  | 'concentric'
  | 'swiss-grid'
  | 'duotone-wave'
  | 'brutalist-type'
  | 'vinyl-label'
  | 'prism-split'
  | 'archival-frame'
  | 'waveform-bars'
  | 'nocturnal-gradient';

export type ListenFormat = 'Digital' | 'Vinyl' | 'CD' | 'Cassette' | 'Live';

export interface CoverArt {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  motif: CoverMotif;
  labelCode: string;
}

export interface TrackItem {
  number: number;
  title: string;
  duration: string;
  isHighlight: boolean;
  previewUrl?: string;
}

export interface HistogramBucket {
  rating: number;
  all: number;
  critics: number;
  audience: number;
}

export interface AlbumStats {
  criticScore: number | null;
  criticAvgStars: number | null;
  criticCount: number;
  audienceScore: number | null;
  audienceAvgStars: number | null;
  audienceCount: number;
  overallAvgStars: number | null;
  totalRatings: number;
  scoreSpread: number | null;
  histogram: HistogramBucket[];
}

export interface AlbumSummary {
  _id: string;
  slug: string;
  title: string;
  artist: string;
  releaseYear: number;
  label?: string;
  runtimeMinutes?: number;
  genres: string[];
  secondaryGenres?: string[];
  description?: string;
  tracklist?: TrackItem[];
  coverArt: CoverArt;
  coverImageUrl?: string;
  spotifyId?: string;
  spotifyUrl?: string;
  externalSource?: 'spotify' | 'itunes' | 'seed' | 'community';
  stats: AlbumStats;
}

export interface UserSummary {
  _id: string;
  username: string;
  displayName: string;
  bio?: string;
  role: UserRole;
  criticPublication?: string;
  avatarColor: string;
  topFourAlbums?: AlbumSummary[];
  followersCount?: number;
  followingCount?: number;
  ratingsCount?: number;
  isFollowing?: boolean;
}

export interface ReviewItem {
  _id: string;
  user: UserSummary;
  album: AlbumSummary;
  rating: number;
  reviewText: string;
  favoriteTrack?: string;
  authorRoleSnapshot: UserRole;
  likesCount: number;
  likedByViewer?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DiaryItem {
  _id: string;
  user: string;
  album: AlbumSummary;
  listenedOn: string;
  rating?: number;
  format: ListenFormat;
  isRelisten: boolean;
  notes: string;
  createdAt: string;
}

export interface AlbumListEntry {
  album: AlbumSummary;
  rank: number;
  note: string;
}

export interface AlbumListDoc {
  _id: string;
  slug: string;
  owner: UserSummary;
  title: string;
  description: string;
  isRanked: boolean;
  tags: string[];
  items: AlbumListEntry[];
  likesCount: number;
  likedByViewer?: boolean;
  createdAt: string;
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
  biggestAgreements: {
    albumId: string;
    slug: string;
    title: string;
    artist: string;
    releaseYear: number;
    coverArt: CoverArt;
    ratingA: number;
    ratingB: number;
    diff: number;
    avgRating: number;
  }[];
  biggestDisagreements: {
    albumId: string;
    slug: string;
    title: string;
    artist: string;
    releaseYear: number;
    coverArt: CoverArt;
    ratingA: number;
    ratingB: number;
    diff: number;
    avgRating: number;
  }[];
}

export interface SubmissionDoc {
  _id: string;
  submittedBy: UserSummary;
  title: string;
  artist: string;
  releaseYear: number;
  label: string;
  runtimeMinutes: number;
  genres: string[];
  secondaryGenres: string[];
  description: string;
  tracklist: TrackItem[];
  coverArt: CoverArt;
  coverImageUrl?: string;
  spotifyId?: string;
  spotifyUrl?: string;
  externalId?: string;
  externalSource?: 'spotify' | 'itunes' | 'community';
  submissionNotes: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: UserSummary;
  reviewerNote?: string;
  reviewedAt?: string;
  createdAlbumId?: { _id: string; slug: string; title: string; artist: string };
  createdAt: string;
}

export type MetadataProvider = 'spotify' | 'itunes';

export interface ExternalAlbumSearchItem {
  provider: MetadataProvider;
  externalId: string;
  title: string;
  artist: string;
  releaseYear: number;
  coverImageUrl: string;
  trackCount: number;
  spotifyId?: string;
  spotifyUrl?: string;
  existingSlug?: string;
  existingAlbumId?: string;
}

export interface ExternalAlbumDetail {
  provider: MetadataProvider;
  externalId: string;
  compositeExternalId: string;
  title: string;
  artist: string;
  releaseYear: number;
  label: string;
  runtimeMinutes: number;
  genres: string[];
  secondaryGenres: string[];
  description: string;
  tracklist: TrackItem[];
  coverArt: CoverArt;
  coverImageUrl: string;
  spotifyId?: string;
  spotifyUrl?: string;
}
