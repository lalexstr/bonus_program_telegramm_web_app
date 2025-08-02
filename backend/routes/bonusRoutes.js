const express = require('express');
const router = express.Router();
const BonusController = require('../controllers/BonusController');

// Получение QR-кода пользователя
router.get('/qr-code/:telegramId', BonusController.getQRCode);

// Получение истории операций
router.get('/history/:telegramId', BonusController.getHistory);

// Получение текущего баланса
router.get('/balance/:telegramId', BonusController.getBalance);

// Предварительный расчет бонусов
router.get('/calculate', BonusController.calculateBonus);

// Начисление бонусов
router.post('/accrue', BonusController.accrueBonus);

// Списание бонусов
router.post('/deduct', BonusController.deductBonus);

module.exports = router; 