const imageKit = require("@imagekit/nodejs")
const { extname } = require("node:path")

const imageKitClient = new imageKit({
    privateKey: process.env.IMAGEKIT_KEY
})

async function uploadFile(file, originalName = "") {
    const ext = extname(originalName).toLowerCase()
    const result = await imageKitClient.files.upload({
        file,
        fileName: "music-" + Date.now() + ext
    })
    return result
}

async function deleteFile(fileId) {
    if (!fileId) return
    await imageKitClient.files.delete(fileId)
}

module.exports = { uploadFile, deleteFile }
