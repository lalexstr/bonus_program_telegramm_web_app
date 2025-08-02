const db = require('../config/database');
const User = require('../models/User');
const AdminService = require('./AdminService');
const NotificationService = require('./NotificationService');

class BonusService {
    constructor() {
        this.notificationService = new NotificationService();
    }

    // Константы для расчета бонусов
    static BONUS_ACCRUAL_PERCENT = 20; // 20% от суммы покупки
    static MAX_BONUS_PAYMENT_PERCENT = 40; // максимум 40% от суммы покупки

    // Получение пользователя по QR-коду
    async getUserByQRCode(qrCode) {
        const user = await db.get(
            'SELECT * FROM users WHERE qr_code = ?',
            [qrCode]
        );
        return user;
    }

    // Расчет суммы начисления бонусов
    calculateBonusAccrual(purchaseAmount) {
        return Math.floor((purchaseAmount * BonusService.BONUS_ACCRUAL_PERCENT) / 100);
    }

    // Расчет максимально возможной суммы списания бонусов
    calculateMaxBonusPayment(purchaseAmount) {
        return Math.floor((purchaseAmount * BonusService.MAX_BONUS_PAYMENT_PERCENT) / 100);
    }

    // Расчет суммы списания бонусов
    calculateBonusPayment(purchaseAmount, currentBalance) {
        // Максимально возможная сумма списания для данной покупки (40%)
        const maxPaymentForPurchase = this.calculateMaxBonusPayment(purchaseAmount);
        
        // Если у пользователя бонусов меньше, чем максимально возможная сумма списания,
        // списываем все бонусы
        if (currentBalance <= maxPaymentForPurchase) {
            return currentBalance;
        }
        
        // Иначе списываем максимально возможную сумму (40% от покупки)
        return maxPaymentForPurchase;
    }

    // Начисление бонусов
    async accrueBonus(qrCode, purchaseAmount, adminId) {
        const user = await this.getUserByQRCode(qrCode);
        if (!user) {
            throw new Error('User not found');
        }

        const bonusAmount = this.calculateBonusAccrual(purchaseAmount);

        // Начинаем транзакцию
        await db.run('BEGIN TRANSACTION');

        try {
            // Обновляем баланс пользователя
            await db.run(
                `UPDATE users 
                 SET bonus_balance = bonus_balance + ?,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE telegram_id = ?`,
                [bonusAmount, user.telegram_id]
            );

            // Создаем запись об операции
            await db.run(
                `INSERT INTO bonus_operations (
                    telegram_id, amount, operation_type,
                    description, admin_id
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    user.telegram_id,
                    bonusAmount,
                    'add',
                    `Начисление ${bonusAmount} бонусов за покупку на сумму ${purchaseAmount}`,
                    adminId
                ]
            );

            // Логируем административное действие
            await AdminService.logAdminAction(
                adminId,
                AdminService.ACTION_TYPES.ADD_BONUS,
                user.telegram_id,
                `Начисление ${bonusAmount} бонусов пользователю ${user.username || user.first_name}`,
                bonusAmount
            );

            // Подтверждаем транзакцию
            await db.run('COMMIT');

            // Получаем обновленный баланс
            const updatedUser = await db.get(
                'SELECT bonus_balance FROM users WHERE telegram_id = ?',
                [user.telegram_id]
            );

            // Отправляем уведомление пользователю о начислении
            try {
                await this.notificationService.notifyBonusAccrued(
                    user.telegram_id,
                    bonusAmount,
                    `За покупку на сумму ${purchaseAmount} руб.`
                );
            } catch (notificationError) {
                console.error('❌ Ошибка отправки уведомления о начислении:', notificationError.message);
            }

            return {
                success: true,
                bonusAmount,
                newBalance: updatedUser.bonus_balance,
                user: {
                    telegram_id: user.telegram_id,
                    username: user.username,
                    first_name: user.first_name,
                    last_name: user.last_name
                }
            };
        } catch (error) {
            await db.run('ROLLBACK');
            throw error;
        }
    }

    // Списание бонусов
    async deductBonus(qrCode, purchaseAmount, adminId) {
        const user = await this.getUserByQRCode(qrCode);
        if (!user) {
            throw new Error('User not found');
        }

        if (user.bonus_balance <= 0) {
            throw new Error('Insufficient bonus balance');
        }

        const deductAmount = this.calculateBonusPayment(purchaseAmount, user.bonus_balance);

        // Начинаем транзакцию
        await db.run('BEGIN TRANSACTION');

        try {
            // Обновляем баланс пользователя
            await db.run(
                `UPDATE users 
                 SET bonus_balance = bonus_balance - ?,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE telegram_id = ?`,
                [deductAmount, user.telegram_id]
            );

            // Создаем запись об операции
            await db.run(
                `INSERT INTO bonus_operations (
                    telegram_id, amount, operation_type,
                    description, admin_id
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    user.telegram_id,
                    deductAmount,
                    'subtract',
                    `Списание ${deductAmount} бонусов при покупке на сумму ${purchaseAmount}`,
                    adminId
                ]
            );

            // Логируем административное действие
            await AdminService.logAdminAction(
                adminId,
                AdminService.ACTION_TYPES.SUBTRACT_BONUS,
                user.telegram_id,
                `Списание ${deductAmount} бонусов у пользователя ${user.username || user.first_name}`,
                deductAmount
            );

            // Подтверждаем транзакцию
            await db.run('COMMIT');

            // Получаем обновленный баланс
            const updatedUser = await db.get(
                'SELECT bonus_balance FROM users WHERE telegram_id = ?',
                [user.telegram_id]
            );

            // Отправляем уведомление пользователю о списании
            try {
                await this.notificationService.notifyBonusDeducted(
                    user.telegram_id,
                    deductAmount,
                    `При покупке на сумму ${purchaseAmount} руб.`
                );
            } catch (notificationError) {
                console.error('❌ Ошибка отправки уведомления о списании:', notificationError.message);
            }

            return {
                success: true,
                deductAmount,
                newBalance: updatedUser.bonus_balance,
                purchaseAmount,
                maxPossibleDeduction: this.calculateMaxBonusPayment(purchaseAmount),
                user: {
                    telegram_id: user.telegram_id,
                    username: user.username,
                    first_name: user.first_name,
                    last_name: user.last_name
                }
            };
        } catch (error) {
            await db.run('ROLLBACK');
            throw error;
        }
    }
}

module.exports = new BonusService(); 