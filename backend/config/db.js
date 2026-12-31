const mongoose = require('mongoose')

async function connectDB() {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 })
}

module.exports = connectDB
