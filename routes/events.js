const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getDB } = require('../models/db');
const { ObjectId } = require('mongodb');

const router = express.Router();

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = 'uploads/images';
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    } else {
        cb(new Error('Only image files are allowed (jpeg, jpg, png, gif, webp)'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024, 
        files: 5 
    },
    fileFilter: fileFilter
});

const isValidObjectId = (id) => {
    return ObjectId.isValid(id) && (String)(new ObjectId(id)) === id;
};

router.get('/events', async (req, res) => {
    try {
        const { id, type, limit = 5, page = 1 } = req.query;
        const db = getDB();
        const collection = db.collection('events');

        // Get single event by ID
        if (id) {
            if (!isValidObjectId(id)) {
                return res.status(400).json({ error: 'Invalid event ID format' });
            }

            const event = await collection.findOne({ _id: new ObjectId(id) });
            
            if (!event) {
                return res.status(404).json({ error: 'Event not found' });
            }
            
            return res.json(event);
        }

        if (type === 'latest') {
            const limitNum = parseInt(limit);
            const pageNum = parseInt(page);
            
            if (limitNum <= 0 || pageNum <= 0) {
                return res.status(400).json({ error: 'Limit and page must be positive numbers' });
            }

            const skip = (pageNum - 1) * limitNum;
            
            const events = await collection
                .find({})
                .sort({ schedule: -1, createdAt: -1 })
                .skip(skip)
                .limit(limitNum)
                .toArray();
            
            const total = await collection.countDocuments({});
            
            return res.json({
                events,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    totalPages: Math.ceil(total / limitNum)
                }
            });
        }

        const events = await collection.find({}).toArray();
        res.json(events);

    } catch (error) {
        console.error('GET /events error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/events', upload.array('files', 5), async (req, res) => {
    try {
        const { 
            name, 
            tagline, 
            schedule, 
            description, 
            moderator, 
            category, 
            sub_category, 
            rigor_rank 
        } = req.body;

        // Basic validation
        if (!name || !schedule || !description) {
            return res.status(400).json({ 
                error: 'Missing required fields: name, schedule, description' 
            });
        }

        // Handle uploaded files (multiple images)
        let uploadedFiles = [];
        if (req.files && req.files.length > 0) {
            uploadedFiles = req.files.map(file => ({
                filename: file.filename,
                originalname: file.originalname,
                path: file.path,
                size: file.size,
                mimetype: file.mimetype,
                url: `${req.protocol}://${req.get('host')}/uploads/images/${file.filename}`
            }));
        }

        const eventData = {
            type: "event",
            uid: Math.floor(Math.random() * 1000000), // Generate random user ID as per spec
            name,
            files: uploadedFiles, // Now contains actual uploaded image files
            tagline: tagline || "",
            schedule: new Date(schedule),
            description,
            moderator: moderator || "",
            category: category || "",
            sub_category: sub_category || "",
            rigor_rank: parseInt(rigor_rank) || 0,
            attendees: [],
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const db = getDB();
        const result = await db.collection('events').insertOne(eventData);

        res.status(201).json({ 
            message: 'Event created successfully',
            id: result.insertedId,
            event: { ...eventData, _id: result.insertedId },
            uploadedFiles: uploadedFiles.length
        });

    } catch (error) {
        console.error('POST /events error:', error);
        
        if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ error: 'File too large. Maximum size is 5MB per file' });
            }
            if (error.code === 'LIMIT_FILE_COUNT') {
                return res.status(400).json({ error: 'Too many files. Maximum is 5 files per event' });
            }
        }
        
        res.status(500).json({ error: 'Internal server error' });
    }
});
router.put('/events/:id', upload.array('files', 5), async (req, res) => {
    try {
        const { id } = req.params;
        
        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Invalid event ID format' });
        }

        const updateData = { ...req.body };
        
        if (updateData.schedule) {
            updateData.schedule = new Date(updateData.schedule);
        }
        
        if (updateData.rigor_rank) {
            updateData.rigor_rank = parseInt(updateData.rigor_rank);
        }

        if (req.files && req.files.length > 0) {
            const newFiles = req.files.map(file => ({
                filename: file.filename,
                originalname: file.originalname,
                path: file.path,
                size: file.size,
                mimetype: file.mimetype,
                url: `${req.protocol}://${req.get('host')}/uploads/images/${file.filename}`
            }));
            
            updateData.files = newFiles;
        }

        updateData.updatedAt = new Date();

        const db = getDB();
        const result = await db.collection('events').updateOne(
            { _id: new ObjectId(id) },
            { $set: updateData }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({ error: 'Event not found' });
        }

        res.json({ 
            message: 'Event updated successfully',
            modifiedCount: result.modifiedCount,
            newFilesUploaded: req.files ? req.files.length : 0
        });

    } catch (error) {
        console.error('PUT /events/:id error:', error);
        
        // Handle multer errors
        if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ error: 'File too large. Maximum size is 5MB per file' });
            }
            if (error.code === 'LIMIT_FILE_COUNT') {
                return res.status(400).json({ error: 'Too many files. Maximum is 5 files per event' });
            }
        }
        
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.delete('/events/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Invalid event ID format' });
        }

        const db = getDB();
        
        const event = await db.collection('events').findOne({ _id: new ObjectId(id) });
        
        if (!event) {
            return res.status(404).json({ error: 'Event not found' });
        }

        if (event.files && event.files.length > 0) {
            event.files.forEach(file => {
                if (file.path && fs.existsSync(file.path)) {
                    fs.unlinkSync(file.path);
                }
            });
        }

        const result = await db.collection('events').deleteOne({ 
            _id: new ObjectId(id) 
        });

        res.json({ 
            message: 'Event deleted successfully',
            deletedCount: result.deletedCount,
            filesDeleted: event.files ? event.files.length : 0
        });

    } catch (error) {
        console.error('DELETE /events/:id error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
