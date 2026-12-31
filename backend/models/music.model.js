const mongoose = require('mongoose')

const musicSchema = new mongoose.Schema(
    {
        uri: {
            type: String,
            required: true
        },
        fileId: {
            type: String,
            select: false,
            default: null
        },
        title: {
            type: String,
            required: true,
            trim: true
        },
        genre: {
            type: String,
            trim: true,
            default: ''
        },
        description: {
            type: String,
            trim: true,
            default: ''
        },
        duration: {
            type: Number,
            min: 0,
            default: null
        },
        coverFileId: { type: String, default: null, select: false },
        coverImage: {
            type: String,
            default: null
        },
        playCount: {
            type: Number,
            default: 0,
            min: 0
        },
        likesCount: {
            type: Number,
            default: 0,
            min: 0
        },
        album: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'album',
            default: null
        },
        artist: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'user',
            required: true
        }
    },
    {
        timestamps: true,
        // Newly saved and explicitly selected file IDs must also stay server-side.
        toJSON: {
            transform(doc, value) {
                delete value.fileId
                delete value.coverFileId
            }
        }
    }
)

const musicModel = mongoose.model('music', musicSchema)

module.exports = musicModel
