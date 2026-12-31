function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error)
    if (error.type === 'entity.too.large') {
        return res.status(413).json({ message: 'Request body too large' })
    }
    if (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported') {
        return res.status(415).json({ message: 'Unsupported request encoding' })
    }
    if (error.code === 11000) {
        return res.status(409).json({ message: 'That value is already in use' })
    }
    if (error.type === 'entity.parse.failed' || error instanceof URIError ||
        error.name === 'CastError' || error.name === 'ValidationError') {
        return res.status(400).json({ message: 'Invalid request data' })
    }
    // Database and storage errors may contain credentials or request data.
    console.error('Unexpected API error', req.method, req.route?.path, error.name)
    return res.status(500).json({ message: 'Internal server error' })
}

module.exports = errorHandler
