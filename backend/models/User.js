class User {
    constructor(initData) {
        // Парсим данные из initData Telegram Web App
        const data = this.parseInitData(initData);
        
        this.telegram_id = data.id;
        this.username = data.username || null;
        this.first_name = data.first_name;
        this.last_name = data.last_name || null;
        this.language_code = data.language_code;
        this.allows_write_to_pm = data.allows_write_to_pm;
        this.photo_url = data.photo_url || null;
        this.auth_date = data.auth_date;
    }

    parseInitData(initData) {
        try {
            const searchParams = new URLSearchParams(initData);
            const userStr = searchParams.get('user');
            if (!userStr) {
                throw new Error('No user data in initData');
            }
            return JSON.parse(decodeURIComponent(userStr));
        } catch (error) {
            console.error('Error parsing initData:', error);
            // Если не удалось распарсить, возвращаем данные как есть
            return initData;
        }
    }

    // Генерируем QR-код только для нового пользователя
    generateInitialQRCode() {
        // Генерируем уникальный код, который будет использоваться всегда
        const uniqueCode = `${this.telegram_id}_${Date.now()}`;
        
        // Создаем объект с данными для QR-кода
        const qrData = {
            code: uniqueCode,
            telegram_id: this.telegram_id
        };

        return Buffer.from(JSON.stringify(qrData)).toString('base64');
    }

    // Метод для извлечения уникального кода из QR-кода
    static extractCodeFromQR(qrCode) {
        try {
            const decodedData = JSON.parse(Buffer.from(qrCode, 'base64').toString());
            return decodedData.code;
        } catch (error) {
            console.error('Error extracting code from QR:', error);
            return null;
        }
    }

    toJSON() {
        return {
            telegram_id: this.telegram_id,
            username: this.username,
            first_name: this.first_name,
            last_name: this.last_name,
            language_code: this.language_code,
            allows_write_to_pm: this.allows_write_to_pm,
            photo_url: this.photo_url,
            auth_date: this.auth_date
        };
    }
}

module.exports = User;