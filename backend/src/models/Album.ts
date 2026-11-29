import mongoose, { Schema, Document, Types } from 'mongoose';

export const CANONICAL_GENRES = [
  'Jazz',
  'Hip-Hop',
  'Indie Rock',
  'Electronic',
  'Shoegaze',
  'Post-Punk',
  'R&B / Neo-Soul',
  'Ambient',
  'Art Pop',
  'Progressive Rock',
  'Folk',
  'Metal',
] as const;

export type CanonicalGenre = (typeof CANONICAL_GENRES)[number];

export const COVER_MOTIFS = [
  'bauhaus',
  'concentric',
  'swiss-grid',
  'duotone-wave',
  'brutalist-type',
  'vinyl-label',
  'prism-split',
  'archival-frame',
  'waveform-bars',
  'nocturnal-gradient',
] as const;

export type CoverMotif = (typeof COVER_MOTIFS)[number];

export interface ITrackItem {
  number: number;
  title: string;
  duration: string;
  isHighlight: boolean;
  previewUrl?: string;
}

export interface ICoverArt {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  motif: CoverMotif;
  labelCode: string;
}

export interface IHistogramBucket {
  rating: number;
  all: number;
  critics: number;
  audience: number;
}

export interface IAlbumStats {
  criticScore: number | null;
  criticAvgStars: number | null;
  criticCount: number;
  audienceScore: number | null;
  audienceAvgStars: number | null;
  audienceCount: number;
  overallAvgStars: number | null;
  totalRatings: number;
  scoreSpread: number | null;
  histogram: IHistogramBucket[];
}

export interface IAlbum extends Document {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  artist: string;
  releaseYear: number;
  label: string;
  runtimeMinutes: number;
  genres: string[];
  secondaryGenres: string[];
  description: string;
  tracklist: ITrackItem[];
  coverArt: ICoverArt;
  coverImageUrl?: string;
  spotifyId?: string;
  spotifyUrl?: string;
  externalId?: string;
  externalSource?: 'spotify' | 'itunes' | 'seed' | 'community';
  stats: IAlbumStats;
  submittedBy?: Types.ObjectId;
  approvedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_HISTOGRAM: IHistogramBucket[] = [
  0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5,
].map((rating) => ({ rating, all: 0, critics: 0, audience: 0 }));

const TrackItemSchema = new Schema<ITrackItem>(
  {
    number: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    isHighlight: { type: Boolean, default: false },
    previewUrl: { type: String, trim: true },
  },
  { _id: false }
);

const CoverArtSchema = new Schema<ICoverArt>(
  {
    primaryColor: { type: String, required: true },
    secondaryColor: { type: String, required: true },
    accentColor: { type: String, required: true },
    motif: { type: String, enum: COVER_MOTIFS, required: true },
    labelCode: { type: String, required: true },
  },
  { _id: false }
);

const HistogramBucketSchema = new Schema<IHistogramBucket>(
  {
    rating: { type: Number, required: true },
    all: { type: Number, default: 0 },
    critics: { type: Number, default: 0 },
    audience: { type: Number, default: 0 },
  },
  { _id: false }
);

const AlbumStatsSchema = new Schema<IAlbumStats>(
  {
    criticScore: { type: Number, default: null },
    criticAvgStars: { type: Number, default: null },
    criticCount: { type: Number, default: 0 },
    audienceScore: { type: Number, default: null },
    audienceAvgStars: { type: Number, default: null },
    audienceCount: { type: Number, default: 0 },
    overallAvgStars: { type: Number, default: null },
    totalRatings: { type: Number, default: 0 },
    scoreSpread: { type: Number, default: null },
    histogram: { type: [HistogramBucketSchema], default: () => DEFAULT_HISTOGRAM },
  },
  { _id: false }
);

const AlbumSchema = new Schema<IAlbum>(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    artist: { type: String, required: true, trim: true },
    releaseYear: { type: Number, required: true, index: true },
    label: { type: String, required: true, trim: true },
    runtimeMinutes: { type: Number, required: true, min: 1 },
    genres: { type: [String], required: true, index: true },
    secondaryGenres: { type: [String], default: [] },
    description: { type: String, required: true, maxlength: 2000 },
    tracklist: { type: [TrackItemSchema], default: [] },
    coverArt: { type: CoverArtSchema, required: true },
    coverImageUrl: { type: String, trim: true },
    spotifyId: { type: String, trim: true, index: true, sparse: true },
    spotifyUrl: { type: String, trim: true },
    externalId: { type: String, trim: true, index: true, sparse: true },
    externalSource: {
      type: String,
      enum: ['spotify', 'itunes', 'seed', 'community'],
      default: 'seed',
    },
    stats: {
      type: AlbumStatsSchema,
      default: () => ({
        criticScore: null,
        criticAvgStars: null,
        criticCount: 0,
        audienceScore: null,
        audienceAvgStars: null,
        audienceCount: 0,
        overallAvgStars: null,
        totalRatings: 0,
        scoreSpread: null,
        histogram: DEFAULT_HISTOGRAM,
      }),
    },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

AlbumSchema.index({ title: 'text', artist: 'text', label: 'text', genres: 'text' });

export const Album = mongoose.model<IAlbum>('Album', AlbumSchema);
