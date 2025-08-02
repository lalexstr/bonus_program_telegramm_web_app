const axios = require('axios');

class NotificationService {
    constructor() {
        this.botToken = process.env.BOT_TOKEN;
        this.apiUrl = `https://api.telegram.org/bot${this.botToken}`;
    }

    // Отправка сообщения пользователю
    async sendMessage(telegramId, message, options = {}) {
        if (!this.botToken) {
            console.log('⚠️ BOT_TOKEN не настроен, уведомление не отправлено');
            return false;
        }

        try {
            const response = await axios.post(`${this.apiUrl}/sendMessage`, {
                chat_id: telegramId,
                text: message,
                parse_mode: 'HTML',
                disable_web_page_preview: true,
                ...options
            });

            if (response.data.ok) {
                console.log(`✅ Уведомление отправлено пользователю ${telegramId}`);
                return true;
            } else {
                console.error(`❌ Ошибка отправки уведомления: ${response.data.description}`);
                return false;
            }
        } catch (error) {
            console.error(`❌ Ошибка Telegram API для пользователя ${telegramId}:`, error.message);
            return false;
        }
    }

    // Уведомление о начислении бонусов
    async notifyBonusAccrued(telegramId, amount, description = '') {
        const message = `
💰 <b>Бонусы начислены!</b>

💎 Сумма: <b>+${amount} бонусов</b>
${description ? `📝 Описание: ${description}` : ''}
⏰ Время: ${new Date().toLocaleString('ru-RU')}

🎉 Спасибо за выбор нашего салона!
        `.trim();

        return await this.sendMessage(telegramId, message);
    }

    // Уведомление о списании бонусов
    async notifyBonusDeducted(telegramId, amount, description = '') {
        const message = `
💳 <b>Бонусы списаны</b>

💎 Сумма: <b>-${amount} бонусов</b>
${description ? `📝 Описание: ${description}` : ''}
⏰ Время: ${new Date().toLocaleString('ru-RU')}

✨ Спасибо за покупку!
        `.trim();

        return await this.sendMessage(telegramId, message);
    }

    // Уведомление о массовом начислении
    async notifyMassBonus(telegramId, amount, description = '') {
        const message = `
🎁 <b>Специальный бонус!</b>

💎 Сумма: <b>+${amount} бонусов</b>
${description ? `📝 ${description}` : ''}
⏰ Время: ${new Date().toLocaleString('ru-RU')}

🌟 Это подарок от нашего салона!
💝 Используйте бонусы для следующих процедур
        `.trim();

        return await this.sendMessage(telegramId, message);
    }

    // Массовая отправка уведомлений
    async sendMassNotifications(userIds, amount, description = '') {
        const results = {
            sent: 0,
            failed: 0,
            errors: []
        };

        console.log(`📨 Отправка массовых уведомлений ${userIds.length} пользователям...`);

        for (const telegramId of userIds) {
            const success = await this.notifyMassBonus(telegramId, amount, description);
            
            if (success) {
                results.sent++;
            } else {
                results.failed++;
                results.errors.push(telegramId);
            }

            // Небольшая задержка чтобы не перегружать Telegram API
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        console.log(`📊 Результат массовой отправки: ${results.sent} успешно, ${results.failed} ошибок`);
        return results;
    }

    // Проверка что бот может отправлять сообщения
    async testBotConnection() {
        if (!this.botToken) {
            console.log('❌ BOT_TOKEN не настроен');
            return false;
        }

        try {
            const response = await axios.get(`${this.apiUrl}/getMe`);
            if (response.data.ok) {
                console.log(`✅ Бот подключен: @${response.data.result.username}`);
                return true;
            }
        } catch (error) {
            console.error('❌ Ошибка подключения к Telegram Bot API:', error.message);
        }
        return false;
    }
}

module.exports = NotificationService; 