Craffix LMS (MERN Stack)

Craffix LMS is a full-stack Learning Management System built on the MERN stack (MongoDB, Express, React, Node.js). It brings administrators, mentors, and students together in one platform for online learning, assessments, webinars, and career opportunities.

Features
- Administrators: Manage users, courses, learning materials, webinar payment proofs, certificate requests, and internship applications.
- Mentors: Create courses, lessons, quizzes, and exams; grade assignments; participate in discussions; and host webinars.
- Students: Enroll in courses, complete lessons and assessments, submit assignments, join webinars, apply for internships, and download certificates.

Technology (MERN Stack)
- Database: MongoDB with Mongoose ODM (works with local MongoDB Compass and MongoDB Atlas)
- Backend: Node.js and Express
- Frontend: React 18 and Vite
- Authentication: HTTP-only JWT cookies and bcryptjs
- Storage: MongoDB collections (`users`, `courses`, `enrollments`, `certificaterequests`, `webinars`, `internships`, `notificationreads`) with disk-based file uploads

Getting Started
1. Install dependencies:
   npm install
2. Configure `.env` (already pre-configured for local MongoDB Compass):
   - Local MongoDB (Compass): `MONGODB_URI=mongodb://127.0.0.1:27017/open_lms`
   - MongoDB Atlas: replace `MONGODB_URI` in `.env` with your `mongodb+srv://...` connection string.
3. Ensure MongoDB is running locally (if using Compass) or your Atlas cluster is reachable. On first startup (or by running `npm run seed`), existing data from `data/db.json` is automatically imported into MongoDB.
4. Start the frontend and backend:
   npm run dev
5. Open http://localhost:5000 in your browser (and inspect your `open_lms` database in MongoDB Compass or Atlas).
