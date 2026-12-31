const userModel = require('../models/user.model')
const { readAccessToken } = require('../services/session.service')

function requireRole(...roles) {
    return async function (req, res, next) {
        const token = readAccessToken(req.cookies.token)
        if (!token) return res.status(401).json({ message: 'Unauthorized' })

        // Look up the current session and role so logout and permission changes apply immediately.
        const user = await userModel.findOne({ _id: token.id, sessionId: token.sid })
            .select('username email role artistStatus')
        if (!user) return res.status(401).json({ message: 'Unauthorized' })
        if (roles.length && !roles.includes(user.role)) {
            return res.status(403).json({ message: 'Sorry, you do not have access' })
        }
        req.user = user
        req.sessionId = token.sid
        next()
    }
}

const authUser = requireRole('user', 'artist', 'admin')
const authArtist = requireRole('artist', 'admin')
const authAdmin = requireRole('admin')

module.exports = { requireRole, authUser, authArtist, authAdmin }
