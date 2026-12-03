import mongoose from 'mongoose'

const globalCache = globalThis.__meynaaMongooseCache || {
  conn: null,
  promise: null,
}

globalThis.__meynaaMongooseCache = globalCache

/**
 * Reusable MongoDB connection helper optimized for Node.js & Serverless (Vercel).
 * Caches the active connection promise globally to prevent opening new connections per request.
 */
export async function connectToDatabase() {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn
  }

  const mongoUri = process.env.MONGODB_URI || process.env.DATABASE_URL
  if (!mongoUri) {
    throw new Error('MONGODB_URI environment variable is not configured')
  }

  if (!globalCache.promise) {
    const dbName = process.env.MONGODB_DB || undefined
    globalCache.promise = mongoose
      .connect(mongoUri, {
        ...(dbName ? { dbName } : {}),
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 20000,
      })
      .then((mongooseInstance) => mongooseInstance)
      .catch((err) => {
        globalCache.promise = null
        throw err
      })
  }

  globalCache.conn = await globalCache.promise
  return globalCache.conn
}
