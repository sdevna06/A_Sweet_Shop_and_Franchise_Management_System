const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");
const { requireAdmin } = authenticateToken;
const { httpError } = require("../utils");

const router = express.Router();
router.use(authenticateToken);

const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RULE = /^[0-9+\-\s]{7,20}$/;

const CUSTOMER_SELECT = `
    SELECT c.customer_id, c.customer_name, c.phone, c.email, c.address, c.reward_points, c.created_at,
           u.username,
           (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.customer_id) AS order_count,
           (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o WHERE o.customer_id = c.customer_id) AS total_spent
    FROM customers c
    LEFT JOIN users u ON u.customer_id = c.customer_id
`;

// Admin: all customers
router.get("/", requireAdmin, async (req, res) => {
    const [rows] = await db.query(`${CUSTOMER_SELECT} ORDER BY c.customer_id`);
    res.json(rows);
});

// Admin, or the customer themself
router.get("/:id", async (req, res) => {
    const isSelf = req.user.role === "customer" && String(req.user.customer_id) === String(req.params.id);
    if (req.user.role !== "admin" && !isSelf) throw httpError(403, "You can only view your own details.");

    const [rows] = await db.query(`${CUSTOMER_SELECT} WHERE c.customer_id = ?`, [req.params.id]);
    if (!rows.length) throw httpError(404, "Customer not found");
    res.json(rows[0]);
});

function readCustomer(body) {
    const customer_name = String(body.customer_name || "").trim();
    const phone = String(body.phone || "").trim() || null;
    const email = String(body.email || "").trim().toLowerCase() || null;
    const address = String(body.address || "").trim() || null;

    if (customer_name.length < 2) throw httpError(400, "Customer name is required.");
    if (email && !EMAIL_RULE.test(email)) throw httpError(400, "That email address does not look right.");
    if (phone && !PHONE_RULE.test(phone)) throw httpError(400, "That phone number does not look right.");

    return { customer_name, phone, email, address };
}

// Admin: add a customer (optionally with a login)
router.post("/", requireAdmin, async (req, res) => {
    const c = readCustomer(req.body);
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (username) {
        if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
            throw httpError(400, "Username must be 3-30 characters: letters, numbers, dot, dash or underscore.");
        }
        if (password.length < 6) throw httpError(400, "Password must be at least 6 characters.");
    }

    const hash = username ? await bcrypt.hash(password, 10) : null;

    try {
        const id = await db.withTransaction(async (conn) => {
            const [r] = await conn.query(
                `INSERT INTO customers (customer_name, phone, email, address) VALUES (?, ?, ?, ?)`,
                [c.customer_name, c.phone, c.email, c.address]
            );
            if (username) {
                await conn.query(
                    `INSERT INTO users (username, password_hash, role, customer_id) VALUES (?, ?, 'customer', ?)`,
                    [username, hash, r.insertId]
                );
            }
            return r.insertId;
        });

        const [rows] = await db.query(`${CUSTOMER_SELECT} WHERE c.customer_id = ?`, [id]);
        res.status(201).json(rows[0]);
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            const msg = String(err.sqlMessage || "");
            throw httpError(409, msg.includes("email") ? "That email is already registered." : "That username is taken.");
        }
        throw err;
    }
});

// Admin: edit a customer's details (points are only changed by orders / redemptions)
router.put("/:id", requireAdmin, async (req, res) => {
    const c = readCustomer(req.body);
    try {
        const [r] = await db.query(
            `UPDATE customers SET customer_name = ?, phone = ?, email = ?, address = ? WHERE customer_id = ?`,
            [c.customer_name, c.phone, c.email, c.address, req.params.id]
        );
        if (!r.affectedRows) throw httpError(404, "Customer not found");
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") throw httpError(409, "That email is already registered.");
        throw err;
    }
    const [rows] = await db.query(`${CUSTOMER_SELECT} WHERE c.customer_id = ?`, [req.params.id]);
    res.json(rows[0]);
});

module.exports = router;
