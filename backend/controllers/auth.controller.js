const bcrypt = require('bcryptjs')
const userModel = require('../models/user.model')
const {
    hashToken, validToken, readAccessToken, issueSession, clearCookies, revokedSession
} = require('../services/session.service')
const { clearReset, hashResetToken } = require('../services/reset.service')

const passwordRule = 'Use at least 8 characters and at most 72 bytes for your password.'

function validNewPassword(value) {
    return typeof value === 'string' && value.trim().length > 0 &&
        [...value].length >= 8 && !bcrypt.truncates(value)
}

function text(value) {
    return typeof value === 'string' ? value.trim() : ''
}

function validEmail(value) {
    return value.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(value)
}

function serializeUser(user) {
    return {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        artistStatus: user.artistStatus
    }
}

async function registerUser(req, res) {
    const username = text(req.body.username)
    const email = text(req.body.email)
    const { password, requestArtist } = req.body
    if (!username || username.length > 64 || !validEmail(email)) {
        return res.status(400).json({ message: 'Enter a username (up to 64 characters) and a valid email.' })
    }
    if (!validNewPassword(password)) return res.status(400).json({ message: passwordRule })

    const account = await userModel.create({
        username,
        email,
        password: await bcrypt.hash(password, 10),
        role: 'user',
        artistStatus: requestArtist === true ? 'pending' : 'none'
    })
    const user = await issueSession(res, { _id: account._id, password: account.password })
    if (!user) return res.status(401).json({ message: 'Please sign in again' })
    return res.status(201).json({ message: 'User created successfully', user: serializeUser(user) })
}

async function loginUser(req, res) {
    const username = text(req.body.username)
    const email = text(req.body.email)
    const { password } = req.body
    if (typeof password !== 'string' || !password || (!username && !email) || (username && email)) {
        return res.status(400).json({ message: 'Enter your username or email and password.' })
    }

    const account = await userModel.findOne(username ? { username } : { email }).select('+password')
    if (!account || !await bcrypt.compare(password, account.password)) {
        return res.status(401).json({ message: 'Invalid Credentials' })
    }

    // A concurrent password reset must invalidate this login too.
    const user = await issueSession(res, { _id: account._id, password: account.password })
    if (!user) return res.status(401).json({ message: 'Invalid Credentials' })
    return res.json({ message: 'Login successful', user: serializeUser(user) })
}

async function refreshSession(req, res) {
    const token = req.cookies.refreshToken
    if (!validToken(token)) return res.status(401).json({ message: 'Refresh token required' })
    const user = await issueSession(res, {
        refreshTokenHash: hashToken(token),
        refreshTokenExpiresAt: { $gt: new Date() },
        sessionId: { $ne: null }
    })
    if (!user) return res.status(401).json({ message: 'Invalid or expired refresh token' })
    return res.json({ message: 'Session refreshed', user: serializeUser(user) })
}

async function logOutUser(req, res) {
    const refresh = req.cookies.refreshToken
    const access = readAccessToken(req.cookies.token)
    const sessions = []
    if (validToken(refresh)) sessions.push({ refreshTokenHash: hashToken(refresh) })
    if (access) sessions.push({ _id: access.id, sessionId: access.sid })
    if (sessions.length) await userModel.updateOne({ $or: sessions }, { $set: revokedSession })
    clearCookies(res)
    return res.json({ message: 'Log out successful' })
}

function getMe(req, res) {
    return res.json({ message: 'Profile fetched', user: serializeUser(req.user) })
}

function currentSession(req) {
    return { _id: req.user.id, sessionId: req.sessionId }
}

async function confirmPassword(req) {
    const { currentPassword } = req.body
    if (typeof currentPassword !== 'string' || !currentPassword) return false
    const user = await userModel.findOne(currentSession(req)).select('+password')
    return user && bcrypt.compare(currentPassword, user.password)
}

async function updateMe(req, res) {
    const changes = {}
    if (req.body.username !== undefined) {
        const username = text(req.body.username)
        if (!username || username.length > 64) {
            return res.status(400).json({ message: 'Enter a username of up to 64 characters.' })
        }
        changes.username = username
    }
    if (req.body.email !== undefined && text(req.body.email) !== req.user.email) {
        const email = text(req.body.email)
        if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email.' })
        if (!await confirmPassword(req)) {
            return res.status(401).json({ message: 'Confirm your current password to change email.' })
        }
        changes.email = email
        Object.assign(changes, clearReset)
    }

    const user = await userModel.findOneAndUpdate(currentSession(req), { $set: changes },
        { returnDocument: 'after' })
    if (!user) return res.status(401).json({ message: 'Unauthorized' })
    return res.json({ message: 'Profile updated successfully', user: serializeUser(user) })
}

async function changePassword(req, res) {
    const { newPassword } = req.body
    if (!validNewPassword(newPassword)) return res.status(400).json({ message: passwordRule })
    if (!await confirmPassword(req)) {
        return res.status(401).json({ message: 'Current password is incorrect' })
    }
    const user = await issueSession(res, currentSession(req), {
        password: await bcrypt.hash(newPassword, 10),
        ...clearReset
    })
    if (!user) return res.status(401).json({ message: 'Unauthorized' })
    return res.json({ message: 'Password updated successfully' })
}

async function requestArtistRole(req, res) {
    if (req.user.role !== 'user') {
        return res.status(400).json({ message: 'User already has elevated privileges' })
    }
    const user = await userModel.findOneAndUpdate(
        { ...currentSession(req), role: 'user', artistStatus: { $ne: 'pending' } },
        { $set: { artistStatus: 'pending' } }, { returnDocument: 'after' }
    )
    if (!user) return res.status(409).json({ message: 'Artist request is already pending' })
    return res.json({ message: 'Artist role requested', user: serializeUser(user) })
}

function forgotPassword(req, res) {
    // Only the server operator can issue a code, after verifying the account owner.
    return res.json({ message: 'Contact the server administrator for a single-use reset token.' })
}

async function resetPassword(req, res) {
    const { token, newPassword } = req.body
    if (!validNewPassword(newPassword)) return res.status(400).json({ message: passwordRule })
    const invalid = { message: 'Invalid or expired reset token' }
    if (!validToken(token)) return res.status(400).json(invalid)

    const password = await bcrypt.hash(newPassword, 10)
    const result = await userModel.updateOne({
        passwordResetTokenHash: hashResetToken(token),
        passwordResetExpiresAt: { $gt: new Date() }
    }, { $set: { password, ...clearReset, ...revokedSession } })
    if (!result.matchedCount) return res.status(400).json(invalid)
    clearCookies(res)
    return res.json({ message: 'Password reset successful' })
}

module.exports = {
    registerUser,
    loginUser,
    refreshSession,
    logOutUser,
    getMe,
    updateMe,
    changePassword,
    requestArtistRole,
    forgotPassword,
    resetPassword
}
