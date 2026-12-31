const { maxMusic, receiveFiles } = require('./coverUpload')
const { extname } = require('node:path')

const formats = new Map([
    ['.mp3', ['audio/mpeg', 'audio/mp3']],
    ['.wav', ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave']]
])
const receiveMusic = receiveFiles(formats)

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
    receiveMusic(req, res, () => {
        const file = req.file
        if (!file?.size) {
            return res.status(400).json({ message: 'A non-empty music file is required.' })
        }
        if (file.size > maxMusic) {
            return res.status(413).json({ message: 'Music must be 10 MB or smaller.' })
        }
        if (!matchesHeader(file)) {
            return res.status(415).json({ message: 'Choose an MP3 or WAV audio file.' })
        }
        next()
    })
}

module.exports = uploadMusic
