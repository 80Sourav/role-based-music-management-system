const express = require('express')
const helmet = require('helmet')
const cookieParser = require('cookie-parser')
const { checkOrigin, checkBody, limitRequests } = require('./middleware/security')
const errorHandler = require('./middleware/error.middleware')
const authRoutes = require('./routes/auth.route')
const musicRoutes = require('./routes/music.route')
const artistRoutes = require('./routes/artist.route')
const playlistRoutes = require('./routes/playlist.route')
const albumRoutes = require('./routes/album.route')
const userRoutes = require('./routes/user.route')
const adminRoutes = require('./routes/admin.route')

function createApp({ production, origins, proxyHops }) {
    const app = express()
    if (proxyHops) app.set('trust proxy', proxyHops)
    app.disable('x-powered-by')
    app.use(helmet({ strictTransportSecurity: production }))
    app.use(checkOrigin(origins))
    app.use('/api', limitRequests(300, 60 * 1000))
    app.use(express.json({ limit: '32kb' }))
    app.use(checkBody)
    app.use(cookieParser())

    app.use('/api/auth', authRoutes)
    app.use('/api/music', musicRoutes)
    app.use('/api/artists', artistRoutes)
    app.use('/api/playlists', playlistRoutes)
    app.use('/api/albums', albumRoutes)
    app.use('/api/users', userRoutes)
    app.use('/api/admin', adminRoutes)

    app.use((req, res) => res.status(404).json({ message: 'Route not found' }))
    app.use(errorHandler)
    return app
}

module.exports = createApp
