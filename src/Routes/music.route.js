const express = require ("express")
const musicController = require("../Controller/music.controller")
const authMiddleware= require('../Middleware/auth.middleware')
const router = express.Router();
const uploadMusic = require('../Middleware/musicUpload')

router.post("/upload", authMiddleware.authArtist, uploadMusic, musicController.createMusic)
router.get("/",authMiddleware.authUser,musicController.getAllMusic)
module.exports=router