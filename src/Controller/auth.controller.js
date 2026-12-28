const crypto = require('node:crypto')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const userModel = require('../models/user.model')

const ACCESS_TOKEN_MAX_AGE = 15 * 60 * 1000
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000
const RESET_TOKEN_MAX_AGE = 60 * 60 * 1000

const BASE_COOKIE_OPTIONS = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
}

const ACCESS_COOKIE_OPTIONS = { ...BASE_COOKIE_OPTIONS, maxAge: ACCESS_TOKEN_MAX_AGE }
const REFRESH_COOKIE_OPTIONS = { ...BASE_COOKIE_OPTIONS, maxAge: REFRESH_TOKEN_MAX_AGE }

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex')
}

function generateOpaqueToken() {
    return crypto.randomBytes(32).toString('hex')
}

function signAccessToken(user) {
    return jwt.sign(
        { id: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '15m' }
    )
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

async function issueSessionCookies(res, user) {
    const accessToken = signAccessToken(user)
    const refreshToken = generateOpaqueToken()

    user.refreshTokenHash = hashToken(refreshToken)
    user.refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_MAX_AGE)
    await user.save()

    res.cookie('token', accessToken, ACCESS_COOKIE_OPTIONS)
    res.cookie('refreshToken', refreshToken, REFRESH_COOKIE_OPTIONS)
}

async function registerUser(req, res, next) {
    try {
        const { username, email, password, requestArtist = false } = req.body

        if (!username || !email || !password) {
            return res.status(400).json({ message: 'username, email, and password are required' })
        }

        const isUserAlreadyExist = await userModel.findOne({
            $or: [{ username }, { email }]
        })
        if (isUserAlreadyExist) {
            return res.status(409).json({ message: 'User already exists' })
        }

        const hash = await bcrypt.hash(password, 10)
        const user = await userModel.create({
            username,
            email,
            password: hash,
            role: 'user',
            artistStatus: requestArtist === true ? 'pending' : 'none'
        })

        await issueSessionCookies(res, user)

        return res.status(201).json({
            message: 'User created successfully',
            user: serializeUser(user)
        })
    } catch (err) {
        return next(err)
    }
}

async function loginUser(req, res, next) {
    try {
        const { username, email, password } = req.body

        if (!password || (!username && !email)) {
            return res.status(400).json({ message: 'username or email, and password are required' })
        }

        const user = await userModel
            .findOne({
                $or: [
                    ...(username ? [{ username }] : []),
                    ...(email ? [{ email }] : [])
                ]
            })
            .select('+password')

        if (!user) {
            return res.status(401).json({ message: 'Invalid Credentials' })
        }

        const isPasswordValid = await bcrypt.compare(password, user.password)
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Invalid Credentials' })
        }

        await issueSessionCookies(res, user)

        return res.status(200).json({
            message: 'Login successful',
            user: serializeUser(user)
        })
    } catch (err) {
        return next(err)
    }
}

async function refreshSession(req, res, next) {
    try {
        const refreshToken = req.cookies.refreshToken
        if (!refreshToken) {
            return res.status(401).json({ message: 'Refresh token required' })
        }

        const tokenHash = hashToken(refreshToken)
        const user = await userModel
            .findOne({
                refreshTokenHash: tokenHash,
                refreshTokenExpiresAt: { $gt: new Date() }
            })
            .select('+refreshTokenHash +refreshTokenExpiresAt')

        if (!user) {
            res.clearCookie('token', BASE_COOKIE_OPTIONS)
            res.clearCookie('refreshToken', BASE_COOKIE_OPTIONS)
            return res.status(401).json({ message: 'Invalid or expired refresh token' })
        }

        await issueSessionCookies(res, user)

        return res.status(200).json({
            message: 'Session refreshed',
            user: serializeUser(user)
        })
    } catch (err) {
        return next(err)
    }
}

async function logOutUser(req, res, next) {
    try {
        const refreshToken = req.cookies.refreshToken
        if (refreshToken) {
            const tokenHash = hashToken(refreshToken)
            await userModel.updateOne(
                { refreshTokenHash: tokenHash },
                { $set: { refreshTokenHash: null, refreshTokenExpiresAt: null } }
            )
        }

        res.clearCookie('token', BASE_COOKIE_OPTIONS)
        res.clearCookie('refreshToken', BASE_COOKIE_OPTIONS)
        return res.status(200).json({ message: 'Log out successful' })
    } catch (err) {
        return next(err)
    }
}

async function getMe(req, res, next) {
    try {
        const user = await userModel.findById(req.user.id)
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        return res.status(200).json({
            message: 'Profile fetched',
            user: serializeUser(user)
        })
    } catch (err) {
        return next(err)
    }
}

async function updateMe(req, res, next) {
    try {
        const user = await userModel.findById(req.user.id)
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        if (req.body.username !== undefined) {
            const username = typeof req.body.username === 'string' ? req.body.username.trim() : ''
            if (!username) {
                return res.status(400).json({ message: 'username cannot be empty' })
            }
            const taken = await userModel.findOne({ username, _id: { $ne: user._id } })
            if (taken) {
                return res.status(409).json({ message: 'Username already taken' })
            }
            user.username = username
        }

        if (req.body.email !== undefined) {
            const email = typeof req.body.email === 'string' ? req.body.email.trim() : ''
            if (!email) {
                return res.status(400).json({ message: 'email cannot be empty' })
            }
            const taken = await userModel.findOne({ email, _id: { $ne: user._id } })
            if (taken) {
                return res.status(409).json({ message: 'Email already taken' })
            }
            user.email = email
        }

        await user.save()

        return res.status(200).json({
            message: 'Profile updated successfully',
            user: serializeUser(user)
        })
    } catch (err) {
        return next(err)
    }
}

async function changePassword(req, res, next) {
    try {
        const { currentPassword, newPassword } = req.body
        if (!currentPassword || !newPassword) {
            return res.status(400).json({ message: 'currentPassword and newPassword are required' })
        }

        const user = await userModel.findById(req.user.id).select('+password')
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        const isValid = await bcrypt.compare(currentPassword, user.password)
        if (!isValid) {
            return res.status(401).json({ message: 'Current password is incorrect' })
        }

        user.password = await bcrypt.hash(newPassword, 10)
        await issueSessionCookies(res, user)

        return res.status(200).json({ message: 'Password updated successfully' })
    } catch (err) {
        return next(err)
    }
}

async function requestArtistRole(req, res, next) {
    try {
        const user = await userModel.findById(req.user.id)
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        if (user.role === 'artist' || user.role === 'admin') {
            return res.status(400).json({ message: 'User already has elevated privileges' })
        }
        if (user.artistStatus === 'pending') {
            return res.status(409).json({ message: 'Artist request is already pending' })
        }

        user.artistStatus = 'pending'
        await user.save()

        return res.status(200).json({
            message: 'Artist role requested',
            user: serializeUser(user)
        })
    } catch (err) {
        return next(err)
    }
}

async function forgotPassword(req, res, next) {
    try {
        const email = typeof req.body.email === 'string' ? req.body.email.trim() : ''
        if (!email) {
            return res.status(400).json({ message: 'email is required' })
        }

        const user = await userModel.findOne({ email })
        const response = {
            message: 'If an account with that email exists, a password reset token has been generated.'
        }

        if (user) {
            const resetToken = generateOpaqueToken()
            user.passwordResetTokenHash = hashToken(resetToken)
            user.passwordResetExpiresAt = new Date(Date.now() + RESET_TOKEN_MAX_AGE)
            await user.save()

            if (process.env.NODE_ENV !== 'production') {
                response.resetToken = resetToken
            }
        }

        return res.status(200).json(response)
    } catch (err) {
        return next(err)
    }
}

async function resetPassword(req, res, next) {
    try {
        const { token, newPassword } = req.body
        if (!token || !newPassword) {
            return res.status(400).json({ message: 'token and newPassword are required' })
        }

        const tokenHash = hashToken(token)
        const user = await userModel
            .findOne({
                passwordResetTokenHash: tokenHash,
                passwordResetExpiresAt: { $gt: new Date() }
            })
            .select('+passwordResetTokenHash +passwordResetExpiresAt')

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired reset token' })
        }

        user.password = await bcrypt.hash(newPassword, 10)
        user.passwordResetTokenHash = null
        user.passwordResetExpiresAt = null
        user.refreshTokenHash = null
        user.refreshTokenExpiresAt = null
        await user.save()

        res.clearCookie('token', BASE_COOKIE_OPTIONS)
        res.clearCookie('refreshToken', BASE_COOKIE_OPTIONS)

        return res.status(200).json({ message: 'Password reset successful' })
    } catch (err) {
        return next(err)
    }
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
