const { loadEnv, readConfig } = require('./config/env')
const connectDB = require('./config/db')

async function start() {
    loadEnv()
    const config = readConfig()
    // Only load the API and storage client after validating server secrets.
    const createApp = require('./app')
    const app = createApp(config)
    try {
        await connectDB()
    } catch {
        throw new Error('Database connection failed. Check MONGO_URI and database access.')
    }

    const host = config.production ? '0.0.0.0' : '127.0.0.1'
    app.listen(config.port, host, (error) => {
        if (error) {
            console.error('Could not listen on port ' + config.port)
            process.exit(1)
        }
        console.log('Music API listening on port ' + config.port)
    })
}

start().catch(error => {
    console.error(error.message)
    process.exit(1)
})
