const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/AuthController');

// Авторизация через Telegram Web App
router.post('/telegram', AuthController.auth.bind(AuthController));

module.exports = router; 