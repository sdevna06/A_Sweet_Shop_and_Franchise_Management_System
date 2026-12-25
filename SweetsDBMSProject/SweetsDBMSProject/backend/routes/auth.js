const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");
const { httpError } = require("../utils");

const router = express.Router();

const USERNAME_RULE = /^[a-z0-9._-]{3,30}$/;
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RULE = /^[0-9+\-\s]{7,20}$/;

// Builds the token + the small user object the frontend keeps in memory
function buildSession(row) {
    const user = {
        user_id: row.user_id,
        username: row.username,
        role: row.role,
        customer_id: row.customer_id || null,
        name: row.customer_name || (row.role === "admin" ? "Administrator" : row.username)
    };

    const token = jwt.sign(
        {
            user_id: user.user_id,
            username: user.username,
            role: user.role,
            customer_id: user.customer_id
        },
        process.env.JWT_SECRET,
        { expiresIn: "6h" }
    );

    return { token, user };
}

// POST /api/login  - works for both admins and customers
router.post("/login", async (req, res) => {
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!username || !password) {
        throw httpError(400, "Username and password are required.");
    }

    const [rows] = await db.query(
        `SELECT u.user_id, u.username, u.password_hash, u.role, u.customer_id, c.customer_name
         FROM users u
         LEFT JOIN customers c ON c.customer_id = u.customer_id
         WHERE u.username = ?`,
        [username]
    );

    const row = rows[0];
    const ok = row && (await bcrypt.compare(password, row.password_hash));

    if (!ok) {
        throw httpError(401, "Invalid username or password.");
    }

    res.json({ message: "Login successful!", ...buildSession(row) });
});

// POST /api/register - customer self sign-up (creates the customer AND their login)
router.post("/register", async (req, res) => {
    const name = String(req.body.customer_name || "").trim();
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const phone = String(req.body.phone || "").trim() || null;
    const email = String(req.body.email || "").trim().toLowerCase() || null;
    const address = String(req.body.address || "").trim() || null;

    if (name.length < 2) throw httpError(400, "Please enter your full name.");
    if (!USERNAME_RULE.test(username)) {
        throw httpError(400, "Username must be 3-30 characters: letters, numbers, dot, dash or underscore.");
    }
    if (password.length < 6) throw httpError(400, "Password must be at least 6 characters.");
    if (email && !EMAIL_RULE.test(email)) throw httpError(400, "That email address does not look right.");
    if (phone && !PHONE_RULE.test(phone)) throw httpError(400, "That phone number does not look right.");

    const hash = await bcrypt.hash(password, 10);

    try {
        const session = await db.withTransaction(async (conn) => {
            const [c] = await conn.query(
                `INSERT INTO customers (customer_name, phone, email, address) VALUES (?, ?, ?, ?)`,
                [name, phone, email, address]
            );
            const [u] = await conn.query(
                `INSERT INTO users (username, password_hash, role, customer_id) VALUES (?, ?, 'customer', ?)`,
                [username, hash, c.insertId]
            );
            return buildSession({
                user_id: u.insertId, username, role: "customer",
                customer_id: c.insertId, customer_name: name
            });
        });

        res.status(201).json({ message: "Account created!", ...session });
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            const msg = String(err.sqlMessage || "");
            throw httpError(409, msg.includes("email") ? "That email is already registered." : "That username is taken.");
        }
        throw err;
    }
});

// GET /api/me - the signed-in person's profile (+ stats for customers)
router.get("/me", authenticateToken, async (req, res) => {
    if (req.user.role !== "customer") {
        return res.json({ user_id: req.user.user_id, username: req.user.username, role: req.user.role });
    }

    const [rows] = await db.query(
        `SELECT c.customer_id, c.customer_name, c.phone, c.email, c.address, c.reward_points, c.created_at,
                (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.customer_id) AS order_count,
                (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o WHERE o.customer_id = c.customer_id) AS total_spent,
                (SELECT COALESCE(SUM(r.cashback_amount), 0) FROM reward_transactions r
                    WHERE r.customer_id = c.customer_id AND r.transaction_type = 'REDEEM') AS cashback_earned
         FROM customers c
         WHERE c.customer_id = ?`,
        [req.user.customer_id]
    );

    if (!rows.length) throw httpError(404, "Customer profile not found.");

    res.json({ ...rows[0], username: req.user.username, role: "customer" });
});

// PUT /api/me - customers edit their own details
router.put("/me", authenticateToken, async (req, res) => {
    if (req.user.role !== "customer") throw httpError(403, "Only customers have a profile to edit.");

    const name = String(req.body.customer_name || "").trim();
    const phone = String(req.body.phone || "").trim() || null;
    const email = String(req.body.email || "").trim().toLowerCase() || null;
    const address = String(req.body.address || "").trim() || null;

    if (name.length < 2) throw httpError(400, "Please enter your full name.");
    if (email && !EMAIL_RULE.test(email)) throw httpError(400, "That email address does not look right.");
    if (phone && !PHONE_RULE.test(phone)) throw httpError(400, "That phone number does not look right.");

    try {
        await db.query(
            `UPDATE customers SET customer_name = ?, phone = ?, email = ?, address = ? WHERE customer_id = ?`,
            [name, phone, email, address, req.user.customer_id]
        );
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") throw httpError(409, "That email is already registered.");
        throw err;
    }

    res.json({ message: "Profile updated." });
});

// PUT /api/me/password
router.put("/me/password", authenticateToken, async (req, res) => {
    const current = String(req.body.current_password || "");
    const next = String(req.body.new_password || "");

    if (next.length < 6) throw httpError(400, "New password must be at least 6 characters.");

    const [rows] = await db.query(`SELECT password_hash FROM users WHERE user_id = ?`, [req.user.user_id]);

    if (!rows.length || !(await bcrypt.compare(current, rows[0].password_hash))) {
        throw httpError(400, "Your current password is not correct.");
    }

    await db.query(`UPDATE users SET password_hash = ? WHERE user_id = ?`, [
        await bcrypt.hash(next, 10),
        req.user.user_id
    ]);

    res.json({ message: "Password changed." });
});

module.exports = router;
