import mongoose, { Schema } from "mongoose";
import { Wishlist } from "../libs/types/wishlist";

const wishlistSchema = new Schema<Wishlist>(
  {
    memberId: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
  },
  { timestamps: true },
);

// Bitta mijoz bitta mahsulotni ikki marta saqlamasligi uchun:
wishlistSchema.index({ memberId: 1, productId: 1 }, { unique: true });

export default mongoose.model<Wishlist>("Wishlist", wishlistSchema);
