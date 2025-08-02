const db = require('../config/database');
const BonusOperation = require('../models/BonusOperation');
const BonusService = require('../services/BonusService');
const AdminService = require('../services/AdminService');

class BonusController {
    // Получение QR-кода пользователя
    async getQRCode(req, res) {
        try {
            const telegramId = req.params.telegramId;
            
            const user = await db.get(
                'SELECT qr_code, username, first_name, last_name FROM users WHERE telegram_id = ?',
                [telegramId]
            );

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            res.json({
                success: true,
                qr_code: user.qr_code,
                user_info: {
                    username: user.username,
                    first_name: user.first_name,
                    last_name: user.last_name
                }
            });
        } catch (error) {
            console.error('Error getting QR code:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Получение истории операций пользователя
    async getHistory(req, res) {
        try {
            const telegramId = req.params.telegramId;
            
            const operations = await db.all(
                `SELECT * FROM bonus_operations 
                 WHERE telegram_id = ? 
                 ORDER BY created_at DESC`,
                [telegramId]
            );

            const history = operations.map(op => new BonusOperation(op).toJSON());

            res.json({
                success: true,
                history: history
            });
        } catch (error) {
            console.error('Error getting bonus history:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Получение текущего баланса пользователя
    async getBalance(req, res) {
        try {
            const telegramId = req.params.telegramId;
            
            const user = await db.get(
                'SELECT bonus_balance FROM users WHERE telegram_id = ?',
                [telegramId]
            );

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }

            res.json({
                success: true,
                balance: user.bonus_balance
            });
        } catch (error) {
            console.error('Error getting bonus balance:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Начисление бонусов
    async accrueBonus(req, res) {
        try {
            const { qr_code, purchase_amount, admin_id } = req.body;

            if (!qr_code || !purchase_amount || !admin_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            // Проверяем права администратора через AdminService
            const { hasPermission } = await AdminService.checkAdminPermissions(admin_id);
            if (!hasPermission) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const result = await BonusService.accrueBonus(qr_code, purchase_amount, admin_id);
            res.json(result);
        } catch (error) {
            console.error('Error accruing bonus:', error);
            res.status(error.message === 'User not found' ? 404 : 500).json({
                success: false,
                message: error.message || 'Internal server error'
            });
        }
    }

    // Списание бонусов
    async deductBonus(req, res) {
        try {
            const { qr_code, purchase_amount, admin_id } = req.body;

            if (!qr_code || !purchase_amount || !admin_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            // Проверяем права администратора через AdminService
            const { hasPermission } = await AdminService.checkAdminPermissions(admin_id);
            if (!hasPermission) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const result = await BonusService.deductBonus(qr_code, purchase_amount, admin_id);
            res.json(result);
        } catch (error) {
            console.error('Error deducting bonus:', error);
            let status = 500;
            if (error.message === 'User not found') status = 404;
            if (error.message === 'Insufficient bonus balance') status = 400;
            
            res.status(status).json({
                success: false,
                message: error.message || 'Internal server error'
            });
        }
    }

    // Предварительный расчет бонусов (только для админов)
    async calculateBonus(req, res) {
        try {
            const { operation_type, purchase_amount, qr_code, admin_id } = req.query;

            if (!operation_type || !purchase_amount || !admin_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields (operation_type, purchase_amount, admin_id)'
                });
            }

            // Проверяем права администратора (обязательно)
            const { hasPermission } = await AdminService.checkAdminPermissions(admin_id);
            if (!hasPermission) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Admin privileges required.'
                });
            }

            let result;
            if (operation_type === 'accrue') {
                const bonusAmount = BonusService.calculateBonusAccrual(Number(purchase_amount));
                result = {
                    success: true,
                    operation_type: 'accrue',
                    purchase_amount: Number(purchase_amount),
                    bonus_amount: bonusAmount
                };
            } else if (operation_type === 'deduct') {
                const maxDeduct = BonusService.calculateMaxBonusPayment(Number(purchase_amount));
                result = {
                    success: true,
                    operation_type: 'deduct',
                    purchase_amount: Number(purchase_amount),
                    max_bonus_payment: maxDeduct
                };

                // Если передан QR-код, получаем информацию о пользователе для более точного расчета
                if (qr_code) {
                    try {
                        const user = await BonusService.getUserByQRCode(qr_code);
                        if (user) {
                            const actualDeduct = BonusService.calculateBonusPayment(
                                Number(purchase_amount), 
                                user.bonus_balance
                            );
                            result.user_info = {
                                username: user.username,
                                first_name: user.first_name,
                                current_balance: user.bonus_balance,
                                actual_deduction: actualDeduct
                            };
                        }
                    } catch (error) {
                        // Если пользователь не найден по QR-коду, продолжаем без дополнительной информации
                        console.log('User not found by QR code for calculation');
                    }
                }
            } else {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid operation type. Use "accrue" or "deduct"'
                });
            }

            res.json(result);
        } catch (error) {
            console.error('Error calculating bonus:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }
}

module.exports = new BonusController(); 