const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");
const { httpError, isPositiveInt } = require("../utils");

const router = express.Router();
router.use(authenticateToken);

const isAdmin = (req) => req.user.role === "admin";

// Reward history for one customer (admin: anyone, customer: only themself)
router.get("/customer/:id", async (req, res) => {
    if (!isAdmin(req) && String(req.user.customer_id) !== String(req.params.id)) {
        throw httpError(403, "You can only view your own rewards.");
    }

    const [rows] = await db.query(
        `SELECT rt.reward_transaction_id, rt.customer_id, c.customer_name, rt.order_id,
                f.franchise_name, rt.transaction_type, rt.points, rt.cashback_amount, rt.transaction_date
         FROM reward_transactions rt
         JOIN customers c ON rt.customer_id = c.customer_id
         JOIN franchises f ON rt.franchise_id = f.franchise_id
         WHERE rt.customer_id = ?
         ORDER BY rt.transaction_date DESC, rt.reward_transaction_id DESC`,
        [req.params.id]
    );
    res.json(rows);
});

// Redeem points for cashback: every 100 points = Rs.10
router.post("/redeem", async (req, res) => {
    const customer_id = isAdmin(req) ? Number(req.body.customer_id) : Number(req.user.customer_id);
    const franchise_id = Number(req.body.franchise_id);
    const points = Number(req.body.points);

    if (!isPositiveInt(customer_id) || !isPositiveInt(franchise_id) || !points) {
        throw httpError(400, "Customer, franchise and points are required");
    }
    if (!Number.isInteger(points) || points <= 0 || points % 100 !== 0) {
        throw httpError(400, "Points must be a positive multiple of 100");
    }

    const cashback = (points / 100) * 10;

    const result = await db.withTransaction(async (conn) => {
        const [cust] = await conn.query(
            `SELECT customer_id, reward_points FROM customers WHERE customer_id = ? FOR UPDATE`,
            [customer_id]
        );
        if (!cust.length) throw httpError(404, "Customer not found");
        if (cust[0].reward_points < points) throw httpError(400, "Not enough reward points");

        const [fr] = await conn.query(`SELECT franchise_id FROM franchises WHERE franchise_id = ?`, [franchise_id]);
        if (!fr.length) throw httpError(404, "Franchise not found");

        await conn.query(`UPDATE customers SET reward_points = reward_points - ? WHERE customer_id = ?`, [points, customer_id]);

        const [tx] = await conn.query(
            `INSERT INTO reward_transactions
                (customer_id, order_id, franchise_id, transaction_type, points, cashback_amount)
             VALUES (?, NULL, ?, 'REDEEM', ?, ?)`,
            [customer_id, franchise_id, -points, cashback]
        );

        return {
            reward_transaction_id: tx.insertId,
            points_redeemed: points,
            cashback_amount: cashback,
            remaining_points: cust[0].reward_points - points
        };
    });

    res.status(201).json({ message: "Reward points redeemed successfully", ...result });
});

module.exports = router;
