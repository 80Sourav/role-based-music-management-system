const multer = require('multer')
const { extname } = require('node:path')

const maxBytes = 10 * 1024 * 1024
const formats = new Map([
    ['.mp3', ['audio/mpeg', 'audio/mp3']],
    ['.wav', ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave']]
])
const unsupported = new Error('Choose an MP3 or WAV audio file.')

const receiveMusic = multer({
    storage: multer.memoryStorage(),
    // Some Multer parsers signal the limit at equality. Allow the last byte.
    limits: { fileSize: maxBytes + 1, files: 1 },
    fileFilter(req, file, done) {
        const types = formats.get(extname(file.originalname).toLowerCase())
        if (!types?.includes(file.mimetype)) return done(unsupported)
        done(null, true)
    }
}).single('music')

function matchesHeader(file) {
    const data = file.buffer
    if (extname(file.originalname).toLowerCase() === '.wav') {
        return data.length >= 44 && data.toString('latin1', 0, 4) === 'RIFF'
            && data.toString('latin1', 8, 12) === 'WAVE'
    }

    // MP3 may start with an ID3v2 tag before the first Layer III frame.
    let offset = 0
    if (data.toString('latin1', 0, 3) === 'ID3') {
        if (data.length < 10) return false
        const size = data.subarray(6, 10).reduce((n, byte) => n * 128 + byte, 0)
        offset = 10 + size
    }
    return data.length >= offset + 4 && data[offset] === 0xff
        && (data[offset + 1] & 0xe6) === 0xe2
}

function uploadMusic(req, res, next) {
    receiveMusic(req, res, (error) => {
        if (error === unsupported) return res.status(415).json({ message: unsupported.message })
        if (error?.code === 'LIMIT_FILE_SIZE' || req.file?.size > maxBytes) {
            return res.status(413).json({ message: 'Music must be 10 MB or smaller.' })
        }
        if (error instanceof multer.MulterError) {
            return res.status(400).json({ message: 'Send one file in the music field.' })
        }
        if (error) {
            if (/boundary not found|unexpected end of form|malformed part header/i.test(error.message)) {
                return res.status(400).json({ message: 'Invalid multipart upload.' })
            }
            return next(error)
        }
        if (!req.file?.size) {
            return res.status(400).json({ message: 'A non-empty music file is required.' })
        }
        if (!matchesHeader(req.file)) return res.status(415).json({ message: unsupported.message })
        next()
    })
}

module.exports = uploadMusic
