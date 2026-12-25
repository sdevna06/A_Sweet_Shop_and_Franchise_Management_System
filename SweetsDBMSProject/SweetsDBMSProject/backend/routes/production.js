const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authenticateToken, authenticateToken.requireAdmin);

router.get("/", async (req, res) => {
    const [rows] = await db.query(
        `SELECT p.production_id, s.sweet_name, c.category_name, p.quantity_produced, p.production_date
         FROM production p
         JOIN sweets s ON p.sweet_id = s.sweet_id
         JOIN categories c ON s.category_id = c.category_id
         ORDER BY p.production_date DESC, p.production_id DESC`
    );
    res.json(rows);
});

router.get("/:id/ingredients", async (req, res) => {
    const [rows] = await db.query(
        `SELECT p.production_id, s.sweet_name, i.ingredient_name, i.unit, pi.quantity_used
         FROM production_ingredients pi
         JOIN production p ON pi.production_id = p.production_id
         JOIN sweets s ON p.sweet_id = s.sweet_id
         JOIN ingredients i ON pi.ingredient_id = i.ingredient_id
         WHERE p.production_id = ?
         ORDER BY i.ingredient_name`,
        [req.params.id]
    );
    res.json(rows);
});

module.exports = router;
