const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class Database {
    constructor() {
        this.db = new sqlite3.Database(path.join(__dirname, '../db/users.db'), (err) => {
            if (err) {
                console.error('Error opening database:', err);
            } else {
                console.log('Connected to SQLite database');
                this.init();
            }
        });
    }

    init() {
        // Создаем таблицу пользователей
        this.db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY,
                telegram_id INTEGER UNIQUE,
                username TEXT,
                first_name TEXT,
                last_name TEXT,
                language_code TEXT,
                allows_write_to_pm BOOLEAN,
                photo_url TEXT,
                auth_date INTEGER,
                qr_code TEXT UNIQUE,
                bonus_balance INTEGER DEFAULT 0,
                is_blocked BOOLEAN DEFAULT false,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Создаем таблицу для истории операций с бонусами
        this.db.run(`
            CREATE TABLE IF NOT EXISTS bonus_operations (
                id INTEGER PRIMARY KEY,
                telegram_id INTEGER,
                amount INTEGER,
                operation_type TEXT,
                description TEXT,
                admin_id INTEGER,
                is_mass_operation BOOLEAN DEFAULT false,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (telegram_id) REFERENCES users (telegram_id)
            )
        `);

        // Создаем таблицу администраторов с ролями
        this.db.run(`
            CREATE TABLE IF NOT EXISTS admins (
                id INTEGER PRIMARY KEY,
                telegram_id INTEGER UNIQUE,
                role TEXT DEFAULT 'admin',
                is_active BOOLEAN DEFAULT true,
                created_by INTEGER,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (telegram_id) REFERENCES users (telegram_id),
                FOREIGN KEY (created_by) REFERENCES users (telegram_id)
            )
        `);

        // Создаем таблицу для логов административных действий
        this.db.run(`
            CREATE TABLE IF NOT EXISTS admin_logs (
                id INTEGER PRIMARY KEY,
                admin_id INTEGER,
                action_type TEXT,
                target_user_id INTEGER,
                description TEXT,
                details TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (admin_id) REFERENCES users (telegram_id),
                FOREIGN KEY (target_user_id) REFERENCES users (telegram_id)
            )
        `);
    }

    // Метод для выполнения запросов
    run(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) reject(err);
                else resolve(this);
            });
        });
    }

    // Метод для получения одной записи
    get(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, result) => {
                if (err) reject(err);
                else resolve(result);
            });
        });
    }

    // Метод для получения нескольких записей
    all(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }
}

module.exports = new Database(); 