# Student Registration Web Application

A full-stack student registration system built with HTML, Tailwind CSS, vanilla JavaScript, Node.js, Express, MySQL, and Multer for file uploads.

## Features

- Multi-section registration form (Personal, Academic, Documents, Feedback)
- Client-side validation (required fields, GPA ≥ 88%, essay 20 to 100 words, file types/size)
- Live word count for the academic goals essay
- File upload with progress bar
- Success modal after submission
- MySQL persistence for all form data
- Uploaded files stored in `uploads/`
- Secured admin dashboard at `/admin` (login required) to view all submissions

## Requirements

- [Node.js](https://nodejs.org/) 18 or newer
- [MySQL](https://www.mysql.com/) (included with XAMPP)

## Setup

```bash
cd c:\xampp\htdocs\studentReg
npm install
```

Copy `.env.example` to `.env` and set your credentials:

```bash
copy .env.example .env
```

Start MySQL in XAMPP, then edit `.env` — set `ADMIN_PASSWORD`, `SESSION_SECRET`, and MySQL settings (`DB_*`) before deploying.

```bash
npm start
```

Open **http://localhost:3000** for the registration form and **http://localhost:3000/admin** for the admin page (login required).

### Default admin credentials (development only)

| Field | Value |
|-------|-------|
| Username | `admin` |
| Password | `changeme` |

Override with `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env`.

## Project Structure

```
studentReg/
├── server.js          # Express server & API routes
├── db.js              # MySQL database setup
├── public/
│   ├── index.html     # Registration form
│   ├── admin.html     # Admin dashboard
│   └── js/
│       ├── app.js     # Form validation & submission
│       └── admin.js   # Admin table & detail view
├── uploads/           # Uploaded documents
└── (MySQL database `student_registration` created on first run)
```

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/register` | Public | Submit registration (multipart/form-data) |
| POST | `/api/admin/login` | Public | Admin login |
| POST | `/api/admin/logout` | Admin | End session |
| GET | `/api/admin/session` | Public | Check login status |
| GET | `/api/submissions` | Admin | List all submissions |
| GET | `/api/submissions/:id` | Admin | Get one submission |
| GET | `/uploads/:filename` | Admin | Download uploaded document |

## Security

- Session-based admin authentication with HTTP-only cookies
- Bcrypt-hashed password verification
- Brute-force protection (5 failed attempts → 15-minute lockout per IP)
- Uploaded documents are not publicly accessible
- Admin dashboard HTML is served only after authentication

## Notes

- Accepted file types: PDF, JPG, PNG (max 10 MB each)
- Default port: `3000` (set `PORT` env variable to change)
