const express = require('express')
const cookieparser = require('cookie-parser')
const authRoutes = require('./routes/auth.route')
const musicRoutes = require('./routes/music.route')
const artistRoutes = require('./routes/artist.route')
const playlistRoutes = require('./routes/playlist.route')
const albumRoutes = require('./routes/album.route')
const userRoutes = require('./routes/user.route')
const adminRoutes = require('./routes/admin.route')
const app = express()

app.use(express.json())
app.use(cookieparser())

app.use("/api/auth", authRoutes)
app.use("/api/music", musicRoutes)
app.use("/api/artists", artistRoutes)
app.use("/api/playlists", playlistRoutes)
app.use("/api/albums", albumRoutes)
app.use("/api/users", userRoutes)
app.use("/api/admin", adminRoutes)

app.use((err, req, res, next) => {
    console.error(err)
    res.status(err.status || 500).json({
        message: err.message || "Internal server error"
    })
})

module.exports = app
