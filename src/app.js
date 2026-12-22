const express = require('express')
const cookieparser = require('cookie-parser')
const authRoutes = require('./Routes/auth.route')
const musicRoutes = require('./Routes/music.route')
const artistRoutes = require('./Routes/artist.route')
const app = express()

app.use(express.json())
app.use(cookieparser())

app.use("/api/auth", authRoutes)
app.use("/api/music", musicRoutes)
app.use("/api/artists", artistRoutes)

app.use((err, req, res, next) => {
    console.error(err)
    res.status(err.status || 500).json({
        message: err.message || "Internal server error"
    })
})

module.exports = app
