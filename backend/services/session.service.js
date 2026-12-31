const crypto = require('node:crypto')
const jwt = require('jsonwebtoken')
const userModel = require('../models/user.model')

const accessMs = 15 * 60 * 1000
const refreshMs = 7 * 24 * 60 * 60 * 1000
const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
}

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex')
}

function validToken(token) {
    return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
}

function readAccessToken(token) {
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
        if (typeof payload.id === 'string' && /^[a-f0-9]{24}$/.test(payload.id) &&
            validToken(payload.sid)) return payload
    } catch {
        // Missing, invalid and expired cookies are all handled as signed out.
    }
    return null
}

async function issueSession(res, filter, changes = {}) {
    const refreshToken = crypto.randomBytes(32).toString('hex')
    const sessionId = crypto.randomBytes(32).toString('hex')
    // Match and replace in one write so only one request can use a refresh token.
    const user = await userModel.findOneAndUpdate(filter, {
        $set: {
            ...changes,
            sessionId,
            refreshTokenHash: hashToken(refreshToken),
            refreshTokenExpiresAt: new Date(Date.now() + refreshMs)
        }
    }, { returnDocument: 'after' }).select('username email role artistStatus')
    if (!user) return null

    const accessToken = jwt.sign({ id: user.id, sid: sessionId }, process.env.JWT_SECRET, {
        algorithm: 'HS256', expiresIn: accessMs / 1000
    })
    res.cookie('token', accessToken, { ...cookieOptions, maxAge: accessMs })
    res.cookie('refreshToken', refreshToken, { ...cookieOptions, maxAge: refreshMs })
    return user
}

function clearCookies(res) {
    res.clearCookie('token', cookieOptions)
    res.clearCookie('refreshToken', cookieOptions)
}

const revokedSession = { sessionId: null, refreshTokenHash: null, refreshTokenExpiresAt: null }

module.exports = { hashToken, validToken, readAccessToken, issueSession, clearCookies, revokedSession }
