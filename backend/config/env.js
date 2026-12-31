const path = require('node:path')

function loadEnv() {
    require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true })
}

function readConfig(env = process.env) {
    const production = env.NODE_ENV === 'production'
    if (env.NODE_ENV && !['production', 'development', 'test'].includes(env.NODE_ENV)) {
        throw new Error('Set NODE_ENV to production, development or test.')
    }
    for (const key of ['MONGO_URI', 'JWT_SECRET', 'IMAGEKIT_KEY']) {
        if (!env[key]?.trim()) throw new Error('Missing ' + key + ' in the backend environment.')
    }
    if (Buffer.byteLength(env.JWT_SECRET.trim()) < 32) {
        throw new Error('JWT_SECRET must contain at least 32 random bytes.')
    }

    const port = Number(env.PORT || 3000)
    const proxyHops = Number(env.TRUST_PROXY_HOPS || 0)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.')
    if (!Number.isSafeInteger(proxyHops) || proxyHops < 0) throw new Error('Invalid TRUST_PROXY_HOPS.')

    const origins = new Set()
    if (env.FRONTEND_URL || production) {
        const url = URL.parse(env.FRONTEND_URL)
        if (!url || !['https:', 'http:'].includes(url.protocol) ||
            (production && url.protocol !== 'https:') || url.username || url.password ||
            url.pathname !== '/' || url.search || url.hash || url.host.includes('*')) {
            throw new Error('Set FRONTEND_URL to one exact origin. Production requires HTTPS.')
        }
        origins.add(url.origin)
    } else {
        for (const host of ['localhost', '127.0.0.1']) {
            for (const p of [5173, 4173, port]) origins.add('http://' + host + ':' + p)
        }
    }

    return { production, port, proxyHops, origins }
}

module.exports = { loadEnv, readConfig }
