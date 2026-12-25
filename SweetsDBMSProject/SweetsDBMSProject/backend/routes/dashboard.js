const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authenticateToken, authenticateToken.requireAdmin);

// Headline numbers
router.get("/", async (req, res) => {
    const [rows] = await db.query(`
        SELECT
            (SELECT COUNT(*) FROM customers) AS total_customers,
            (SELECT COUNT(*) FROM franchises) AS total_franchises,
            (SELECT COUNT(*) FROM sweets) AS total_sweets,
            (SELECT COUNT(*) FROM orders) AS total_orders,
            (SELECT COALESCE(SUM(total_amount), 0) FROM orders) AS total_sales,
            (SELECT COUNT(*) FROM orders WHERE DATE(order_date) = CURDATE()) AS orders_today,
            (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE DATE(order_date) = CURDATE()) AS sales_today,
            (SELECT COUNT(*) FROM stock_transfers WHERE status <> 'Delivered') AS open_transfers,
            (SELECT COUNT(*) FROM franchise_inventory WHERE quantity_available = 0) AS sold_out_lines
    `);
    res.json(rows[0]);
});

// Ingredients at or below their minimum level
router.get("/low-stock", async (req, res) => {
    const [rows] = await db.query(`
        SELECT i.ingredient_id, i.ingredient_name, i.unit, ii.quantity_available, ii.minimum_stock
        FROM ingredients i
        JOIN ingredient_inventory ii ON i.ingredient_id = ii.ingredient_id
        WHERE ii.quantity_available <= ii.minimum_stock
        ORDER BY (ii.quantity_available / ii.minimum_stock) ASC
    `);
    res.json(rows);
});

// Everything the charts need, in one request
router.get("/analytics", async (req, res) => {
    const DAYS = 90;

    const [[today]] = await db.query(`SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS d`);
    const [dailyRows] = await db.query(
        `SELECT DATE_FORMAT(order_date, '%Y-%m-%d') AS day, COUNT(*) AS orders, SUM(total_amount) AS sales
         FROM orders
         WHERE order_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         GROUP BY DATE_FORMAT(order_date, '%Y-%m-%d')`,
        [DAYS - 1]
    );

    // Fill in days with no orders so the chart has no gaps
    const byDay = new Map(dailyRows.map((r) => [r.day, r]));
    const [y, m, d] = today.d.split("-").map(Number);
    const daily = [];
    for (let i = DAYS - 1; i >= 0; i--) {
        const dt = new Date(Date.UTC(y, m - 1, d - i));
        const key = dt.toISOString().slice(0, 10);
        const hit = byDay.get(key);
        daily.push({ day: key, orders: hit ? hit.orders : 0, sales: hit ? hit.sales : 0 });
    }

    const [topSweets] = await db.query(
        `SELECT s.sweet_id, s.sweet_name, c.category_name,
                SUM(oi.quantity) AS units, SUM(oi.quantity * oi.price) AS revenue
         FROM order_items oi
         JOIN sweets s ON oi.sweet_id = s.sweet_id
         JOIN categories c ON s.category_id = c.category_id
         GROUP BY s.sweet_id, s.sweet_name, c.category_name
         ORDER BY units DESC LIMIT 8`
    );

    const [byFranchise] = await db.query(
        `SELECT f.franchise_id, f.franchise_name, f.city, COUNT(o.order_id) AS orders,
                COALESCE(SUM(o.total_amount), 0) AS sales
         FROM franchises f
         LEFT JOIN orders o ON o.franchise_id = f.franchise_id
         GROUP BY f.franchise_id, f.franchise_name, f.city
         ORDER BY sales DESC`
    );

    const [byCategory] = await db.query(
        `SELECT c.category_name, SUM(oi.quantity * oi.price) AS sales, SUM(oi.quantity) AS units
         FROM order_items oi
         JOIN sweets s ON oi.sweet_id = s.sweet_id
         JOIN categories c ON s.category_id = c.category_id
         GROUP BY c.category_id, c.category_name
         ORDER BY sales DESC`
    );

    const [topCustomers] = await db.query(
        `SELECT c.customer_id, c.customer_name, COUNT(o.order_id) AS orders, SUM(o.total_amount) AS spent
         FROM orders o
         JOIN customers c ON o.customer_id = c.customer_id
         GROUP BY c.customer_id, c.customer_name
         ORDER BY spent DESC LIMIT 5`
    );

    const [recentOrders] = await db.query(
        `SELECT o.order_id, c.customer_name, f.franchise_name, o.order_date, o.total_amount
         FROM orders o
         JOIN customers c ON o.customer_id = c.customer_id
         JOIN franchises f ON o.franchise_id = f.franchise_id
         ORDER BY o.order_date DESC, o.order_id DESC LIMIT 6`
    );

    res.json({ daily, topSweets, byFranchise, byCategory, topCustomers, recentOrders });
});

module.exports = router;
