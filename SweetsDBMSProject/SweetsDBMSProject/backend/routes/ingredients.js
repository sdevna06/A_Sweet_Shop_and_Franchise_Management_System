const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");
const { httpError } = require("../utils");

const router = express.Router();
router.use(authenticateToken, authenticateToken.requireAdmin);

router.get("/", async (req, res) => {
    const [rows] = await db.query(`SELECT ingredient_id, ingredient_name, unit FROM ingredients ORDER BY ingredient_name`);
    res.json(rows);
});

const INVENTORY_SELECT = `
    SELECT i.ingredient_id, i.ingredient_name, i.unit,
           ii.quantity_available, ii.minimum_stock, ii.last_updated,
           (ii.quantity_available <= ii.minimum_stock) AS is_low
    FROM ingredients i
    JOIN ingredient_inventory ii ON i.ingredient_id = ii.ingredient_id
`;

router.get("/inventory", async (req, res) => {
    const [rows] = await db.query(`${INVENTORY_SELECT} ORDER BY i.ingredient_name`);
    res.json(rows.map((r) => ({ ...r, is_low: Boolean(r.is_low) })));
});

// Add stock to an ingredient after a purchase
router.post("/:id/restock", async (req, res) => {
    const qty = Number(req.body.quantity);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 1000000) {
        throw httpError(400, "Quantity must be a number greater than 0.");
    }

    const [r] = await db.query(
        `UPDATE ingredient_inventory SET quantity_available = quantity_available + ? WHERE ingredient_id = ?`,
        [qty, req.params.id]
    );
    if (!r.affectedRows) throw httpError(404, "Ingredient not found");

    const [rows] = await db.query(`${INVENTORY_SELECT} WHERE i.ingredient_id = ?`, [req.params.id]);
    res.json({ ...rows[0], is_low: Boolean(rows[0].is_low) });
});

module.exports = router;
