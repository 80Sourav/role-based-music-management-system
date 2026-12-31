const mongoose = require('mongoose')
const { loadEnv } = require('../config/env')
const connectDB = require('../config/db')
const { issueResetToken } = require('../services/reset.service')

async function main() {
    loadEnv()
    const email = process.argv[2]?.trim()
    if (!email || !process.stdout.isTTY) {
        console.error('Use a private, interactive terminal: npm run reset:issue -- user@example.com')
        process.exitCode = 1
        return
    }
    await connectDB()
    const token = await issueResetToken(email)
    if (!token) {
        console.error('Account not found.')
        process.exitCode = 1
        return
    }
    console.log('Single-use reset token (expires in 15 minutes):', token)
}

main().catch(() => {
    console.error('Could not issue a reset token. Check the database configuration.')
    process.exitCode = 1
}).finally(() => mongoose.disconnect())
