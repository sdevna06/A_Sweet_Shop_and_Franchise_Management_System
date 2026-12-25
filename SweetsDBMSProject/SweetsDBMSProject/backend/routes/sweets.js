const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/authMiddleware");
const { requireAdmin } = authenticateToken;
const { httpError, isPositiveInt } = require("../utils");

const router = express.Router();
router.use(authenticateToken);

const SWEET_SELECT = `
    SELECT s.sweet_id, s.sweet_name, s.category_id, c.category_name, s.price, s.description
    FROM sweets s
    JOIN categories c ON s.category_id = c.category_id
`;

function readSweet(body) {
    const sweet_name = String(body.sweet_name || "").trim();
    const description = String(body.description || "").trim() || null;
    const price = Number(body.price);

    if (sweet_name.length < 2) throw httpError(400, "Sweet name is required.");
    if (!isPositiveInt(body.category_id)) throw httpError(400, "Please choose a category.");
    if (!Number.isFinite(price) || price <= 0 || price > 100000) {
        throw httpError(400, "Price must be a number greater than 0.");
    }

    return { sweet_name, category_id: Number(body.category_id), price: Math.round(price * 100) / 100, description };
}

// Everyone signed in can browse the catalogue
router.get("/", async (req, res) => {
    const [rows] = await db.query(`${SWEET_SELECT} ORDER BY c.category_id, s.sweet_name`);
    res.json(rows);
});

router.get("/categories", async (req, res) => {
    const [rows] = await db.query(
        `SELECT c.category_id, c.category_name, c.description, COUNT(s.sweet_id) AS sweet_count
         FROM categories c
         LEFT JOIN sweets s ON s.category_id = c.category_id
         GROUP BY c.category_id, c.category_name, c.description
         ORDER BY c.category_id`
    );
    res.json(rows);
});

router.get("/:id", async (req, res) => {
    const [rows] = await db.query(`${SWEET_SELECT} WHERE s.sweet_id = ?`, [req.params.id]);
    if (!rows.length) throw httpError(404, "Sweet not found");
    res.json(rows[0]);
});

// Admin: add a sweet
router.post("/", requireAdmin, async (req, res) => {
    const s = readSweet(req.body);
    const [result] = await db.query(
        `INSERT INTO sweets (sweet_name, category_id, price, description) VALUES (?, ?, ?, ?)`,
        [s.sweet_name, s.category_id, s.price, s.description]
    );
    const [rows] = await db.query(`${SWEET_SELECT} WHERE s.sweet_id = ?`, [result.insertId]);
    res.status(201).json(rows[0]);
});

// Admin: edit a sweet
router.put("/:id", requireAdmin, async (req, res) => {
    const s = readSweet(req.body);
    const [result] = await db.query(
        `UPDATE sweets SET sweet_name = ?, category_id = ?, price = ?, description = ? WHERE sweet_id = ?`,
        [s.sweet_name, s.category_id, s.price, s.description, req.params.id]
    );
    if (!result.affectedRows) throw httpError(404, "Sweet not found");
    const [rows] = await db.query(`${SWEET_SELECT} WHERE s.sweet_id = ?`, [req.params.id]);
    res.json(rows[0]);
});

module.exports = router;
