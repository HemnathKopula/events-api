const express = require('express');
const cors = require('cors');
const path = require('path');
const { connectDB } = require('./models/db');
const eventRoutes = require('./routes/events');
const nudgeRoutes = require('./routes/nudges'); // NEW IMPORT
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/v3/app', eventRoutes);
app.use('/api/v3/app', nudgeRoutes); // NEW ROUTE

app.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'OK', 
        message: 'Events & Nudges API is running',
        timestamp: new Date().toISOString()
    });
});

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ 
        error: 'Something went wrong!',
        message: err.message 
    });
});

app.use((req, res) => {
    res.status(404).json({ 
        error: 'Route not found',
        path: req.originalUrl,
        method: req.method
    });
});

const PORT = process.env.PORT || 3000;

connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`🚀 Server running on port ${PORT}`);
        console.log(`📍 Health check: http://localhost:${PORT}/health`);
        console.log(`📍 Events API: http://localhost:${PORT}/api/v3/app/events`);
        console.log(`📍 Nudges API: http://localhost:${PORT}/api/v3/app/nudges`);
        console.log(`📁 Static files: http://localhost:${PORT}/uploads`);
    });
}).catch(error => {
    console.error('Failed to start server:', error);
    process.exit(1);
});
