const storage = require('./storage.service')

// A failed cleanup must never turn a committed save into a failed request.
async function discardFile(id) {
    if (!id) return
    try {
        await storage.deleteFile(id)
    } catch (error) {
        console.error('ImageKit cleanup failed', id, error.message)
    }
}

async function saveWithCover(document, req) {
    const oldId = document.coverFileId
    let uploaded
    try {
        if (req.cover) {
            uploaded = await storage.uploadFile(req.cover.toString('base64'), 'cover.webp')
            if (!uploaded.url || !uploaded.fileId) throw new Error('Cover upload failed')
            document.coverImage = uploaded.url
            document.coverFileId = uploaded.fileId
        } else if (req.body.coverImage !== undefined) {
            const url = typeof req.body.coverImage === 'string' ? req.body.coverImage.trim() : ''
            if (url !== document.coverImage) {
                document.coverImage = url || null
                document.coverFileId = null
            }
        }
        await document.save()
    } catch (error) {
        await discardFile(uploaded?.fileId)
        throw error
    }
    if (oldId !== document.coverFileId) await discardFile(oldId)
}

module.exports = { saveWithCover, discardFile }
