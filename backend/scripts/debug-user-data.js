const db = require('../config/database');

async function debugUserData() {
    console.log('🔍 Отладка данных супер-админа...\n');
    
    try {
        // Получаем супер-админа из таблицы users
        const user = await db.get(
            'SELECT * FROM users WHERE telegram_id = ?',
            [999012999]
        );

        // Получаем админ роль из таблицы admins
        const adminRole = await db.get(
            'SELECT * FROM admins WHERE telegram_id = ?',
            [999012999]
        );

        console.log('👤 Данные пользователя в таблице users:');
        console.log(JSON.stringify(user, null, 2));

        console.log('\n🔑 Данные администратора в таблице admins:');
        console.log(JSON.stringify(adminRole, null, 2));

        // Проверяем других пользователей
        console.log('\n👥 Все пользователи в базе:');
        const allUsers = await db.all('SELECT telegram_id, first_name, username FROM users');
        allUsers.forEach(u => {
            console.log(`   ${u.telegram_id} - ${u.first_name} (@${u.username || 'нет'})`);
        });

        console.log('\n👨‍💼 Все администраторы в базе:');
        const allAdmins = await db.all('SELECT telegram_id, role, is_active FROM admins');
        allAdmins.forEach(a => {
            console.log(`   ${a.telegram_id} - ${a.role} (активен: ${a.is_active})`);
        });

        process.exit(0);
    } catch (error) {
        console.error('❌ Ошибка при отладке:', error);
        process.exit(1);
    }
}

debugUserData(); 