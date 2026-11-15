import { relations, sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Kumissa data model.
 *
 * Money is always stored as an integer number of pesewas (GHS minor units).
 * Timestamps are stored as epoch milliseconds.
 */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());
const updatedAt = () =>
  integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date());

/* ───────────────────────────── Accounts ───────────────────────────── */

export const users = sqliteTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  phone: text("phone"),
  role: text("role", { enum: ["customer", "admin"] }).notNull().default("customer"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    /** SHA-256 of the session token; the raw token only ever lives in the cookie. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResetTokens = sqliteTable("password_reset_tokens", {
  /** SHA-256 of the emailed token. */
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
});

export const addresses = sqliteTable(
  "addresses",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    line1: text("line1").notNull(),
    line2: text("line2"),
    city: text("city").notNull(),
    region: text("region"),
    postalCode: text("postal_code"),
    country: text("country").notNull(),
    isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("addresses_user_idx").on(t.userId)],
);

/* ───────────────────────────── Catalogue ───────────────────────────── */

export const categories = sqliteTable("categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  position: integer("position").notNull().default(0),
});

export type ProductColour = { name: string; hex: string };

export const products = sqliteTable(
  "products",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    /** Unit price in pesewas. */
    price: integer("price").notNull(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    sizes: text("sizes", { mode: "json" }).$type<string[]>().notNull(),
    colours: text("colours", { mode: "json" }).$type<ProductColour[]>().notNull(),
    fabric: text("fabric").notNull().default(""),
    care: text("care").notNull().default(""),
    /** Bullet points shown under "Details & fit". One per line. */
    details: text("details").notNull().default(""),
    /**
     * Pieces physically on hand. This is the single source of truth for
     * inventory; it only ever changes through `src/lib/inventory.ts`.
     */
    stock: integer("stock").notNull().default(0),
    /** How many pieces the fabric allowed in total ("Edition of 12"). */
    editionSize: integer("edition_size").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
    isNew: integer("is_new", { mode: "boolean" }).notNull().default(false),
    /** Which illustrated plate to show until real photography is uploaded. */
    placeholderStyle: text("placeholder_style"),
    /** Keep showing the illustration alongside uploaded photographs. */
    showIllustration: integer("show_illustration", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("products_category_idx").on(t.categoryId),
    index("products_active_idx").on(t.isActive),
    // The database itself refuses to let stock go negative.
    check("products_stock_non_negative", sql`${t.stock} >= 0`),
  ],
);

/**
 * Pieces on hand for each size of a product. `products.stock` is always the
 * sum of these rows (2 × M + 2 × L → 4) and is kept in step by
 * `src/lib/inventory.ts`.
 */
export const productStock = sqliteTable(
  "product_stock",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    size: text("size").notNull(),
    quantity: integer("quantity").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.productId, t.size] }), check("product_stock_non_negative", sql`${t.quantity} >= 0`)],
);

export const productImages = sqliteTable(
  "product_images",
  {
    id: id(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    alt: text("alt").notNull().default(""),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("product_images_product_idx").on(t.productId)],
);

/** Audit trail: every change to `products.stock` writes one row here. */
export const stockMovements = sqliteTable(
  "stock_movements",
  {
    id: id(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    /** Size the change applied to. */
    size: text("size"),
    delta: integer("delta").notNull(),
    /** Total pieces of the product on hand after the change. */
    stockAfter: integer("stock_after").notNull(),
    reason: text("reason", { enum: ["initial", "sale", "admin_adjustment", "refund_restock"] }).notNull(),
    orderId: text("order_id"),
    createdAt: createdAt(),
  },
  (t) => [index("stock_movements_product_idx").on(t.productId)],
);

/**
 * A temporary hold on stock while a customer is paying. Holds expire on their
 * own, so abandoned checkouts never lock pieces away for good.
 */
export const stockReservations = sqliteTable(
  "stock_reservations",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    size: text("size").notNull().default(""),
    quantity: integer("quantity").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    index("stock_reservations_product_idx").on(t.productId, t.expiresAt),
    index("stock_reservations_order_idx").on(t.orderId),
  ],
);

/* ───────────────────────────── Cart & wishlist ───────────────────────────── */

export const carts = sqliteTable(
  "carts",
  {
    id: id(),
    /** Anonymous visitor id from the guest cookie. */
    guestId: text("guest_id").unique(),
    userId: text("user_id")
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    updatedAt: updatedAt(),
  },
);

export const cartItems = sqliteTable(
  "cart_items",
  {
    id: id(),
    cartId: text("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    size: text("size").notNull(),
    colour: text("colour").notNull(),
    quantity: integer("quantity").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("cart_items_line_idx").on(t.cartId, t.productId, t.size, t.colour)],
);

export const wishlistItems = sqliteTable(
  "wishlist_items",
  {
    id: id(),
    guestId: text("guest_id"),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("wishlist_guest_idx").on(t.guestId, t.productId),
    uniqueIndex("wishlist_user_idx").on(t.userId, t.productId),
  ],
);

/* ───────────────────────────── Shipping ───────────────────────────── */

export const SHIPPING_ZONES = [
  "pickup",
  "ghana",
  "west_africa",
  "africa",
  "europe",
  "north_america",
  "rest_of_world",
] as const;
export type ShippingZone = (typeof SHIPPING_ZONES)[number];

export const shippingMethods = sqliteTable("shipping_methods", {
  id: id(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  carrier: text("carrier").notNull().default(""),
  zone: text("zone", { enum: SHIPPING_ZONES }).notNull(),
  /** Price in pesewas. Editable in Admin → Shipping. */
  price: integer("price").notNull(),
  eta: text("eta").notNull().default(""),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  position: integer("position").notNull().default(0),
});

/* ───────────────────────────── Orders ───────────────────────────── */

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "paid", "failed", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const orders = sqliteTable(
  "orders",
  {
    id: id(),
    /** Human-facing order number, e.g. KM-7F3K9Q. */
    number: text("number").notNull().unique(),
    /** Unguessable token that lets a guest view their own confirmation page. */
    accessToken: text("access_token").notNull(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    /** Cart this order was created from; emptied once payment is confirmed. */
    cartId: text("cart_id"),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    line1: text("line1").notNull().default(""),
    line2: text("line2"),
    city: text("city").notNull().default(""),
    region: text("region"),
    postalCode: text("postal_code"),
    country: text("country").notNull(),
    note: text("note"),
    shippingCode: text("shipping_code").notNull(),
    shippingName: text("shipping_name").notNull(),
    shippingAmount: integer("shipping_amount").notNull(),
    subtotal: integer("subtotal").notNull(),
    total: integer("total").notNull(),
    currency: text("currency").notNull().default("GHS"),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("pending_payment"),
    paymentStatus: text("payment_status", { enum: PAYMENT_STATUSES }).notNull().default("unpaid"),
    /** Reference we generate and send to Paystack. Never card data. */
    paymentReference: text("payment_reference").notNull().unique(),
    paymentChannel: text("payment_channel"),
    paystackTransactionId: text("paystack_transaction_id"),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
    trackingNumber: text("tracking_number"),
    /** Set when payment arrived but stock had already gone (hold expired). */
    needsAttention: integer("needs_attention", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("orders_user_idx").on(t.userId),
    index("orders_email_idx").on(t.email),
    index("orders_status_idx").on(t.status),
    index("orders_created_idx").on(t.createdAt),
  ],
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    /** Kept nullable so an order survives its product being deleted. */
    productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: text("product_name").notNull(),
    productSlug: text("product_slug").notNull(),
    sku: text("sku").notNull(),
    size: text("size").notNull(),
    colour: text("colour").notNull(),
    unitPrice: integer("unit_price").notNull(),
    quantity: integer("quantity").notNull(),
    imageUrl: text("image_url"),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const orderEvents = sqliteTable(
  "order_events",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

/* ───────────────────────────── Misc ───────────────────────────── */

export const designRequests = sqliteTable("design_requests", {
  id: id(),
  productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
  productName: text("product_name").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message"),
  status: text("status", { enum: ["new", "contacted", "closed"] }).notNull().default("new"),
  createdAt: createdAt(),
});

export const contactMessages = sqliteTable("contact_messages", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull().default(""),
  message: text("message").notNull(),
  createdAt: createdAt(),
});

export const newsletterSubscribers = sqliteTable("newsletter_subscribers", {
  id: id(),
  email: text("email").notNull().unique(),
  createdAt: createdAt(),
});

/** Editorial imagery slots (hero, story…), replaceable in Admin → Imagery. */
export const siteImages = sqliteTable("site_images", {
  slot: text("slot").primaryKey(),
  url: text("url").notNull(),
  alt: text("alt").notNull().default(""),
  updatedAt: updatedAt(),
});

export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: integer("reset_at").notNull(),
});

/* ───────────────────────────── Relations ───────────────────────────── */

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  images: many(productImages),
}));
export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));
export const categoriesRelations = relations(categories, ({ many }) => ({ products: many(products) }));
export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
  events: many(orderEvents),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));
export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  addresses: many(addresses),
}));
export const addressesRelations = relations(addresses, ({ one }) => ({
  user: one(users, { fields: [addresses.userId], references: [users.id] }),
}));
export const cartsRelations = relations(carts, ({ many }) => ({ items: many(cartItems) }));
export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  product: one(products, { fields: [cartItems.productId], references: [products.id] }),
}));
