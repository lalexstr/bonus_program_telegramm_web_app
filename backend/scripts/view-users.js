const db = require('../config/database');

async function viewUsers() {
    console.log('📋 Загрузка пользователей из базы данных...\n');
    
    try {
        // Получаем всех пользователей с информацией об админах
        const users = await db.all(`
            SELECT 
                u.id,
                u.telegram_id,
                u.username,
                u.first_name,
                u.last_name,
                u.bonus_balance,
                u.is_blocked,
                u.created_at,
                a.role as admin_role,
                a.is_active as admin_active
            FROM users u
            LEFT JOIN admins a ON u.telegram_id = a.telegram_id
            ORDER BY u.created_at DESC
        `);

        if (users.length === 0) {
            console.log('❌ Пользователи не найдены в базе данных');
            return;
        }

        console.log(`📊 Найдено пользователей: ${users.length}\n`);
        console.log('━'.repeat(120));
        console.log(
            '| ID'.padEnd(5) +
            '| Telegram ID'.padEnd(15) +
            '| Username'.padEnd(20) +
            '| Имя'.padEnd(25) +
            '| Баланс'.padEnd(10) +
            '| Роль'.padEnd(15) +
            '| Статус'.padEnd(10) +
            '| Дата регистрации'.padEnd(20) + '|'
        );
        console.log('━'.repeat(120));

        users.forEach(user => {
            const username = user.username ? `@${user.username}` : 'не указан';
            const fullName = `${user.first_name} ${user.last_name || ''}`.trim();
            const role = user.admin_role || 'пользователь';
            const status = user.is_blocked ? '🚫 заблокирован' : 
                          (user.admin_active === false ? '⏸️ неактивен' : '✅ активен');
            const regDate = new Date(user.created_at).toLocaleDateString('ru-RU');

            console.log(
                `| ${user.id.toString().padEnd(3)} ` +
                `| ${user.telegram_id.toString().padEnd(13)} ` +
                `| ${username.substring(0, 18).padEnd(18)} ` +
                `| ${fullName.substring(0, 23).padEnd(23)} ` +
                `| ${user.bonus_balance.toString().padEnd(8)} ` +
                `| ${role.padEnd(13)} ` +
                `| ${status.padEnd(8)} ` +
                `| ${regDate.padEnd(18)} |`
            );
        });

        console.log('━'.repeat(120));

        // Статистика
        const stats = {
            total: users.length,
            regular: users.filter(u => !u.admin_role).length,
            admins: users.filter(u => u.admin_role === 'admin').length,
            superAdmins: users.filter(u => u.admin_role === 'super_admin').length,
            blocked: users.filter(u => u.is_blocked).length,
            totalBonuses: users.reduce((sum, u) => sum + u.bonus_balance, 0)
        };

        console.log('\n📈 Статистика:');
        console.log(`   👥 Всего пользователей: ${stats.total}`);
        console.log(`   👤 Обычные пользователи: ${stats.regular}`);
        console.log(`   👨‍💼 Администраторы: ${stats.admins}`);
        console.log(`   👑 Супер-администраторы: ${stats.superAdmins}`);
        console.log(`   🚫 Заблокированные: ${stats.blocked}`);
        console.log(`   💰 Общий баланс бонусов: ${stats.totalBonuses}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Ошибка при получении пользователей:', error);
        process.exit(1);
    }
}

viewUsers(); 