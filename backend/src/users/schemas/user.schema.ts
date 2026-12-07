import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  /** bcrypt hash. Never selected by default so it cannot leak through a find(). */
  @Prop({ required: true, select: false })
  passwordHash!: string;

  /**
   * Incremented on sign-out. Tokens carry the value they were issued with, so
   * bumping it invalidates every token minted before that moment.
   */
  @Prop({ required: true, default: 0 })
  tokenVersion!: number;

  @Prop({ type: Date, default: null })
  lastSignInAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
