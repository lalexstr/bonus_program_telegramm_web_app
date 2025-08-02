class BonusOperation {
    constructor(data) {
        this.id = data.id;
        this.telegram_id = data.telegram_id;
        this.amount = data.amount;
        this.operation_type = data.operation_type; // 'add' или 'subtract'
        this.description = data.description;
        this.admin_id = data.admin_id; // ID администратора, который выполнил операцию
        this.created_at = data.created_at || new Date();
    }

    toJSON() {
        return {
            id: this.id,
            telegram_id: this.telegram_id,
            amount: this.amount,
            operation_type: this.operation_type,
            description: this.description,
            admin_id: this.admin_id,
            created_at: this.created_at
        };
    }
}

module.exports = BonusOperation; 