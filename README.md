# Events & Nudges API

A Node.js + Express + MongoDB backend to manage Events and their associated Nudges, built with a schema-less approach and supporting image uploads via Multer.

## Overview

This API lets clients:
- Create, read, update, and delete events.
- Upload one or more event images.
- Create, read, update, and delete nudges linked to events.
- Upload a cover image for each nudge.
- Fetch latest items with offset-based pagination.

## Tech stack

- Node.js, Express
- MongoDB (native driver, no ODM)
- Multer (multipart/form-data uploads)
- CORS, dotenv, nodemon

## Project structure

events-api

├── package.json

├── .env

├── server.js

├── models

│   └── db.js

├── routes

│   ├── events.js

│   └── nudges.js

└── uploads

   ├── images/    # event images
    
   └── nudges/    # nudge images

## Prerequisites

- Node.js 18+ (v20/22/24 also fine)
- MongoDB running locally or Atlas URI
- Postman or curl for testing

## Environment variables

Create a `.env` file at the project root:

DATABASE_URL=mongodb://localhost:27017/events_db
PORT=3000
NODE_ENV=development


## Installation and running

install
npm install

development
npm run dev

production
npm start


Health check:
GET http://localhost:3000/health


## File uploads

- Static files are served from /uploads
  - Event images: /uploads/images/{filename}
  - Nudge images: /uploads/nudges/{filename}
- Limits
  - Events: up to 5 images, 5MB per file
  - Nudges: 1 image, 5MB per file
- Allowed types: jpeg, jpg, png, gif, webp

## Schema-less rationale

- No ODM and no fixed schemas to keep code independent of rigid models.
- Fields can be added/removed freely as requirements evolve.
- Queries can target any present field.

---

## API reference

Base URL for all endpoints:
http://localhost:3000/api/v3/app


### Events

| Method | Endpoint | Query/Body | Description |
|-------|----------|------------|-------------|
| GET | /events | ?id=event_id | Get a single event by its _id |
| GET | /events | ?type=latest&limit=5&page=1 | Get latest events, paginated |
| POST | /events | multipart/form-data (see below) | Create an event, returns id |
| PUT | /events/:id | multipart/form-data (same as POST) | Update an event by id |
| DELETE | /events/:id | — | Delete an event by id |

#### Event POST form-data (multipart/form-data):

- `name` (text, required)
  
- `tagline` (text)
  
- `schedule` (text ISO datetime, required)
  
- `description` (text, required)
  
- `moderator` (text)
  
- `category` (text)
  
- `sub_category` (text)
  
- `rigor_rank` (text/integer)
  
- `files` (file, can repeat up to 5 times)
  

#### Example (curl):

curl -X POST "http://localhost:3000/api/v3/app/events"

-H "Accept: application/json"

-F "name=Tech Conference 2025"

-F "tagline=Innovation and Technology"

-F "schedule=2025-10-15T09:00:00Z"

-F "description=Annual tech conference"

-F "moderator=John Doe"

-F "category=Technology"

-F "sub_category=Conference"

-F "rigor_rank=5"

-F "files=@./banner.jpg"

-F "files=@./venue.png"

#### Get by id:
GET /events?id=<event-id>

#### Pagination:
GET /events?type=latest&limit=5&page=2

#### Update:
PUT /events/<event-id>

#### Delete:
DELETE /events/<event-id>

#### Sample event response:
{
"_id": "670123abc456def789012345",

"type": "event",

"uid": 382911,

"name": "Tech Conference 2025",

"tagline": "Innovation and Technology",

"schedule": "2025-10-15T09:00:00.000Z",

"description": "Annual tech conference",

"moderator": "John Doe",

"category": "Technology",

"sub_category": "Conference",

"rigor_rank": 5,

"files": [

{
"filename": "1726521234567-banner.jpg",

"originalname": "banner.jpg",

"path": "uploads/images/1726521234567-banner.jpg",

"size": 245760,

"mimetype": "image/jpeg",

"url": "http://localhost:3000/uploads/images/1726521234567-banner.jpg"

}
],
"attendees": [],

"createdAt": "2025-09-17T00:00:00.000Z",

"updatedAt": "2025-09-17T00:00:00.000Z"

}


### Nudges

| Method | Endpoint | Query/Body | Description |
|-------|----------|------------|-------------|
| GET | /nudges | ?id=nudge_id | Get a single nudge by its _id |
| GET | /nudges | ?event_id=event_id | Get all nudges for a specific event |
| GET | /nudges | ?type=latest&limit=5&page=1 | Get latest nudges, paginated |
| POST | /nudges | multipart/form-data (see below) | Create a nudge, returns id |
| PUT | /nudges/:id | multipart/form-data (same as POST) | Update a nudge by id |
| DELETE | /nudges/:id | — | Delete a nudge by id |

#### Nudge POST form-data (multipart/form-data):

- `title` (text, required, max 60 chars)

- `event_id` (text, required, 24-char ObjectId string)

- `scheduled_date` (text ISO date, required)
  
- `timing_from` (text HH:MM)
  
- `timing_to` (text HH:MM)
  
- `description` (text)
  
- `icon` (text)
  
- `invitation_text` (text)
  
- `image` (file, single)

#### Create (curl):

curl -X POST "http://localhost:3000/api/v3/app/nudges"

-H "Accept: application/json"

-F "title=Workshop Reminder"

-F "event_id=<event-id>"

-F "scheduled_date=2025-10-15T09:00:00Z"

-F "timing_from=09:00"

-F "timing_to=17:00"

-F "description=Don't miss our workshop!"

-F "icon=workshop-icon"

-F "invitation_text=Join us for learning"

-F "image=@./workshop.jpg"



#### Get nudges for event:
GET /nudges?event_id=<event-id>


#### Update:
PUT /nudges/<event-id>


#### Delete:
DELETE /nudges/<event-id>


#### Sample nudge response:
{
"_id": "<event-id>",

"type": "nudge",

"uid": 543210,

"title": "Workshop Reminder",

"event_id": "670123abc456def789012345",

"image": {
"filename": "1726565234567-workshop.jpg",

"originalname": "workshop.jpg",

"path": "uploads/nudges/1726565234567-workshop.jpg",

"size": 185332,

"mimetype": "image/jpeg",

"url": "http://localhost:3000/uploads/nudges/1726565234567-workshop.jpg"

},
"scheduled_date": "2025-10-15T09:00:00.000Z",

"timing_from": "09:00",

"timing_to": "17:00",

"description": "Don't miss our workshop!",

"icon": "workshop-icon",

"invitation_text": "Join us for learning",

"status": "draft",

"createdAt": "2025-09-17T01:39:00.000Z",

"updatedAt": "2025-09-17T01:39:00.000Z"

}


---

## Pagination

Pattern:
GET /events?type=latest&limit={n}&page={m}
GET /nudges?type=latest&limit={n}&page={m}


- `limit`: items per page (default 5)
- `page`: page number starting at 1
- Skip formula: `(page - 1) * limit`
- Response includes a pagination block:

{
"events": [ /* items */ ],
"pagination": {
"page": 2,
"limit": 5,
"total": 23,
"totalPages": 5
}
}


---

## Validation and constraints

- **ObjectId**: 24-character hexadecimal string for id/event_id.
- **Title (nudge)**: max 60 characters.
- **schedule/scheduled_date**: ISO-8601 string (e.g., 2025-10-15T09:00:00Z).
- **Uploads**:
  - Events use field name `files` (array).
  - Nudges use field name `image` (single).

---

## Error responses

// 400 Bad Request (validation)
{ "error": "Missing required fields: name, schedule, description" }

// 400 Invalid ID
{ "error": "Invalid event ID format" }

// 404 Not Found
{ "error": "Event not found" }

// 400 Upload errors
{ "error": "File too large. Maximum size is 5MB per file" }


---

## Troubleshooting

- **404 Route not found**:
  - Ensure nudges routes are mounted in server.js and correct HTTP method/URL format is used (PUT /nudges/:id, not /nudges?id=).
- **MulterError: Unexpected field**:
  - Use correct field names: `files` for events (can repeat), `image` for nudges (single).
- **Wildcard route crash on Express 5**:
  - Use a regex catch-all `app.use(/.*/, handler)` instead of `app.use('*', ...)`.

---

## Scripts

Add to package.json:

---

## Troubleshooting

- **404 Route not found**:
  - Ensure nudges routes are mounted in server.js and correct HTTP method/URL format is used (PUT /nudges/:id, not /nudges?id=).
- **MulterError: Unexpected field**:
  - Use correct field names: `files` for events (can repeat), `image` for nudges (single).
- **Wildcard route crash on Express 5**:
  - Use a regex catch-all `app.use(/.*/, handler)` instead of `app.use('*', ...)`.

---

## Scripts

Add to package.json:

---

## Troubleshooting

- **404 Route not found**:
  - Ensure nudges routes are mounted in server.js and correct HTTP method/URL format is used (PUT /nudges/:id, not /nudges?id=).
- **MulterError: Unexpected field**:
  - Use correct field names: `files` for events (can repeat), `image` for nudges (single).
- **Wildcard route crash on Express 5**:
  - Use a regex catch-all `app.use(/.*/, handler)` instead of `app.use('*', ...)`.

---

## Scripts

Add to package.json:
{
"scripts": {
"start": "node server.js",
"dev": "nodemon server.js"
}
}


---

## Example workflow

1. Create an event (POST /events) and note the returned id.
2. Fetch the event by id (GET /events?id=...).
3. Create a nudge for that event (POST /nudges with event_id).
4. Update the nudge (PUT /nudges/:id) or delete it (DELETE /nudges/:id).
5. List latest events/nudges with pagination for UI feeds.

---

## Notes

- This codebase intentionally avoids Mongoose to stay schema-independent and to allow flexible fields per document.
- Add validation or business rules incrementally at the route level as requirements grow.

---

## Dependencies

{
"dependencies": {
"express": "^4.18.2",
"mongodb": "^6.1.0",
"multer": "^1.4.5",
"cors": "^2.8.5",
"dotenv": "^16.3.1"
},
"devDependencies": {
"nodemon": "^3.0.1"
}
}


---

## License

MIT License

