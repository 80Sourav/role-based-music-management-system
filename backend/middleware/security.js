const { rateLimit } = require('express-rate-limit')

function limitRequests(limit, windowMs) {
    return rateLimit({
        limit,
        windowMs,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { message: 'Too many requests. Please try again later.' }
    })
}

function checkOrigin(origins) {
    return (req, res, next) => {
        res.set('Cache-Control', 'no-store')
        const origin = req.get('Origin')
        const write = !['GET', 'HEAD', 'OPTIONS'].includes(req.method)
        // Clients without Origin must opt into a header that HTML forms cannot set.
        if ((origin !== undefined && !origins.has(origin)) ||
            (write && !origin && req.get('X-Orbit-Client') !== '1') ||
            req.get('Sec-Fetch-Site') === 'cross-site') {
            return res.status(403).json({ message: 'Origin not allowed' })
        }
        next()
    }
}

function checkBody(req, res, next) {
    req.body ??= {}
    const invalidField = ([key, value]) => {
        if (key.startsWith('$') || key.includes('.') || ['__proto__', 'constructor', 'prototype'].includes(key)) {
            return true
        }
        // The queue is the only endpoint that needs an array of IDs.
        if (key === 'ids' && req.path === '/api/music/queue' && Array.isArray(value)) {
            return value.length > 100 || value.some(id => typeof id !== 'string')
        }
        return value !== null && typeof value === 'object'
    }
    if (Array.isArray(req.body) || Object.entries(req.body).some(invalidField)) {
        return res.status(400).json({ message: 'Invalid request fields' })
    }
    next()
}

module.exports = { checkOrigin, checkBody, limitRequests }
