const express = require('express');
const router = express.Router();
const SuperAdminController = require('../controllers/SuperAdminController');

// Поиск пользователей
router.get('/search-users', SuperAdminController.searchUsers);

// Управление пользователями
router.post('/block-user', SuperAdminController.blockUser);
router.post('/unblock-user', SuperAdminController.unblockUser);

// Управление администраторами
router.post('/promote-admin', SuperAdminController.promoteToAdmin);
router.post('/demote-admin', SuperAdminController.demoteAdmin);
router.get('/admins', SuperAdminController.getAdmins);

// Массовые операции
router.post('/mass-bonus', SuperAdminController.massBonus);

// Логи (только упрощенные)
router.get('/simple-logs', SuperAdminController.getSimpleAdminLogs);

module.exports = router; 