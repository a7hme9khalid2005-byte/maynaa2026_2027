import mongoose from 'mongoose'

const otpVerificationSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    jti: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    codeHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    used: {
      type: Boolean,
      default: false,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    collection: 'otp_verifications',
    timestamps: { createdAt: true, updatedAt: true },
  }
)

// TTL Index: MongoDB deletes expired OTP documents automatically once expiresAt is reached
otpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
otpVerificationSchema.index({ email: 1, used: 1, createdAt: -1 })

const rateLimitBucketSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    count: {
      type: Number,
      default: 1,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    collection: 'otp_rate_limits',
    timestamps: false,
  }
)

// TTL Index: MongoDB cleans up expired rate-limit windows automatically
rateLimitBucketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const OtpVerification =
  mongoose.models.OtpVerification || mongoose.model('OtpVerification', otpVerificationSchema)

export const RateLimitBucket =
  mongoose.models.RateLimitBucket || mongoose.model('RateLimitBucket', rateLimitBucketSchema)
