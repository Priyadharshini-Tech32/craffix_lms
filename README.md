Craffix LMS (MERN Stack)

Craffix LMS is a full-stack Learning Management System built on the MERN stack (MongoDB, Express, React, Node.js). It brings administrators, mentors, and students together in one platform for online learning, assessments, webinars, and career opportunities.

## Live Deployment
- Frontend (Vercel): https://craffix-lms.vercel.app/
- Backend API (Render): https://craffix-lms.onrender.com/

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
   - MongoDB Atlas: replace `MONGODB_URI` in `.env` with the non-SRV or SRV connection string copied from Atlas. Add `/open_lms` before the query options.
3. Ensure MongoDB is running locally (if using Compass) or your Atlas cluster is reachable. On first startup (or by running `npm run seed`), existing data from `data/db.json` is automatically imported into MongoDB.
4. Start the frontend and backend:
   npm run dev
5. Open http://localhost:5000 in your browser (and inspect your `open_lms` database in MongoDB Compass or Atlas).

## Deployment (Vercel & Render)

- **Frontend (Vercel):** Deployed at https://craffix-lms.vercel.app/ (`vercel.json` proxies `/api/:path*` requests to the Render backend).
- **Backend (Render):** Deployed at https://craffix-lms.onrender.com/ using `render.yaml` for a Node web service named `craffix-lms`.

1. Create a MongoDB Atlas cluster and database user.
2. Add `0.0.0.0/0` to the Atlas Network Access allowlist (or the Render IP allowlist for a paid Atlas deployment).
3. Set `MONGODB_URI` in the Render service environment to the Atlas connection string, for example:
   `mongodb://<username>:<password>@host1:27017,host2:27017,host3:27017/open_lms?ssl=true&replicaSet=<replicaSet>&authSource=admin`
4. Use `npm ci --include=dev && npm run build` as the build command and `npm start` as the start command.
5. Keep `NODE_ENV=production`.
