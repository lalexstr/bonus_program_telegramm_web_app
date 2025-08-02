const AdminService = require('../services/AdminService');

class SuperAdminController {
    // Поиск пользователей по username - без логирования
    async searchUsers(req, res) {
        try {
            const { username, admin_id } = req.query;

            if (!username || !admin_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            const { hasPermission } = await AdminService.checkAdminPermissions(admin_id, AdminService.ROLES.SUPER_ADMIN);
            if (!hasPermission) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const users = await AdminService.searchUsersByUsername(username);

            res.json({
                success: true,
                users: users
            });
        } catch (error) {
            console.error('Error searching users:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Блокировка пользователя
    async blockUser(req, res) {
        try {
            const { admin_id, target_user_id } = req.body;

            if (!admin_id || !target_user_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            const result = await AdminService.blockUser(admin_id, target_user_id);
            res.json(result);
        } catch (error) {
            console.error('Error blocking user:', error);
            let status = 500;
            if (error.message === 'Access denied') status = 403;
            if (error.message === 'User not found') status = 404;
            if (error.message === 'User is already blocked') status = 400;

            res.status(status).json({
                success: false,
                message: error.message
            });
        }
    }

    // Разблокировка пользователя
    async unblockUser(req, res) {
        try {
            const { admin_id, target_user_id } = req.body;

            if (!admin_id || !target_user_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            const result = await AdminService.unblockUser(admin_id, target_user_id);
            res.json(result);
        } catch (error) {
            console.error('Error unblocking user:', error);
            let status = 500;
            if (error.message === 'Access denied') status = 403;
            if (error.message === 'User not found') status = 404;
            if (error.message === 'User is not blocked') status = 400;

            res.status(status).json({
                success: false,
                message: error.message
            });
        }
    }

    // Назначение администратора
    async promoteToAdmin(req, res) {
        try {
            const { admin_id, target_user_id, role = 'admin' } = req.body;

            if (!admin_id || !target_user_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            const result = await AdminService.promoteToAdmin(admin_id, target_user_id, role);
            res.json(result);
        } catch (error) {
            console.error('Error promoting user:', error);
            let status = 500;
            if (error.message === 'Access denied') status = 403;
            if (error.message === 'User not found') status = 404;
            if (error.message === 'User is already an admin') status = 400;

            res.status(status).json({
                success: false,
                message: error.message
            });
        }
    }

    // Снятие прав администратора
    async demoteAdmin(req, res) {
        try {
            const { admin_id, target_user_id } = req.body;

            if (!admin_id || !target_user_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            const result = await AdminService.demoteAdmin(admin_id, target_user_id);
            res.json(result);
        } catch (error) {
            console.error('Error demoting admin:', error);
            let status = 500;
            if (error.message === 'Access denied') status = 403;
            if (error.message === 'User not found') status = 404;
            if (error.message === 'User is not an admin') status = 400;
            if (error.message === 'Cannot demote super admin') status = 400;

            res.status(status).json({
                success: false,
                message: error.message
            });
        }
    }

    // Массовое начисление бонусов (с логированием)
    async massBonus(req, res) {
        try {
            const { admin_id, amount, description } = req.body;

            if (!admin_id || !amount || !description) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields'
                });
            }

            const result = await AdminService.massBonus(admin_id, amount, description);
            res.json(result);
        } catch (error) {
            console.error('Error in mass bonus operation:', error);
            let status = 500;
            if (error.message === 'Access denied') status = 403;
            if (error.message === 'Amount must be positive') status = 400;
            if (error.message === 'No active users found') status = 400;

            res.status(status).json({
                success: false,
                message: error.message
            });
        }
    }

    // Получение списка администраторов - без логирования
    async getAdmins(req, res) {
        try {
            const { admin_id } = req.query;

            if (!admin_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing admin_id'
                });
            }

            const { hasPermission } = await AdminService.checkAdminPermissions(admin_id, AdminService.ROLES.SUPER_ADMIN);
            if (!hasPermission) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const admins = await AdminService.getAdmins();

            res.json({
                success: true,
                admins: admins
            });
        } catch (error) {
            console.error('Error getting admins:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }

    // Получение логов в упрощенном формате - без логирования
    async getSimpleAdminLogs(req, res) {
        try {
            const { admin_id, limit = 100, offset = 0 } = req.query;

            if (!admin_id) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing admin_id'
                });
            }

            const { hasPermission } = await AdminService.checkAdminPermissions(admin_id, AdminService.ROLES.SUPER_ADMIN);
            if (!hasPermission) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const logs = await AdminService.getSimpleAdminLogs(parseInt(limit), parseInt(offset));

            res.json({
                success: true,
                logs: logs
            });
        } catch (error) {
            console.error('Error getting simple admin logs:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }
}

module.exports = new SuperAdminController(); 