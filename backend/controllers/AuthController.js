const crypto = require('crypto');
const User = require('../models/User');
const db = require('../config/database');

class AuthController {
    // Проверка данных Telegram Web App
    verifyTelegramWebAppData(initData) {
        // РЕЖИМ РАЗРАБОТКИ: Если это локальная разработка, пропускаем все проверки
        if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
            console.log('⚠️ Режим разработки: проверка подписи Telegram пропущена');
            return true;
        }
        
        // Проверяем что BOT_TOKEN настроен (только для продакшина)
        if (!process.env.BOT_TOKEN) {
            console.error('❌ BOT_TOKEN не настроен в переменных окружения');
            return false;
        }
        
        try {
            const searchParams = new URLSearchParams(initData);
            
            // Получаем все необходимые поля
            const hash = searchParams.get('hash');
            const authDate = searchParams.get('auth_date');
            const userData = searchParams.get('user');
            
            if (!hash || !authDate || !userData) {
                return false;
            }

            // Создаем массив для проверки
            const dataCheckArr = [];
            searchParams.forEach((val, key) => {
                if (key !== 'hash') {
                    dataCheckArr.push(`${key}=${val}`);
                }
            });
            
            // Создаем строку для проверки
            const dataCheckString = dataCheckArr.sort().join('\n');
            
            // Создаем секретный ключ
            const secretKey = crypto.createHash('sha256')
                .update(process.env.BOT_TOKEN)
                .digest();
            
            // Создаем хеш для проверки
            const hmac = crypto.createHmac('sha256', secretKey)
                .update(dataCheckString)
                .digest('hex');
            
            return hmac === hash;
        } catch (error) {
            console.error('❌ Ошибка проверки подписи Telegram Web App:', error.message);
            return false;
        }
    }

    // Авторизация через Telegram Web App
    async auth(req, res) {
        const initData = req.body.initData;
        
        if (!initData) {
            return res.status(400).json({
                success: false,
                message: 'No initData provided'
            });
        }

        if (!this.verifyTelegramWebAppData(initData)) {
            return res.status(401).json({
                success: false,
                message: 'Invalid authentication data'
            });
        }

        try {
            // Создаем экземпляр пользователя
            const user = new User(initData);
            
            // Проверяем, существует ли пользователь
            const existingUser = await db.get(
                'SELECT * FROM users WHERE telegram_id = ?',
                [user.telegram_id]
            );

            let userData = user.toJSON();

            if (!existingUser) {
                // Генерируем QR-код для нового пользователя
                const qrCode = user.generateInitialQRCode();
                
                // Добавляем нового пользователя
                await db.run(
                    `INSERT INTO users (
                        telegram_id, username, first_name, last_name,
                        language_code, allows_write_to_pm, photo_url,
                        auth_date, qr_code, bonus_balance
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        user.telegram_id, user.username, user.first_name, user.last_name,
                        user.language_code, user.allows_write_to_pm, user.photo_url,
                        user.auth_date, qrCode, 0
                    ]
                );

                userData.qr_code = qrCode;
                userData.bonus_balance = 0;
            } else {
                // Обновляем данные существующего пользователя
                await db.run(
                    `UPDATE users SET 
                        username = ?, first_name = ?, last_name = ?,
                        language_code = ?, allows_write_to_pm = ?, photo_url = ?,
                        auth_date = ?
                    WHERE telegram_id = ?`,
                    [
                        user.username, user.first_name, user.last_name,
                        user.language_code, user.allows_write_to_pm, user.photo_url,
                        user.auth_date, user.telegram_id
                    ]
                );

                userData.qr_code = existingUser.qr_code;
                userData.bonus_balance = existingUser.bonus_balance;
                userData.is_blocked = existingUser.is_blocked || false;
                userData.created_at = existingUser.created_at;

                // Получаем роль из таблицы admins
                const adminRole = await db.get(
                    'SELECT role, is_active FROM admins WHERE telegram_id = ? AND is_active = true',
                    [user.telegram_id]
                );
                userData.role = adminRole ? adminRole.role : 'user';
            }

            // Возвращаем пользователя клиенту
            res.json({
                success: true,
                user: userData
            });
        } catch (error) {
            console.error('Database error:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }
}

module.exports = new AuthController(); 