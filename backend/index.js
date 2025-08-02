require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bonusRoutes = require('./routes/bonusRoutes');
const authRoutes = require('./routes/authRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');
const db = require('./config/database'); // База данных инициализируется при импорте
const NotificationService = require('./services/NotificationService');

const app = express();
const port = process.env.PORT || 3000;

// CORS настройки
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',').map(origin => origin.trim()) || ['http://localhost:5173'];
console.log('🔧 CORS настройки:', {
    ALLOWED_ORIGINS_raw: process.env.ALLOWED_ORIGINS,
    allowedOrigins: allowedOrigins
});

const corsOptions = {
    origin: function (origin, callback) {
        console.log(`🌐 CORS запрос от origin: "${origin}"`);
        console.log(`📋 Разрешенные origins:`, allowedOrigins);
        
        // Разрешаем запросы без origin (например, Postman, мобильные приложения)
        if (!origin) {
            console.log('✅ Запрос без origin - разрешаем');
            return callback(null, true);
        }
        
        if (allowedOrigins.includes(origin)) {
            console.log('✅ Origin разрешен');
            callback(null, true);
        } else {
            console.log('❌ Origin НЕ разрешен');
            callback(new Error('Блокировано CORS политикой'));
        }
    },
    methods: ['POST', 'GET', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Telegram-User-ID'],
    credentials: true,
    optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(express.json());


// Подключаем роуты
app.use('/api/auth', authRoutes);
app.use('/api/bonus', bonusRoutes);
app.use('/api/super-admin', superAdminRoutes);

app.listen(port, async () => {
    console.log(`🚀 Server is running on port ${port}`);
    console.log(`💾 Database initialized successfully`);
    
    // Проверка подключения Telegram бота
    try {
        const notificationService = new NotificationService();
        await notificationService.testBotConnection();
    } catch (error) {
        console.warn('⚠️ Telegram bot connection test failed:', error.message);
        console.log('🔧 This is normal in development mode without BOT_TOKEN');
    }
}); 