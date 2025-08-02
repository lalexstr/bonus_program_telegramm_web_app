const db = require('../config/database');
const User = require('../models/User');

async function fixSuperAdminQR() {
    console.log('🔧 Исправление QR-кода супер-админа...\n');
    
    try {
        // Получаем супер-админа
        const superAdmin = await db.get(
            'SELECT * FROM users WHERE telegram_id = ?',
            [999012999]
        );

        if (!superAdmin) {
            console.log('❌ Супер-админ не найден в базе данных');
            return;
        }

        console.log('📋 Текущие данные супер-админа:');
        console.log(`   Telegram ID: ${superAdmin.telegram_id}`);
        console.log(`   Имя: ${superAdmin.first_name}`);
        console.log(`   QR-код: ${superAdmin.qr_code}`);

        // Создаем правильный QR-код
        const qrData = {
            telegram_id: superAdmin.telegram_id
        };
        const correctQRCode = Buffer.from(JSON.stringify(qrData)).toString('base64');

        // Обновляем QR-код
        await db.run(
            'UPDATE users SET qr_code = ? WHERE telegram_id = ?',
            [correctQRCode, superAdmin.telegram_id]
        );

        console.log('\n✅ QR-код успешно исправлен:');
        console.log(`   Новый QR-код: ${correctQRCode}`);
        
        // Проверяем декодирование
        const decoded = JSON.parse(Buffer.from(correctQRCode, 'base64').toString());
        console.log(`   Декодированные данные: ${JSON.stringify(decoded)}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Ошибка при исправлении QR-кода:', error);
        process.exit(1);
    }
}

fixSuperAdminQR(); 