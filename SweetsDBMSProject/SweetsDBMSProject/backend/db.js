require("dotenv").config();
const mysql = require("mysql2");

// A connection POOL (instead of one shared connection) so that several people
// can place orders at the same time without their transactions colliding.
const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD ?? "Pass1word#",
    database: process.env.DB_NAME || "sweets_db",
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: true,      // dates come back as "2026-10-18 14:30:00" (no timezone shifts)
    decimalNumbers: true    // DECIMAL columns come back as numbers, not strings
});

const db = pool.promise();

// Run `work(conn)` inside a transaction; commits on success, rolls back on any error.
db.withTransaction = async (work) => {
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const result = await work(conn);
        await conn.commit();
        return result;
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
};

db.query("SELECT 1")
    .then(() => console.log("MySQL database connected successfully!"))
    .catch((err) => console.log("MySQL connection failed:", err.message));

module.exports = db;
