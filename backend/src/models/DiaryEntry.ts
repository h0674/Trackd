import mongoose, { Schema, Document, Types } from 'mongoose';
import { isValidHalfStar } from './Review.js';

export const LISTEN_FORMATS = ['Digital', 'Vinyl', 'CD', 'Cassette', 'Live'] as const;
export type ListenFormat = (typeof LISTEN_FORMATS)[number];

export interface IDiaryEntry extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  album: Types.ObjectId;
  listenedOn: Date;
  rating?: number;
  format: ListenFormat;
  isRelisten: boolean;
  notes: string;
  reviewRef?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DiaryEntrySchema = new Schema<IDiaryEntry>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    album: { type: Schema.Types.ObjectId, ref: 'Album', required: true },
    listenedOn: { type: Date, required: true, index: true },
    rating: {
      type: Number,
      min: 0.5,
      max: 5.0,
      validate: {
        validator: (v: number | undefined) => v === undefined || v === null || isValidHalfStar(v),
        message: 'Rating must be between 0.5 and 5.0 in 0.5-star increments',
      },
    },
    format: {
      type: String,
      enum: LISTEN_FORMATS,
      default: 'Digital',
    },
    isRelisten: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    reviewRef: {
      type: Schema.Types.ObjectId,
      ref: 'Review',
    },
  },
  { timestamps: true }
);

DiaryEntrySchema.index({ user: 1, listenedOn: -1 });

export const DiaryEntry = mongoose.model<IDiaryEntry>('DiaryEntry', DiaryEntrySchema);
