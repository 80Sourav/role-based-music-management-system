const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    role: {
        type: String,
        enum: ['user', 'artist', 'admin'],
        default: 'user'
    },
    artistStatus: {
        type: String,
        enum: ['none', 'pending', 'approved', 'rejected'],
        default: 'none'
    },
    sessionId: {
        type: String,
        default: null,
        select: false
    },
    refreshTokenHash: {
        type: String,
        default: null,
        select: false
    },
    refreshTokenExpiresAt: {
        type: Date,
        default: null,
        select: false
    },
    passwordResetTokenHash: {
        type: String,
        default: null,
        select: false
    },
    passwordResetExpiresAt: {
        type: Date,
        default: null,
        select: false
    },
    likedTracks: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'music'
        }
    ],
    following: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user'
        }
    ],
    recentlyPlayed: [
        {
            track: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'music',
                required: true
            },
            playedAt: {
                type: Date,
                default: Date.now
            }
        }
    ]
})

const userModel = mongoose.model('user', userSchema)

module.exports = userModel
