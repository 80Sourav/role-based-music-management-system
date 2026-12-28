const jwt = require('jsonwebtoken')

function requireRole(...roles) {
    return function (req, res, next) {
        const token = req.cookies.token
        if (!token) {
            return res.status(401).json({ message: 'Unauthorized' })
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET)
            if (roles.length && !roles.includes(decoded.role)) {
                return res.status(403).json({ message: 'Sorry, you do not have access' })
            }
            req.user = decoded
            return next()
        } catch (err) {
            return res.status(401).json({ message: 'Unauthorized' })
        }
    }
}

const authUser = requireRole('user', 'artist', 'admin')
const authArtist = requireRole('artist', 'admin')
const authAdmin = requireRole('admin')

module.exports = { requireRole, authUser, authArtist, authAdmin }
