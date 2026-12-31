const multer = require('multer')
const sharp = require('sharp')
const { limitRequests } = require('./security')
const limitUploads = limitRequests(20, 15 * 60 * 1000)
const { extname } = require('node:path')

const maxCover = 5 * 1024 * 1024
const maxMusic = 10 * 1024 * 1024
const invalidCover = 'Choose a valid JPEG, PNG or WebP cover up to 25 megapixels.'
const invalidMusic = 'Choose an MP3 or WAV audio file.'
const formats = new Map([
    ['.jpg', 'jpeg'], ['.jpeg', 'jpeg'], ['.png', 'png'], ['.webp', 'webp']
])

// A track upload can include both files. Album and edit forms accept only cover.
function receiveFiles(audioFormats) {
    const fields = [{ name: 'cover', maxCount: 1 }]
    if (audioFormats) fields.push({ name: 'music', maxCount: 1 })
    const parse = multer({
        storage: multer.memoryStorage(),
        // Multer can signal the limit at equality. Allow the last byte.
        limits: { files: fields.length, fields: 12, fieldSize: 8192, parts: 15, fileSize: (audioFormats ? maxMusic : maxCover) + 1 },
        fileFilter(req, file, done) {
            const extension = extname(file.originalname).toLowerCase()
            if (file.fieldname === 'music') {
                if (!audioFormats.get(extension)?.includes(file.mimetype)) return done(new Error(invalidMusic))
            } else {
                const format = formats.get(extension)
                if (!format || file.mimetype !== 'image/' + format) return done(new Error(invalidCover))
            }
            done(null, true)
        }
    }).fields(fields)

    function processFiles(req, res, next) {
        parse(req, res, async error => {
            const cover = req.files?.cover?.[0]
            if (error?.code === 'LIMIT_FILE_SIZE' || cover?.size > maxCover) {
                const audio = error?.field === 'music'
                return res.status(413).json({ message: audio ? 'Music must be 10 MB or smaller.' : 'Cover must be 5 MB or smaller.' })
            }
            if (error?.message === invalidMusic || error?.message === invalidCover) {
                return res.status(415).json({ message: error.message })
            }
            if (error) {
                return res.status(400).json({ message: 'Invalid upload. Check the file fields and send each file once.' })
            }
            if (req.is('multipart/form-data') && Object.values(req.body).some(value => typeof value !== 'string')) {
                return res.status(400).json({ message: 'Invalid form fields.' })
            }
            if (!cover && req.body?.coverImage) {
                const url = typeof req.body.coverImage === 'string' && URL.parse(req.body.coverImage)
                if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
                    return res.status(400).json({ message: 'Use an HTTP or HTTPS cover URL without credentials.' })
                }
            }
            if (audioFormats) req.file = req.files?.music?.[0]
            if (!cover) return next()
            if (!cover.size) return res.status(400).json({ message: 'Cover file is empty.' })

            const format = formats.get(extname(cover.originalname).toLowerCase())
            try {
                // Decode and re-encode the image to strip metadata and bound storage size.
                const image = sharp(cover.buffer, { limitInputPixels: 25000000 })
                if ((await image.metadata()).format !== format) return res.status(415).json({ message: invalidCover })
                req.cover = await image.autoOrient().resize(1200, 1200, {
                    fit: 'inside', withoutEnlargement: true
                }).webp({ quality: 88 }).toBuffer()
            } catch {
                return res.status(415).json({ message: invalidCover })
            }
            next()
        })
    }

    return (req, res, next) => {
        if (!req.is('multipart/form-data')) return processFiles(req, res, next)
        limitUploads(req, res, () => processFiles(req, res, next))
    }
}

module.exports = { maxMusic, receiveFiles, uploadCover: receiveFiles() }
