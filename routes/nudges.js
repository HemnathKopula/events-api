const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getDB } = require('../models/db');
const { ObjectId } = require('mongodb');
const router = express.Router();

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = 'uploads/nudges';
        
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
        cb(new Error('Only image files are allowed for nudge cover images'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit
        files: 1 
    },
    fileFilter: fileFilter
});

const isValidObjectId = (id) => {
    return ObjectId.isValid(id) && (String)(new ObjectId(id)) === id;
};

router.get('/nudges', async (req, res) => {
    try {
        const { id, event_id, type, limit = 5, page = 1 } = req.query;
        const db = getDB();
        const collection = db.collection('nudges');

        if (id) {
            if (!isValidObjectId(id)) {
                return res.status(400).json({ error: 'Invalid nudge ID format' });
            }

            const nudge = await collection.findOne({ _id: new ObjectId(id) });
            
            if (!nudge) {
                return res.status(404).json({ error: 'Nudge not found' });
            }
            
            return res.json(nudge);
        }

        if (event_id) {
            if (!isValidObjectId(event_id)) {
                return res.status(400).json({ error: 'Invalid event ID format' });
            }
            
            const nudges = await collection.find({ event_id: new ObjectId(event_id) }).toArray();
            return res.json(nudges);
        }

        if (type === 'latest') {
            const limitNum = parseInt(limit);
            const pageNum = parseInt(page);
            
            if (limitNum <= 0 || pageNum <= 0) {
                return res.status(400).json({ error: 'Limit and page must be positive numbers' });
            }

            const skip = (pageNum - 1) * limitNum;
            
            const nudges = await collection
                .find({})
                .sort({ scheduled_date: -1, createdAt: -1 })
                .skip(skip)
                .limit(limitNum)
                .toArray();
            
            const total = await collection.countDocuments({});
            
            return res.json({
                nudges,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    totalPages: Math.ceil(total / limitNum)
                }
            });
        }

        const nudges = await collection.find({}).toArray();
        res.json(nudges);

    } catch (error) {
        console.error('GET /nudges error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/nudges', upload.single('image'), async (req, res) => {
    try {
        const { 
            title, 
            event_id, 
            scheduled_date, 
            timing_from, 
            timing_to, 
            description, 
            icon, 
            invitation_text 
        } = req.body;

        if (!title || !event_id || !scheduled_date) {
            return res.status(400).json({ 
                error: 'Missing required fields: title, event_id, scheduled_date' 
            });
        }

        if (title.length > 60) {
            return res.status(400).json({ 
                error: 'Title must not exceed 60 characters' 
            });
        }

        const db = getDB();
        const eventsCollection = db.collection('events');
        if (!isValidObjectId(event_id)) {
            return res.status(400).json({ error: 'Invalid event ID format' });
        }
        
        const eventExists = await eventsCollection.findOne({ _id: new ObjectId(event_id) });
        if (!eventExists) {
            return res.status(400).json({ error: 'Referenced event does not exist' });
        }

        let uploadedImage = null;
        if (req.file) {
            uploadedImage = {
                filename: req.file.filename,
                originalname: req.file.originalname,
                path: req.file.path,
                size: req.file.size,
                mimetype: req.file.mimetype,
                url: `${req.protocol}://${req.get('host')}/uploads/nudges/${req.file.filename}`
            };
        }

        const nudgeData = {
            type: "nudge",
            uid: Math.floor(Math.random() * 1000000), // Generate random user ID as per spec
            title,
            event_id: new ObjectId(event_id),
            image: uploadedImage,
            scheduled_date: new Date(scheduled_date),
            timing_from: timing_from || "",
            timing_to: timing_to || "",
            description: description || "",
            icon: icon || "",
            invitation_text: invitation_text || "",
            status: "draft", // Default status
            createdAt: new Date(),
            updatedAt: new Date()
        };

        const result = await db.collection('nudges').insertOne(nudgeData);

        res.status(201).json({ 
            message: 'Nudge created successfully',
            id: result.insertedId,
            nudge: { ...nudgeData, _id: result.insertedId }
        });

    } catch (error) {
        console.error('POST /nudges error:', error);
        
        // Handle multer errors
        if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ error: 'Image too large. Maximum size is 5MB' });
            }
        }
        
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.put('/nudges/:id', upload.single('image'), async (req, res) => {
    try {
        const { id } = req.params;
        
        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Invalid nudge ID format' });
        }

        const updateData = { ...req.body };
        
        if (updateData.title && updateData.title.length > 60) {
            return res.status(400).json({ error: 'Title must not exceed 60 characters' });
        }

        if (updateData.scheduled_date) {
            updateData.scheduled_date = new Date(updateData.scheduled_date);
        }

        if (updateData.event_id) {
            if (!isValidObjectId(updateData.event_id)) {
                return res.status(400).json({ error: 'Invalid event ID format' });
            }
            updateData.event_id = new ObjectId(updateData.event_id);
        }

        if (req.file) {
            updateData.image = {
                filename: req.file.filename,
                originalname: req.file.originalname,
                path: req.file.path,
                size: req.file.size,
                mimetype: req.file.mimetype,
                url: `${req.protocol}://${req.get('host')}/uploads/nudges/${req.file.filename}`
            };
        }

        updateData.updatedAt = new Date();

        const db = getDB();
        const result = await db.collection('nudges').updateOne(
            { _id: new ObjectId(id) },
            { $set: updateData }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({ error: 'Nudge not found' });
        }

        res.json({ 
            message: 'Nudge updated successfully',
            modifiedCount: result.modifiedCount
        });

    } catch (error) {
        console.error('PUT /nudges/:id error:', error);
        
        if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(400).json({ error: 'Image too large. Maximum size is 5MB' });
            }
        }
        
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.delete('/nudges/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: 'Invalid nudge ID format' });
        }

        const db = getDB();
        
        const nudge = await db.collection('nudges').findOne({ _id: new ObjectId(id) });
        
        if (!nudge) {
            return res.status(404).json({ error: 'Nudge not found' });
        }

        if (nudge.image && nudge.image.path && fs.existsSync(nudge.image.path)) {
            fs.unlinkSync(nudge.image.path);
        }

        const result = await db.collection('nudges').deleteOne({ 
            _id: new ObjectId(id) 
        });

        res.json({ 
            message: 'Nudge deleted successfully',
            deletedCount: result.deletedCount
        });

    } catch (error) {
        console.error('DELETE /nudges/:id error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
