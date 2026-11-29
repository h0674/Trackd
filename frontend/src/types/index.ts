export type UserRole = 'user' | 'moderator';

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
}

export interface AlbumStats {
  userScore: number | null;
  audienceScore?: number | null;
  overallAvgStars: number | null;
  totalRatings: number;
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
  releaseType?: 'album' | 'song';
  genres: string[];
  secondaryGenres?: string[];
  description?: string;
  tracklist?: TrackItem[];
  coverArt: CoverArt;
  coverImageUrl?: string;
  spotifyId?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
  externalSource?: 'spotify' | 'itunes' | 'seed' | 'community';
  stats: AlbumStats;
  viewerRating?: number;
  viewerReviewText?: string;
}

export interface UserSummary {
  _id: string;
  username: string;
  displayName: string;
  bio?: string;
  role: UserRole;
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

export type MetadataProvider = 'spotify' | 'itunes' | 'deezer';

export interface ExternalAlbumSearchItem {
  provider: MetadataProvider;
  resultType?: 'album' | 'song';
  externalId: string;
  title: string;
  artist: string;
  releaseYear: number;
  coverImageUrl: string;
  trackCount: number;
  duration?: string;
  spotifyId?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
  deezerUrl?: string;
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
  appleMusicUrl?: string;
  releaseType?: 'album' | 'song';
}

export interface GlobalChartSong {
  rank: number;
  trackId: string;
  collectionId?: string;
  title: string;
  artist: string;
  releaseDate: string;
  releaseYear: number;
  genres: string[];
  coverImageUrl: string;
  appleMusicUrl: string;
  existingSlug?: string;
  existingAlbumId?: string;
  userScore?: number | null;
  avgStars?: number | null;
  totalRatings?: number;
}
