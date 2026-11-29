import mongoose, { Schema, Document, Types } from 'mongoose';
import { COVER_MOTIFS, type CoverMotif, type ITrackItem } from './Album.js';

export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface IAlbumSubmission extends Document {
  _id: Types.ObjectId;
  submittedBy: Types.ObjectId;
  title: string;
  artist: string;
  releaseYear: number;
  label: string;
  runtimeMinutes: number;
  genres: string[];
  secondaryGenres: string[];
  description: string;
  tracklist: ITrackItem[];
  coverArt: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    motif: CoverMotif;
    labelCode?: string;
  };
  coverImageUrl?: string;
  spotifyId?: string;
  spotifyUrl?: string;
  externalId?: string;
  externalSource?: 'spotify' | 'itunes' | 'community';
  submissionNotes: string;
  status: SubmissionStatus;
  reviewedBy?: Types.ObjectId;
  reviewerNote?: string;
  reviewedAt?: Date;
  createdAlbumId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TrackSubSchema = new Schema<ITrackItem>(
  {
    number: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    isHighlight: { type: Boolean, default: false },
    previewUrl: { type: String, trim: true },
  },
  { _id: false }
);

const AlbumSubmissionSchema = new Schema<IAlbumSubmission>(
  {
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    artist: { type: String, required: true, trim: true, maxlength: 120 },
    releaseYear: { type: Number, required: true, min: 1920, max: 2030 },
    label: { type: String, required: true, trim: true, maxlength: 100 },
    runtimeMinutes: { type: Number, required: true, min: 5, max: 400 },
    genres: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => arr.length >= 1,
        message: 'At least one primary genre is required',
      },
    },
    secondaryGenres: { type: [String], default: [] },
    description: { type: String, required: true, maxlength: 2000 },
    tracklist: { type: [TrackSubSchema], default: [] },
    coverArt: {
      primaryColor: { type: String, default: '#1D2D44' },
      secondaryColor: { type: String, default: '#0D1321' },
      accentColor: { type: String, default: '#E5A93C' },
      motif: { type: String, enum: COVER_MOTIFS, default: 'swiss-grid' },
      labelCode: { type: String, default: 'TRK-SUB' },
    },
    coverImageUrl: { type: String, trim: true },
    spotifyId: { type: String, trim: true },
    spotifyUrl: { type: String, trim: true },
    externalId: { type: String, trim: true },
    externalSource: {
      type: String,
      enum: ['spotify', 'itunes', 'community'],
      default: 'community',
    },
    submissionNotes: { type: String, default: '', maxlength: 600 },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewerNote: { type: String, maxlength: 600 },
    reviewedAt: { type: Date },
    createdAlbumId: { type: Schema.Types.ObjectId, ref: 'Album' },
  },
  { timestamps: true }
);

export const AlbumSubmission = mongoose.model<IAlbumSubmission>(
  'AlbumSubmission',
  AlbumSubmissionSchema
);
