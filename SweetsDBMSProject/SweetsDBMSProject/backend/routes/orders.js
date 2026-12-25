const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");
const { httpError, isPositiveInt } = require("../utils");

const router = express.Router();
router.use(authenticateToken);

const isAdmin = (req) => req.user.role === "admin";

const ORDER_SELECT = `
    SELECT o.order_id, o.customer_id, c.customer_name, o.franchise_id, f.franchise_name, f.city,
           o.order_date, o.total_amount,
           (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = o.order_id) AS item_count
    FROM orders o
    JOIN customers c ON o.customer_id = c.customer_id
    JOIN franchises f ON o.franchise_id = f.franchise_id
`;

// Admin: every order (optionally ?customer_id= / ?franchise_id=). Customer: only their own.
router.get("/", async (req, res) => {
    const where = [];
    const params = [];

    if (!isAdmin(req)) {
        where.push("o.customer_id = ?");
        params.push(req.user.customer_id);
    } else {
        if (req.query.customer_id) { where.push("o.customer_id = ?"); params.push(req.query.customer_id); }
        if (req.query.franchise_id) { where.push("o.franchise_id = ?"); params.push(req.query.franchise_id); }
    }

    const [rows] = await db.query(
        `${ORDER_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""}
         ORDER BY o.order_date DESC, o.order_id DESC`,
        params
    );
    res.json(rows);
});

// One order with its items (admin, or the customer who placed it)
router.get("/:id", async (req, res) => {
    const [orders] = await db.query(`${ORDER_SELECT} WHERE o.order_id = ?`, [req.params.id]);
    if (!orders.length) throw httpError(404, "Order not found");

    const order = orders[0];
    if (!isAdmin(req) && order.customer_id !== req.user.customer_id) {
        throw httpError(403, "You can only view your own orders.");
    }

    const [items] = await db.query(
        `SELECT oi.order_item_id, oi.sweet_id, s.sweet_name, c.category_name, oi.quantity, oi.price,
                (oi.quantity * oi.price) AS item_total
         FROM order_items oi
         JOIN sweets s ON oi.sweet_id = s.sweet_id
         JOIN categories c ON s.category_id = c.category_id
         WHERE oi.order_id = ?`,
        [req.params.id]
    );

    const [[earned]] = await db.query(
        `SELECT COALESCE(SUM(points), 0) AS points FROM reward_transactions
         WHERE order_id = ? AND transaction_type = 'EARN'`,
        [req.params.id]
    );

    res.json({ order: { ...order, points_earned: earned.points }, items });
});

// Place an order. Customers always order for themselves; admins choose the customer.
router.post("/", async (req, res) => {
    const franchise_id = Number(req.body.franchise_id);
    const customer_id = isAdmin(req) ? Number(req.body.customer_id) : Number(req.user.customer_id);
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    if (!isPositiveInt(customer_id) || !isPositiveInt(franchise_id) || rawItems.length === 0) {
        throw httpError(400, "Customer, franchise and at least one item are required");
    }
    if (rawItems.length > 50) throw httpError(400, "Too many items in one order.");

    // Merge duplicate sweets so the same sweet cannot be counted twice against stock
    const wanted = new Map();
    for (const item of rawItems) {
        const sweetId = Number(item.sweet_id);
        const qty = Number(item.quantity);
        if (!isPositiveInt(sweetId) || !isPositiveInt(qty) || qty > 999) {
            throw httpError(400, "Invalid item details");
        }
        wanted.set(sweetId, (wanted.get(sweetId) || 0) + qty);
    }
    // Lock rows in a fixed order so two simultaneous orders cannot deadlock
    const lines = [...wanted.entries()].sort((a, b) => a[0] - b[0]);

    const result = await db.withTransaction(async (conn) => {
        const [cust] = await conn.query(`SELECT customer_id FROM customers WHERE customer_id = ?`, [customer_id]);
        if (!cust.length) throw httpError(404, "Customer not found");

        const [fr] = await conn.query(`SELECT franchise_id FROM franchises WHERE franchise_id = ?`, [franchise_id]);
        if (!fr.length) throw httpError(404, "Franchise not found");

        let total = 0;
        const priced = [];

        for (const [sweetId, qty] of lines) {
            const [stock] = await conn.query(
                `SELECT fi.quantity_available, s.price, s.sweet_name
                 FROM franchise_inventory fi
                 JOIN sweets s ON fi.sweet_id = s.sweet_id
                 WHERE fi.franchise_id = ? AND fi.sweet_id = ?
                 FOR UPDATE`,
                [franchise_id, sweetId]
            );

            if (!stock.length) throw httpError(400, "Sweet is not available at this franchise");
            if (stock[0].quantity_available < qty) {
                throw httpError(400, `Not enough ${stock[0].sweet_name} in stock (only ${stock[0].quantity_available} left)`);
            }

            total += stock[0].price * qty;
            priced.push({ sweetId, qty, price: stock[0].price });
        }

        total = Math.round(total * 100) / 100;

        const [order] = await conn.query(
            `INSERT INTO orders (customer_id, franchise_id, total_amount) VALUES (?, ?, ?)`,
            [customer_id, franchise_id, total]
        );

        for (const line of priced) {
            await conn.query(
                `INSERT INTO order_items (order_id, sweet_id, quantity, price) VALUES (?, ?, ?, ?)`,
                [order.insertId, line.sweetId, line.qty, line.price]
            );
            await conn.query(
                `UPDATE franchise_inventory SET quantity_available = quantity_available - ?
                 WHERE franchise_id = ? AND sweet_id = ?`,
                [line.qty, franchise_id, line.sweetId]
            );
        }

        // 1 reward point for every Rs.10 spent
        const points = Math.floor(total / 10);

        await conn.query(
            `INSERT INTO reward_transactions
                (customer_id, order_id, franchise_id, transaction_type, points, cashback_amount)
             VALUES (?, ?, ?, 'EARN', ?, 0)`,
            [customer_id, order.insertId, franchise_id, points]
        );
        await conn.query(
            `UPDATE customers SET reward_points = reward_points + ? WHERE customer_id = ?`,
            [points, customer_id]
        );

        const [[bal]] = await conn.query(`SELECT reward_points FROM customers WHERE customer_id = ?`, [customer_id]);

        return { order_id: order.insertId, total_amount: total, points_earned: points, reward_balance: bal.reward_points };
    });

    res.status(201).json({ message: "Order created successfully", ...result });
});

module.exports = router;
