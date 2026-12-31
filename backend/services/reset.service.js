const crypto = require('node:crypto')
const userModel = require('../models/user.model')
const { hashToken } = require('./session.service')

const clearReset = { passwordResetTokenHash: null, passwordResetExpiresAt: null }

// Keep reset tokens separate from refresh tokens and invalidate legacy browser-issued codes.
function hashResetToken(token) {
    return hashToken('password-reset:' + token)
}

async function issueResetToken(email) {
    const token = crypto.randomBytes(32).toString('hex')
    const result = await userModel.updateOne({ email }, {
        $set: {
            passwordResetTokenHash: hashResetToken(token),
            passwordResetExpiresAt: new Date(Date.now() + 15 * 60 * 1000)
        }
    })
    return result.matchedCount ? token : null
}

module.exports = { clearReset, hashResetToken, issueResetToken }
