import mongoose, { Schema, Document, Types } from 'mongoose';
import type { UserRole } from './User.js';

export function isValidHalfStar(val: number): boolean {
  return Number.isFinite(val) && val >= 0.5 && val <= 5.0 && Math.round(val * 2) === val * 2;
}

export interface IReview extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  album: Types.ObjectId;
  rating: number;
  reviewText: string;
  favoriteTrack?: string;
  authorRoleSnapshot: UserRole;
  likes: Types.ObjectId[];
  likesCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const ReviewSchema = new Schema<IReview>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    album: { type: Schema.Types.ObjectId, ref: 'Album', required: true },
    rating: {
      type: Number,
      required: true,
      min: 0.5,
      max: 5.0,
      validate: {
        validator: isValidHalfStar,
        message: 'Rating must be between 0.5 and 5.0 in 0.5-star increments',
      },
    },
    reviewText: {
      type: String,
      default: '',
      maxlength: 4000,
    },
    favoriteTrack: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    authorRoleSnapshot: {
      type: String,
      enum: ['user'],
      default: 'user',
      required: true,
      index: true,
    },
    likes: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    likesCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

ReviewSchema.index({ user: 1, album: 1 }, { unique: true });
ReviewSchema.index({ album: 1, authorRoleSnapshot: 1 });
ReviewSchema.index({ user: 1, rating: -1 });

export const Review = mongoose.model<IReview>('Review', ReviewSchema);
