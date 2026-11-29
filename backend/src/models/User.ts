import mongoose, { Schema, Document, Types } from 'mongoose';

export type UserRole = 'user' | 'critic' | 'moderator';

export interface IUser extends Document {
  _id: Types.ObjectId;
  username: string;
  email: string;
  passwordHash: string;
  displayName: string;
  bio: string;
  role: UserRole;
  criticPublication?: string;
  avatarColor: string;
  topFourAlbums: Types.ObjectId[];
  followers: Types.ObjectId[];
  following: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 24,
      match: /^[a-z0-9_-]+$/,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 48,
    },
    bio: {
      type: String,
      default: '',
      maxlength: 300,
    },
    role: {
      type: String,
      enum: ['user', 'critic', 'moderator'],
      default: 'user',
      index: true,
    },
    criticPublication: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    avatarColor: {
      type: String,
      default: '#E5A93C',
    },
    topFourAlbums: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Album' }],
      default: [],
      validate: {
        validator: (arr: Types.ObjectId[]) => arr.length <= 4,
        message: 'Top Four Albums cannot exceed 4 entries',
      },
    },
    followers: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    following: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

export const User = mongoose.model<IUser>('User', UserSchema);
