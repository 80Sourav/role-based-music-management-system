const mongoose = require('mongoose')

const albumSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            trim: true,
            default: ''
        },
        coverFileId: { type: String, default: null, select: false },
        coverImage: {
            type: String,
            default: null
        },
        releaseDate: {
            type: Date,
            default: Date.now
        },
        artist: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            required: true
        },
        tracks: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'music'
            }
        ]
    },
    { timestamps: true }
)

const albumModel = mongoose.model('album', albumSchema)

module.exports = albumModel
