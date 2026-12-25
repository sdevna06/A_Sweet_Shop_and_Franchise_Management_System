# Sweet Shop and Franchise Management System

A full-stack, database-driven web application for managing a sweet-shop franchise. The system brings product catalogue management, branch inventory, customer orders, stock transfers, production, ingredients, and loyalty rewards into one application.

It provides two role-based experiences: an administrator console and a customer-facing shop.

## Features

### Administrator
- Dashboard and business overview.
- Manage sweets and product categories.
- Manage customers and franchise branches.
- View and manage orders.
- Track branch inventory and stock transfers.
- Manage ingredients and production records.
- Review customer reward activity.

### Customer
- Register and sign in.
- Choose a branch and browse available sweets.
- View branch stock and place orders.
- View order history and profile.
- Earn and redeem loyalty reward points.

### Database and application logic
- Relational MySQL database.
- REST API built with Node.js and Express.
- React single-page frontend.
- JWT-based authentication and role checks.
- Password hashing with bcrypt.
- Transaction-based order processing and stock updates.
- Row-level stock locking to protect concurrent purchases.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Node.js, Express |
| Database | MySQL / MariaDB |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| API communication | REST, Axios |

## Project structure

```text
Sweet-Franchise-Management-System/
├── backend/
│   ├── middleware/
│   ├── routes/
│   ├── db.js
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   └── pages/
│   └── package.json
├── database/
│   └── sweets_db.sql
├── docs/
│   ├── DBMS-Project-Report.pdf
│   └── DBMS-Presentation.pptx
└── README.md
```

## Requirements

- Node.js (use a version compatible with the installed Vite version).
- npm.
- MySQL 8 or a compatible MariaDB version.
- A MySQL account with permission to create a database.

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/YOUR-USERNAME/Sweet-Franchise-Management-System.git
cd Sweet-Franchise-Management-System
```

### 2. Create the database

Review `database/sweets_db.sql` before running it. **The script drops and recreates the `sweets_db` database**, so do not run it against a database containing data you need to keep.

```bash
mysql -u root -p < database/sweets_db.sql
```

You can also open the SQL file in MySQL Workbench and execute it.

### 3. Configure the backend

Create a file named `backend/.env` locally. Do not commit this file.

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=sweets_db
JWT_SECRET=REPLACE_WITH_A_LONG_RANDOM_SECRET
```

Install dependencies and start the API:

```bash
cd backend
npm install
npm start
```

### 4. Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite in your terminal (commonly `http://localhost:5173`).

## Demo data and login

The SQL script includes demonstration data and sample accounts. If you use the sample credentials documented in the SQL script or project report, change them before any public or production deployment. Do not use demonstration passwords or secrets in a live system.

## Important business rules

- Reward points are earned from qualifying purchases and can be redeemed according to the application's configured rules.
- Order creation checks and locks inventory rows within a database transaction.
- A stock transfer follows its defined status lifecycle; inventory is updated when the transfer is marked delivered.
- Authorization is enforced by backend middleware and route logic, not only by hiding frontend screens.

## Project documentation

- **Project report:** `docs/DBMS-Project-Report.pdf`
- **Presentation:** `docs/DBMS-Presentation.pptx`

