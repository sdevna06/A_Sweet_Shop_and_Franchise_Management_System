const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");
const { httpError } = require("../utils");

const router = express.Router();
router.use(authenticateToken, authenticateToken.requireAdmin);

const FLOW = ["Pending", "In Transit", "Delivered"];

router.get("/", async (req, res) => {
    const [rows] = await db.query(
        `SELECT st.transfer_id, f.franchise_name, f.city, st.transfer_date, st.status,
                (SELECT COUNT(*) FROM stock_transfer_items i WHERE i.transfer_id = st.transfer_id) AS item_count,
                (SELECT COALESCE(SUM(i.quantity), 0) FROM stock_transfer_items i WHERE i.transfer_id = st.transfer_id) AS total_units
         FROM stock_transfers st
         JOIN franchises f ON st.franchise_id = f.franchise_id
         ORDER BY st.transfer_date DESC, st.transfer_id DESC`
    );
    res.json(rows);
});

router.get("/:id/items", async (req, res) => {
    const [rows] = await db.query(
        `SELECT sti.transfer_item_id, sti.transfer_id, s.sweet_name, sti.quantity
         FROM stock_transfer_items sti
         JOIN sweets s ON sti.sweet_id = s.sweet_id
         WHERE sti.transfer_id = ?
         ORDER BY s.sweet_name`,
        [req.params.id]
    );
    res.json(rows);
});

// Move a transfer one step forward: Pending -> In Transit -> Delivered.
// Delivering adds the sweets to that franchise's shelf stock.
router.put("/:id/status", async (req, res) => {
    const next = req.body.status;
    if (!FLOW.includes(next)) throw httpError(400, "Status must be Pending, In Transit or Delivered.");

    await db.withTransaction(async (conn) => {
        const [rows] = await conn.query(
            `SELECT transfer_id, franchise_id, status FROM stock_transfers WHERE transfer_id = ? FOR UPDATE`,
            [req.params.id]
        );
        if (!rows.length) throw httpError(404, "Transfer not found");

        const t = rows[0];
        if (FLOW.indexOf(next) !== FLOW.indexOf(t.status) + 1) {
            throw httpError(400, `A ${t.status} transfer cannot be changed to ${next}.`);
        }

        await conn.query(`UPDATE stock_transfers SET status = ? WHERE transfer_id = ?`, [next, t.transfer_id]);

        if (next === "Delivered") {
            const [items] = await conn.query(
                `SELECT sweet_id, quantity FROM stock_transfer_items WHERE transfer_id = ?`,
                [t.transfer_id]
            );
            for (const item of items) {
                await conn.query(
                    `INSERT INTO franchise_inventory (franchise_id, sweet_id, quantity_available)
                     VALUES (?, ?, ?)
                     ON DUPLICATE KEY UPDATE quantity_available = quantity_available + ?`,
                    [t.franchise_id, item.sweet_id, item.quantity, item.quantity]
                );
            }
        }
    });

    res.json({ message: `Transfer #${req.params.id} is now ${next}.`, status: next });
});

module.exports = router;
