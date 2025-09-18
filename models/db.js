const { MongoClient } = require('mongodb');
require('dotenv').config();

let db;
let client;

const connectDB = async () => {
    try {
        client = new MongoClient(process.env.DATABASE_URL, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });

        await client.connect();
        
        db = client.db();
        
        console.log('Connected to MongoDB successfully');
        
        await db.admin().ping();
        console.log('MongoDB ping successful');
        
        return db;
    } catch (error) {
        console.error('Database connection failed:', error);
        process.exit(1);
    }
};

const getDB = () => {
    if (!db) {
        throw new Error('Database not connected. Call connectDB first.');
    }
    return db;
};

const closeDB = async () => {
    if (client) {
        await client.close();
        console.log('Database connection closed');
    }
};

process.on('SIGINT', async () => {
    await closeDB();
    process.exit(0);
});

module.exports = { connectDB, getDB, closeDB };
