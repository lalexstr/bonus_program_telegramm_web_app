class AdminLog {
    constructor(adminId, action, targetId = null, description = null, amount = null) {
        this.admin_id = adminId;
        this.action = action;
        this.target_user_id = targetId;
        this.description = description;
        this.amount = amount;
        this.created_at = new Date().toISOString();
    }

    // Типы действий администраторов - только операции с бонусами
    static ACTIONS = {
        ADD_BONUS: 'add_bonus',
        SUBTRACT_BONUS: 'subtract_bonus',
        MASS_BONUS: 'mass_bonus'
    };

    // Форматирование для отображения
    formatForDisplay() {
        const date = new Date(this.created_at);
        const formattedDate = date.toLocaleDateString('ru-RU');
        const formattedTime = date.toLocaleTimeString('ru-RU');
        
        return {
            date: formattedDate,
            time: formattedTime,
            action: this.getActionDescription(),
            telegram_id: this.admin_id,
            target_telegram_id: this.target_user_id,
            description: this.description,
            amount: this.amount
        };
    }

    // Получение описания действия на русском языке
    getActionDescription() {
        const actionMap = {
            [AdminLog.ACTIONS.ADD_BONUS]: 'Начисление бонусов',
            [AdminLog.ACTIONS.SUBTRACT_BONUS]: 'Списание бонусов',
            [AdminLog.ACTIONS.MASS_BONUS]: 'Массовое начисление бонусов'
        };
        
        return actionMap[this.action] || this.action;
    }

    toJSON() {
        return {
            admin_id: this.admin_id,
            action: this.action,
            target_user_id: this.target_user_id,
            description: this.description,
            amount: this.amount,
            created_at: this.created_at
        };
    }
}

module.exports = AdminLog; 