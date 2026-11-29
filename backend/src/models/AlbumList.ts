import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IListItem {
  album: Types.ObjectId;
  rank: number;
  note: string;
}

export interface IAlbumList extends Document {
  _id: Types.ObjectId;
  slug: string;
  owner: Types.ObjectId;
  title: string;
  description: string;
  isRanked: boolean;
  tags: string[];
  items: IListItem[];
  likes: Types.ObjectId[];
  likesCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const ListItemSchema = new Schema<IListItem>(
  {
    album: { type: Schema.Types.ObjectId, ref: 'Album', required: true },
    rank: { type: Number, required: true },
    note: { type: String, default: '', maxlength: 500 },
  },
  { _id: false }
);

const AlbumListSchema = new Schema<IAlbumList>(
  {
    slug: { type: String, required: true, unique: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', maxlength: 1200 },
    isRanked: { type: Boolean, default: true },
    tags: { type: [String], default: [], index: true },
    items: { type: [ListItemSchema], default: [] },
    likes: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    likesCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const AlbumList = mongoose.model<IAlbumList>('AlbumList', AlbumListSchema);
