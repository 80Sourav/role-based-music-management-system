const userModel = require('../models/user.model')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')

const COOKIE_OPTIONS = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000
}

const { maxAge, ...CLEAR_COOKIE_OPTIONS } = COOKIE_OPTIONS

function signToken(user) {
    return jwt.sign(
        { id: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
    )
}

function serializeUser(user) {
    return {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
    }
}

async function registerUser(req, res, next) {
    try {
        const { username, email, password, role = 'user' } = req.body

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
            role
        })

        const token = signToken(user)
        res.cookie('token', token, COOKIE_OPTIONS)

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

        const user = await userModel.findOne({
            $or: [
                ...(username ? [{ username }] : []),
                ...(email ? [{ email }] : [])
            ]
        }).select('+password')

        if (!user) {
            return res.status(401).json({ message: 'Invalid Credentials' })
        }

        const isPasswordValid = await bcrypt.compare(password, user.password)
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Invalid Credentials' })
        }

        const token = signToken(user)
        res.cookie('token', token, COOKIE_OPTIONS)

        return res.status(200).json({
            message: 'Login successful',
            user: serializeUser(user)
        })
    } catch (err) {
        return next(err)
    }
}

async function logOutUser(req, res) {
    res.clearCookie('token', CLEAR_COOKIE_OPTIONS)
    return res.status(200).json({ message: 'Log out successful' })
}

module.exports = { registerUser, loginUser, logOutUser }
