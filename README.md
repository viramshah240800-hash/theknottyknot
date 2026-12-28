# The Knotty Knot

The Knotty Knot is a JavaScript-only MERN e-commerce website. The frontend
uses React and Tailwind CSS, with custom CSS for brand-specific details. Phase
1 created the React and Express foundations. Phase 2 added the MongoDB
connection setup and Mongoose models. The catalog pages use MongoDB-backed
product and category APIs. Customer authentication and a role-protected admin
dashboard now support product and category management.

## How the parts communicate

1. React displays the pages in the customer's browser.
2. Axios sends HTTP requests from React to the Express API.
3. Express routes pass requests to controllers.
4. Controllers use Mongoose models to read and save MongoDB records.
5. MongoDB stores customers, products, orders, and other shop information.

The frontend's Vite development server forwards `/api` requests to the backend
on port 5000. This keeps local browser requests simple. The backend reads its
MongoDB connection string from `backend/.env`; credentials never belong in
frontend files.

## Product catalog API

The shop screens request real records through these public API endpoints:

| Method and path | Purpose |
| --- | --- |
| `GET /api/categories` | Lists active categories for the shop filter. |
| `GET /api/products` | Lists products and accepts `search`, `category` (slug), `sort` (`newest`, `price-asc`, or `price-desc`), `page`, and `limit` query parameters. |
| `GET /api/products/:id` | Returns one product by its MongoDB ObjectId. |

Product-list responses include `products` and `pagination` (`page`, `limit`,
`total`, and `pages`). The API validates search and sorting parameters and
populates each product's category name and slug. The product detail page uses
the product's MongoDB ID from the URL.

## Customer sign-up and sign-in

The authentication API provides:

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/register` | Creates a customer account and signs the customer in. |
| `POST /api/auth/login` | Checks the email and password, then signs the customer in. |
| `POST /api/auth/logout` | Clears the sign-in cookie. |
| `GET /api/auth/me` | Returns the signed-in user's safe profile fields. |

Passwords are hashed with bcrypt before being saved. The server sends the JWT
in an HTTP-only cookie, so frontend JavaScript cannot read it. Public
registration always assigns the customer role; the browser cannot create an
administrator account. JWT signing uses a private `JWT_SECRET` in
`backend/.env`, which must contain at least 32 characters. Generate one on your
computer with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copy the printed value into `JWT_SECRET` in `backend/.env`. Do not share that
value or put it into frontend files. The backend checks that it is configured
before starting. The sign-in and registration pages use this API; `/account`
redirects signed-out visitors to sign-in.

## Administrator dashboard

Sign in with an administrator account and visit `/admin` to manage products,
or `/admin/categories` to manage categories on a dedicated page. Bracelet
charms and requests have their own management page at `/admin/bracelets`.
Public sign-up always creates a customer account. To promote your own account,
register normally, open the `users` collection in MongoDB Compass, filter by
your email, change that document's `role` from `customer` to `admin`, save,
then sign out and sign in again. Do not create a user manually: the website
must hash the password.

The backend checks the user's current database role on every administrator
request. Hiding or deleting a category does not allow customers to bypass this
check. A category cannot be deleted while products still refer to it.

| Method and path | Purpose |
| --- | --- |
| `GET /api/admin/dashboard` | Returns sales from paid orders and order, customer, product, and category counts. |
| `GET /api/admin/products` | Lists products for management; accepts `page`, `limit` (up to 100), and `search`. |
| `POST /api/admin/products` | Adds a validated product. |
| `PUT /api/admin/products/:id` | Updates a product. |
| `DELETE /api/admin/products/:id` | Deletes a product. |
| `GET /api/admin/categories` | Lists all categories, including hidden ones. |
| `POST /api/admin/categories` | Adds a category. |
| `PUT /api/admin/categories/:id` | Updates a category. |
| `DELETE /api/admin/categories/:id` | Deletes a category not currently used by products. |
| `POST /api/admin/uploads/images` | Saves up to 8 supported image files to the backend's local uploads folder. |

The admin screen adds product images by selecting files and clicking **Upload
selected images**; it does not ask you to paste image URLs. Upload JPEG, PNG,
or WebP files up to 5 MB each. The backend stores files under
`backend/uploads/products/` and serves them at `/uploads/products/...`; no
third-party image account or credentials are needed. Uploaded files are
excluded from Git. For deployment, ensure `/uploads` is routed to the backend
and use persistent storage for `backend/uploads/`, since local files may be
lost if the hosting environment replaces its disk.

Each product can have up to 8 images. The product page displays every saved
image as a thumbnail; selecting a thumbnail shows that photo in the large
preview.

The admin dashboard also includes a separate homepage carousel uploader.
Administrators can select any number of JPEG, PNG, or WebP images up to 5 MB
each. Saving replaces the complete carousel list, and the selected URLs are
stored in the `SiteSetting` MongoDB document.

Each current carousel image also has its own file input and replace button.
This updates only that image position in the MongoDB array and leaves every
other carousel image unchanged.

The carousel manager also supports adding one image at a time and deleting
individual images. Add appends a new uploaded image to the MongoDB array;
delete removes only the selected array position.

The dashboard's sales total includes orders whose payment status is `paid`;
sales remain zero until checkout creates paid orders.

Paid product orders reserve available stock in MongoDB when payment is
confirmed. Moving an order to processing does not deduct stock a second time;
older orders without a reservation are reserved when first moved to processing.
Made-to-order products are excluded. Cancelling a confirmed or processing order
restores reserved stock, and paid Razorpay orders are refunded through Razorpay
before cancellation is finalized. Manually recorded payments must be refunded
separately. These inventory changes use MongoDB transactions, so the deployment
must use a replica set or another transaction-capable MongoDB configuration.
Products with stock reserved for active orders cannot be deleted.

## Test Razorpay checkout

Product checkout already uses Razorpay when both API credentials are configured.
To test it without collecting real payments:

1. In your Razorpay account, switch to **Test Mode** and generate its API key
   pair.
2. Put the test key ID and key secret in `RAZORPAY_KEY_ID` and
   `RAZORPAY_KEY_SECRET` in `backend/.env`, then restart the backend.
3. Sign in to the site, add a product to your bag, and complete checkout using
   Razorpay's test payment details.

Razorpay test credentials use the test gateway and do not charge real money.
Keep the key secret only in `backend/.env`; never put it in frontend settings or
share it. Do not use live API credentials for testing. If Razorpay credentials
are not configured, checkout follows the temporary manual-payment path instead
and does not test the payment gateway.

## Custom bracelet builder

Signed-in customers can open `/bracelet-builder` and drag charms onto the
bracelet's fixed drop spots. The builder uses the active bracelet style named
`reguler` (case-insensitive) when present, and falls back to the bundled
bracelet illustration otherwise. The base price is ₹100 and
includes up to 3 charms; each additional charm costs ₹20. Customers can add up
to 8 charms and submit a pending request with an optional wrist size and note.
There is no payment in this flow. The server calculates the total and saves an
ordered snapshot with each charm's bracelet position.

Customers can open the notification bell in the site header to view saved
updates for bracelet requests submitted, accepted, rejected, or updated with a
maker reply. Clearing the bell hides older updates without deleting the order
history.

Administrators can use **Manage bracelet builder** on `/admin` to create,
edit, hide, or delete charms and review the latest 100 requests. A request can
be marked pending, approved, or rejected with an optional reply. Charm images
are uploaded to MongoDB GridFS, and the admin upload endpoint is separate from
the local product-image upload service. Style management is not shown on this
admin page.

The starter catalog uses six original transparent SVG charm illustrations in
`frontend/public/assets/charms/`. Run `npm run seed:bracelet-charms` from
`backend` to add them to the database; their image bytes are stored in GridFS.
Run `npm run migrate:bracelet-mongo` once to move existing bracelet styles,
charm images, and saved order snapshots into GridFS, and to backfill the
separate `notifications` collection. The migration is safe to rerun. It also
preserves the prior clear-all state while leaving the order's embedded event
history intact. The original source images remain in the project for seeding
and recovery; customer-facing bracelet image URLs are served from GridFS.

| Method and path | Purpose |
| --- | --- |
| `GET /api/bracelets` | Returns the active `reguler` base, active charms, and pricing rules. |
| `GET /api/bracelets/images/:id` | Streams a bracelet or charm image stored in GridFS. |
| `GET /api/bracelets/images/assets/reguler-bracelet-base.svg` | Streams the built-in bracelet base from GridFS. |
| `POST /api/bracelets/orders` | Creates a signed-in customer's bracelet request. |
| `GET /api/bracelets/orders/mine` | Lists the signed-in customer's requests and admin replies. |
| `GET /api/notifications` | Lists uncleared notifications from the `notifications` collection. |
| `DELETE /api/notifications` | Marks the signed-in customer's notifications as cleared. |
| `GET /api/admin/bracelet-builder/charms` | Lists all charms for administrators. |
| `POST /api/admin/bracelet-builder/charms` | Adds a charm. |
| `PUT /api/admin/bracelet-builder/charms/:id` | Updates a charm. |
| `DELETE /api/admin/bracelet-builder/charms/:id` | Deletes a charm; saved order snapshots remain intact. |
| `POST /api/admin/bracelet-builder/images` | Uploads a bracelet charm image to GridFS. |
| `GET /api/admin/bracelet-builder/orders` | Lists the latest 100 bracelet requests. |
| `PUT /api/admin/bracelet-builder/orders/:id` | Updates request status and admin reply. |

## Project layout

```text
the-knotty-knot/
|-- backend/
|   |-- config/          MongoDB connection and service configuration
|   |-- controllers/     Request-handling logic (added as features are built)
|   |-- middleware/      Shared request checks, such as authentication
|   |-- models/          Mongoose schemas for database collections
|   |-- routes/          API endpoints
|   |-- test/            Backend model tests
|   |-- utils/           Small reusable backend helpers
|   |-- uploads/         Locally stored product images (generated, not committed)
|   |-- app.js           Express app and middleware setup
|   |-- server.js        Starts the backend server
|   |-- .env.example     Safe template for backend environment settings
|   `-- .env             Your private MongoDB connection string (create locally)
|-- frontend/
|   |-- public/assets/   Public files such as the original brand logo
|   |-- src/
|   |   |-- assets/      Imported images and other frontend assets
|   |   |-- components/  Reusable interface pieces
|   |   |-- context/     Shared React state
|   |   |-- css/         Global and page styling
|   |   |-- pages/       Route-level screens
|   |   |-- services/    API communication helpers
|   |   |-- utils/       Small shared frontend helpers
|   |   |-- App.jsx      Client routes
|   |   `-- main.jsx     React entry point and global imports
|   |-- index.html       Browser page entry point
|   `-- vite.config.js   Frontend dev server and API proxy
|-- .gitignore
`-- README.md
```

The `.gitkeep` files preserve currently empty folders so their intended
structure is visible. They can be removed once real files are added.

## Run the starter

Before starting the backend, copy `backend/.env.example` to `backend/.env` and
replace the `MONGO_URI` example with the connection string from your Atlas
cluster. Keep the `.env` file private and do not send it to anyone.

Use two terminals, one for each app:

```powershell
cd backend
npm install
npm run dev
```

```powershell
cd frontend
npm install
npm run dev
```

Open the frontend URL printed by Vite (normally `http://localhost:5173`) and
visit `/shop` to see products loaded from MongoDB. You can also visit
`http://localhost:5000/api/health` to see the API health response. The backend
connects to MongoDB before it starts listening; without a working `MONGO_URI`
it reports the problem and exits.

## Database models

Each model defines the shape and basic validation rules for one MongoDB
collection. Mongoose converts model names into collection names, usually
lowercase plurals.

| Model | Collection | Purpose and links |
| --- | --- | --- |
| User | `users` | Customer or administrator account; passwords are hidden from normal query results and JSON output. |
| BraceletStyle | `braceletstyles` | Optional active `reguler` base image; the builder has a bundled fallback. |
| Charm | `charms` | Admin-managed charm name, image, and active state. |
| BraceletOrder | `braceletorders` | Customer's ordered bracelet design and placement snapshot, calculated total, status, and admin reply. |
| Notification | `notifications` | Separate per-user bracelet update inbox; clearing an item does not remove order history. |
| Category | `categories` | Product category name, URL slug, and active state. |
| Product | `products` | Product details; `category` points to a Category. |
| Address | `addresses` | Saved delivery details; `user` points to a User. |
| Order | `orders` | Purchased item and delivery snapshots; `user` points to a User and each item points to a Product. |
| Cart | `carts` | One cart per User; items point to Products. |
| Wishlist | `wishlists` | One wishlist per User; products point to Products. |
| Coupon | `coupons` | Discount rules and usage limits. |
| Review | `reviews` | Product rating and comment; links to User, Product, and optionally Order. |
| CustomOrder | `customorders` | Personalisation request; links to User and optionally Product. |

```text
Category 1 ---- many Products
User 1 -------- many Addresses
User 1 -------- many Orders -------- many Products
User 1 -------- one Cart ----------- many Products
User 1 -------- one Wishlist ------- many Products
User 1 -------- many Reviews ------- one Product
User 1 -------- many CustomOrders -- optional Product
User 1 -------- many BraceletOrders -- style and ordered charm snapshots
User 1 -------- many Notifications --- bracelet request updates
BraceletStyle 1 --- many BraceletOrders
Charm 1 ---------- many BraceletOrders
```

The arrows represent MongoDB ObjectId references. Order items also save the
product name and price at the time of purchase, so later catalog edits do not
change an old receipt. A model defines a collection's schema; MongoDB creates
the database and collection when the first document is saved.

Bracelet and charm image files are stored in the `braceletImages.files` and
`braceletImages.chunks` GridFS collections. MongoDB records keep the image
endpoint URL, while order snapshots preserve the image selected when the
request was submitted.

## Set up MongoDB Atlas

1. Create an account at [MongoDB Atlas](https://www.mongodb.com/atlas/database)
   and create a project for The Knotty Knot.
2. Create a free shared cluster. Choose a region near you and keep the default
   cluster security settings.
3. In **Database Access**, add a database user. Give it a new password and the
   minimum read/write access needed for the project database. This is separate
   from your Atlas website login.
4. In **Network Access**, add your current IP address. Do not allow access from
   every IP address for a real deployment.
5. From the cluster's **Connect** menu, choose the application/driver option
   and copy the connection string. Replace its database name with
   `the_knotty_knot` if one is not already present. Encode special characters
   in the database user's password as URL-encoded characters.
6. Copy `backend/.env.example` to `backend/.env`, then set `MONGO_URI` to your
   connection string. Keep the password private. `.env` is ignored by Git.
7. Start the backend. `backend/config/db.js` reads `MONGO_URI` and connects via
   Mongoose before Express starts accepting requests.

The database name is the path after the cluster host in the connection string
(`the_knotty_knot` in this example). It may not appear in Atlas until the first
document is saved. Collections are created when records are first written.

## Connect MongoDB Compass

1. Download and install [MongoDB Compass](https://www.mongodb.com/products/tools/compass).
2. In Atlas, open the cluster's **Connect** menu and choose **Compass**. Copy
   the connection string, then put it in Compass's connection field. Use the
   database user's credentials and the same IP access rule as the backend.
3. Select **Connect**. In the left sidebar, expand `the_knotty_knot` to see its
   collections, such as `users`, `products`, and `orders`.
4. Select a collection to view its documents. The **Filter** box accepts a
   MongoDB query, for example `{ "name": /penguin/i }` for products or
   `{ "status": "pending" }` for orders.
5. Use **Add Data** to insert a document, edit a document in its row, or use
   the row's delete action to remove one. Changes in Compass directly change
   the database, so use care with real customer and order records.

Keep the Atlas connection string private in both the backend `.env` file and
your Compass connection configuration. Never put it in React code, screenshots,
or public messages.
