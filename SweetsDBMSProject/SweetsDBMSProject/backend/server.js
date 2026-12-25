require("dotenv").config();
const express = require("express");
const cors = require("cors");
require("./db");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api", require("./routes/auth"));              // /login /register /me
app.use("/api/sweets", require("./routes/sweets"));
app.use("/api/customers", require("./routes/customers"));
app.use("/api/franchises", require("./routes/franchises"));
app.use("/api/ingredients", require("./routes/ingredients"));
app.use("/api/production", require("./routes/production"));
app.use("/api/transfers", require("./routes/transfers"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/rewards", require("./routes/rewards"));
app.use("/api/dashboard", require("./routes/dashboard"));

app.get("/", (req, res) => {
    res.json({ message: "Sweets DBMS Backend is running!" });
});

app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
});

// One place that turns thrown errors into JSON responses
app.use((err, req, res, next) => {
    if (err.status) {
        return res.status(err.status).json({ error: err.message });
    }
    if (err.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ error: "That value already exists." });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong on the server." });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
