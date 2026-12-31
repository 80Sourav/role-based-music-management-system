const mongoose = require('mongoose')

const playlistSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            trim: true,
            default: ''
        },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            required: true
        },
        tracks: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'music'
            }
        ],
        isPublic: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
)

const playlistModel = mongoose.model('playlist', playlistSchema)

module.exports = playlistModel
