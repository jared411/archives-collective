# Archives Collective (Neon prototype)

Shop, cart and admin on Neon Postgres, hosted on Vercel.

## Set up once
1. In Neon's SQL Editor, run `db/schema.sql`.
2. Create a Vercel project from this branch (`neon-prototype`).
3. In Vercel → Settings → Environment Variables, add:
   - `DATABASE_URL` (the Neon connection string, from Neon's Connect button)
   - `ADMIN_PASSWORD` (a strong password you choose)
   - `SESSION_SECRET` (a long random text, at least 32 characters)
4. Deploy. Open `/admin.html` and sign in.

## Files
- `index.html`, `style.css`, `app.js`: the shop, cart and checkout
- `admin.html`, `admin.js`: products, orders and sales totals
- `api/products.js`: list, add, edit, delete products (add/edit/delete need sign-in)
- `api/orders.js`: place orders (public); list, update status (sign-in)
- `api/login.js`, `api/logout.js`, `api/me.js`: admin sign-in
- `api/_lib.js`: database connection and sign-in helpers
- `db/schema.sql`: the tables

## Stock rules
Stock goes down when an order is placed. Cancelling an order gives the stock back; reopening a cancelled order takes it again.
