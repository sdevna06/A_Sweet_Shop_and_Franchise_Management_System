const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");
const { requireAdmin } = authenticateToken;
const { httpError } = require("../utils");

const router = express.Router();
router.use(authenticateToken);

// Everyone signed in can see the branches (customers pick one to shop from)
router.get("/", async (req, res) => {
    const [rows] = await db.query(
        `SELECT f.franchise_id, f.franchise_name, f.city, f.address, f.phone,
                (SELECT COUNT(*) FROM franchise_inventory fi
                    WHERE fi.franchise_id = f.franchise_id AND fi.quantity_available > 0) AS sweets_in_stock,
                (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o
                    WHERE o.franchise_id = f.franchise_id) AS total_sales
         FROM franchises f
         ORDER BY f.franchise_id`
    );

    // Sales figures are for the owner's eyes only
    if (req.user.role !== "admin") rows.forEach((r) => delete r.total_sales);

    res.json(rows);
});

// What a branch has on its shelves right now
router.get("/:id/inventory", async (req, res) => {
    const [rows] = await db.query(
        `SELECT f.franchise_id, f.franchise_name,
                s.sweet_id, s.sweet_name, s.price, s.description,
                c.category_id, c.category_name,
                fi.quantity_available
         FROM franchise_inventory fi
         JOIN franchises f ON fi.franchise_id = f.franchise_id
         JOIN sweets s ON fi.sweet_id = s.sweet_id
         JOIN categories c ON s.category_id = c.category_id
         WHERE fi.franchise_id = ?
         ORDER BY c.category_id, s.sweet_name`,
        [req.params.id]
    );
    res.json(rows);
});

module.exports = router;
