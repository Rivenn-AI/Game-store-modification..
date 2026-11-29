import mongoose, { Schema } from "mongoose";
import { Review } from "../libs/types/review";

const reviewSchema = new Schema<Review>(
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
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
);

// Mahsulot sharhlarini tezroq olish uchun indeks:
reviewSchema.index({ productId: 1, createdAt: -1 });

export default mongoose.model<Review>("Review", reviewSchema);
