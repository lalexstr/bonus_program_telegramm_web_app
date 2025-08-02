const db = require('../config/database');
const AdminLog = require('../models/AdminLog');
const NotificationService = require('./NotificationService');

class AdminService {
    // Роли
    static ROLES = {
        SUPER_ADMIN: 'super_admin',
        ADMIN: 'admin'
    };

    // Типы административных действий (используем из AdminLog)
    static ACTION_TYPES = AdminLog.ACTIONS;

    // Проверка прав администратора
    static async checkAdminPermissions(telegramId, requiredRole = null) {
        const admin = await db.get(
            `SELECT a.*, u.username, u.first_name, u.last_name 
             FROM admins a
             JOIN users u ON u.telegram_id = a.telegram_id
             WHERE a.telegram_id = ? AND a.is_active = true`,
            [telegramId]
        );

        if (!admin) {
            return { hasPermission: false, admin: null };
        }

        if (requiredRole && admin.role !== requiredRole && admin.role !== AdminService.ROLES.SUPER_ADMIN) {
            return { hasPermission: false, admin };
        }

        return { hasPermission: true, admin };
    }

    // Логирование административных действий (только операции с бонусами)
    static async logAdminAction(adminId, actionType, targetUserId = null, description = null, amount = null) {
        const adminLog = new AdminLog(adminId, actionType, targetUserId, description, amount);
        
        await db.run(
            `INSERT INTO admin_logs (
                admin_id, action_type, target_user_id, 
                description, details, created_at
            ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
                adminLog.admin_id, 
                adminLog.action, 
                adminLog.target_user_id, 
                adminLog.description,
                JSON.stringify(adminLog.toJSON()),
                adminLog.created_at
            ]
        );
    }

    // Поиск пользователей по username
    static async searchUsersByUsername(username, limit = 10) {
        const users = await db.all(
            `SELECT telegram_id, username, first_name, last_name, 
                    bonus_balance, is_blocked, created_at
             FROM users 
             WHERE username LIKE ? 
             ORDER BY username 
             LIMIT ?`,
            [`%${username}%`, limit]
        );
        return users;
    }

    // Блокировка пользователя - без логирования
    static async blockUser(adminId, targetUserId) {
        const { hasPermission, admin } = await AdminService.checkAdminPermissions(adminId, AdminService.ROLES.SUPER_ADMIN);
        if (!hasPermission) {
            throw new Error('Access denied');
        }

        const user = await db.get('SELECT * FROM users WHERE telegram_id = ?', [targetUserId]);
        if (!user) {
            throw new Error('User not found');
        }

        // Проверяем, если целевой пользователь является супер-админом
        const targetAdmin = await db.get('SELECT * FROM admins WHERE telegram_id = ? AND is_active = true', [targetUserId]);
        if (targetAdmin && targetAdmin.role === AdminService.ROLES.SUPER_ADMIN) {
            throw new Error('Cannot block super admin');
        }

        if (user.is_blocked) {
            throw new Error('User is already blocked');
        }

        await db.run(
            'UPDATE users SET is_blocked = true, updated_at = CURRENT_TIMESTAMP WHERE telegram_id = ?',
            [targetUserId]
        );

        return { success: true, message: 'User blocked successfully' };
    }

    // Разблокировка пользователя - без логирования
    static async unblockUser(adminId, targetUserId) {
        const { hasPermission } = await AdminService.checkAdminPermissions(adminId, AdminService.ROLES.SUPER_ADMIN);
        if (!hasPermission) {
            throw new Error('Access denied');
        }

        const user = await db.get('SELECT * FROM users WHERE telegram_id = ?', [targetUserId]);
        if (!user) {
            throw new Error('User not found');
        }

        if (!user.is_blocked) {
            throw new Error('User is not blocked');
        }

        await db.run(
            'UPDATE users SET is_blocked = false, updated_at = CURRENT_TIMESTAMP WHERE telegram_id = ?',
            [targetUserId]
        );

        return { success: true, message: 'User unblocked successfully' };
    }

    // Назначение администратора - без логирования
    static async promoteToAdmin(adminId, targetUserId, role = AdminService.ROLES.ADMIN) {
        const { hasPermission } = await AdminService.checkAdminPermissions(adminId, AdminService.ROLES.SUPER_ADMIN);
        if (!hasPermission) {
            throw new Error('Access denied');
        }

        const user = await db.get('SELECT * FROM users WHERE telegram_id = ?', [targetUserId]);
        if (!user) {
            throw new Error('User not found');
        }

        const existingAdmin = await db.get('SELECT * FROM admins WHERE telegram_id = ?', [targetUserId]);
        if (existingAdmin && existingAdmin.is_active && existingAdmin.role === role) {
            return { success: true, message: 'User is already an admin with this role' };
        }

        await db.run('BEGIN TRANSACTION');
        try {
            if (existingAdmin) {
                await db.run(
                    'UPDATE admins SET is_active = true, role = ?, created_by = ?, updated_at = CURRENT_TIMESTAMP WHERE telegram_id = ?',
                    [role, adminId, targetUserId]
                );
            } else {
                await db.run(
                    'INSERT INTO admins (telegram_id, role, created_by) VALUES (?, ?, ?)',
                    [targetUserId, role, adminId]
                );
            }

            await db.run('COMMIT');
            return { success: true, message: 'User promoted to admin successfully' };
        } catch (error) {
            await db.run('ROLLBACK');
            throw error;
        }
    }

    // Снятие прав администратора - без логирования
    static async demoteAdmin(adminId, targetUserId) {
        const { hasPermission } = await AdminService.checkAdminPermissions(adminId, AdminService.ROLES.SUPER_ADMIN);
        if (!hasPermission) {
            throw new Error('Access denied');
        }

        const user = await db.get('SELECT * FROM users WHERE telegram_id = ?', [targetUserId]);
        if (!user) {
            throw new Error('User not found');
        }

        const targetAdmin = await db.get('SELECT * FROM admins WHERE telegram_id = ? AND is_active = true', [targetUserId]);
        if (!targetAdmin) {
            // Если пользователь не является администратором, операция уже выполнена
            return { success: true, message: 'User is already not an admin' };
        }

        // Нельзя снимать права с супер-админа
        if (targetAdmin.role === AdminService.ROLES.SUPER_ADMIN) {
            throw new Error('Cannot demote super admin');
        }

        await db.run(
            'UPDATE admins SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE telegram_id = ?',
            [targetUserId]
        );

        return { success: true, message: 'Admin rights removed successfully' };
    }

    // Массовое начисление бонусов - с логированием
    static async massBonus(adminId, amount, description) {
        const { hasPermission } = await AdminService.checkAdminPermissions(adminId, AdminService.ROLES.SUPER_ADMIN);
        if (!hasPermission) {
            throw new Error('Access denied');
        }

        if (amount <= 0) {
            throw new Error('Amount must be positive');
        }

        // Получаем всех активных пользователей
        const users = await db.all('SELECT telegram_id FROM users WHERE is_blocked = false');

        if (users.length === 0) {
            throw new Error('No active users found');
        }

        await db.run('BEGIN TRANSACTION');
        try {
            // Обновляем баланс всех пользователей
            await db.run(
                'UPDATE users SET bonus_balance = bonus_balance + ?, updated_at = CURRENT_TIMESTAMP WHERE is_blocked = false',
                [amount]
            );

            // Создаем записи об операциях для каждого пользователя
            for (const user of users) {
                await db.run(
                    `INSERT INTO bonus_operations (
                        telegram_id, amount, operation_type,
                        description, admin_id, is_mass_operation
                    ) VALUES (?, ?, ?, ?, ?, ?)`,
                    [user.telegram_id, amount, 'add', description, adminId, true]
                );
            }

            // Логируем массовое начисление
            await AdminService.logAdminAction(
                adminId,
                AdminService.ACTION_TYPES.MASS_BONUS,
                null,
                `Массовое начисление ${amount} бонусов всем пользователям`,
                amount
            );

            await db.run('COMMIT');

            // Отправляем массовые уведомления пользователям
            try {
                const notificationService = new NotificationService();
                const userIds = users.map(user => user.telegram_id);
                const notificationResults = await notificationService.sendMassNotifications(
                    userIds, 
                    amount, 
                    description
                );
                
                console.log(`📨 Уведомления: ${notificationResults.sent} отправлено, ${notificationResults.failed} ошибок`);
            } catch (notificationError) {
                console.error('❌ Ошибка массовой отправки уведомлений:', notificationError.message);
            }

            return { 
                success: true, 
                message: 'Mass bonus operation completed',
                usersAffected: users.length,
                amount: amount
            };
        } catch (error) {
            await db.run('ROLLBACK');
            throw error;
        }
    }

    // Получение списка администраторов
    static async getAdmins() {
        const admins = await db.all(
            `SELECT a.*, u.username, u.first_name, u.last_name,
                    creator.username as created_by_username,
                    creator.first_name as created_by_first_name
             FROM admins a
             JOIN users u ON u.telegram_id = a.telegram_id
             LEFT JOIN users creator ON creator.telegram_id = a.created_by
             WHERE a.is_active = true
             ORDER BY 
                CASE 
                    WHEN a.role = 'super_admin' THEN 1 
                    WHEN a.role = 'admin' THEN 2 
                    ELSE 3 
                END,
                a.created_at`
        );
        return admins;
    }

    // Получение логов администраторов в упрощенном формате (дата, время, действие, telegram_id)
    static async getSimpleAdminLogs(limit = 100, offset = 0) {
        const logs = await db.all(
            `SELECT al.admin_id, al.action_type, al.description, al.created_at, al.target_user_id
             FROM admin_logs al
             ORDER BY al.created_at DESC
             LIMIT ? OFFSET ?`,
            [limit, offset]
        );

        return logs.map(log => {
            const adminLog = new AdminLog(log.admin_id, log.action_type, log.target_user_id, log.description);
            adminLog.created_at = log.created_at;
            
            return adminLog.formatForDisplay();
        });
    }
}

module.exports = AdminService; 