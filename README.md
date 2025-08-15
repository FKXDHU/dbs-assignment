# Online Shopping App

Full-stack Node.js + Express + PostgreSQL application for an online shopping platform.  
Implements product management, cart & checkout (with stored procedure), orders, reviews, nested comments, and multiple discount types.  
Authentication and authorization handled with JWT. Database interactions use stored procedures/functions where possible.

---

## Features
- **Products**: Create, retrieve, update, delete products
- **Carts**: Add/remove items, update quantity, view cart, checkout
- **Sale Orders**: Place orders using `place_orders` stored procedure with **partial fulfillment** (items with insufficient stock remain in cart)
- **Members**: Register, login, manage accounts
- **Reviews & Comments**: Post reviews, nested comment threads (YouTube-style)
- **Discounts**:
  - Product discounts (min quantity / min cart value)
  - Shipping discounts (min quantity / min cart value)
  - Discount codes (percentage or flat)
  - Supports stacking discounts
- **JWT Authentication**: Secure protected routes
- **PostgreSQL**: Core business logic implemented via stored procedures/functions

---

## Setup
clone github

# Create .env
DB_USER=
DB_PASSWORD=
DB_HOST=
DB_DATABASE=
DB_CONNECTION_LIMIT=1
PORT=3000

JWT_SECRET_KEY=
JWT_EXPIRES_IN=1h
JWT_ALGORITHM=HS256

DATABASE_URL=postgresql://<user>:<password>@<host>:<port>/<db>

# Install dependencies
npm install

# Start app
npm start
# Or with hot reload
npm run dev

# Open in browser
http://localhost:3000

