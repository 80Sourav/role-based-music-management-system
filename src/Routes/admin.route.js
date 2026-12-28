const express = require('express')
const adminController = require('../Controller/admin.controller')
const authMiddleware = require('../Middleware/auth.middleware')

const router = express.Router()

router.use(authMiddleware.authAdmin)

router.get('/users', adminController.listUsers)
router.patch('/users/:id/artist-approval', adminController.reviewArtistRequest)
router.delete('/tracks/:id', adminController.deleteTrackAsAdmin)

module.exports = router
