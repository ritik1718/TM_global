import mongoose from 'mongoose'

export const connectdb = async () => {
  try {
    if (mongoose.connection.readyState >= 1) return

    await mongoose.connect(process.env.MONGODB_URI, {
      dbName: process.env.DB_NAME,
    })

    console.log('✅ Database connected successfully')
  } catch (error) {
    console.error('❌ Database connection failed')
    console.error(error)
  }
}
