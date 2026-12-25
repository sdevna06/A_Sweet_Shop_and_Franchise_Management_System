# Sweets DBMS

Sweet-shop franchise management with two sides in one app:

- **Admin**: dashboard, orders, customers, rewards, sweets, franchises, stock transfers, production, ingredients.
- **Customer**: sign in (or create an account), browse a branch's live stock, add to cart, place orders, track orders, earn and redeem reward points.

Stack: React (Vite) + Express + MySQL, JWT login.

## Run it

You need Node.js 18+ and MySQL 8 (or MariaDB 10.5+).

**1. Database** (this *replaces* any existing `sweets_db`, see the warning at the top of the file)

```
mysql -u root -p < database/sweets_db.sql
```

On Windows you can also open `database/sweets_db.sql` in MySQL Workbench and run it.

**2. Backend**: edit `backend/.env` if your MySQL password differs, then

```
cd backend
npm install
npm start          # http://localhost:5000
```

**3. Frontend**

```
cd frontend
npm install
npm run dev        # http://localhost:5173
```

## Logins

| Who      | Username                         | Password   |
|----------|----------------------------------|------------|
| Admin    | `admin`                          | `admin123` |
| Customer | any customer, e.g. `anjali.reddy`, `nisha.kulkarni`, `shruti.bhat` | `sweet123` |

Every one of the 60 customers has a login (`first.last`, all lower case). New people can also use **Create an account** on the sign-in screen. Change these passwords and `JWT_SECRET` in `backend/.env` before putting this anywhere public.

## What is in the data

60 sweets in 10 categories, 60 customers, 8 franchises, 30 ingredients, about 340 orders spread over the last 90 days, reward history that reconciles exactly with each customer's balance, 70 production batches and 62 stock transfers. Dates are relative to the day you import the file, so the charts are always current. A few ingredients are deliberately low and a few shelf items sold out so those screens have something to show.

## Who can do what

| Area | Admin | Customer |
|------|:-----:|:--------:|
| Dashboard, customers list, ingredients, production, transfers | yes | no |
| Browse sweets and branch stock | yes | yes |
| Place an order | for any customer | for themselves |
| View orders and rewards | all | only their own |
| Add / edit sweets and customers | yes | no (can edit own profile) |
| Redeem points | any customer | their own |

This is enforced on the server (`backend/middleware/authMiddleware.js` and the checks inside each route), not just hidden in the UI.

## Rules built in

- 1 reward point per ₹10 spent; every 100 points redeems for ₹10 cashback.
- Orders lock the stock rows inside a transaction, so two people cannot buy the last piece at once. Duplicate lines for the same sweet are merged before the stock check.
- A stock transfer moves Pending, then In Transit, then Delivered. Delivering adds the sweets to that branch's shelves.

## Project layout

```
backend/    Express API  (routes/ one file per area, db.js = connection pool)
frontend/   React app    (src/pages/admin, src/pages/customer, src/components, src/styles.css)
database/   sweets_db.sql  (schema + data)
```

## Handy shortcuts

Press `/` in the shop to jump to search. Every admin table can be searched, sorted by clicking a column, paged, and exported to CSV.
