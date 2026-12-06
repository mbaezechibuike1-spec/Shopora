/**
 * Shopora Backend
 * Simple Express API + JSON file storage
 * Admin password: youwillneverknow123
 */

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "youwillneverknow123";
const DATA_FILE = path.join(__dirname, "data.json");

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ---------- Default seed data ----------
const DEFAULT_PRODUCTS = [
  {
    id: 1,
    name: "AirPods Pro Replica ANC",
    description: "Premium wireless earbuds with active noise cancellation, spatial audio and 24h battery life. Perfect for music and calls.",
    category: "Earbuds",
    price: 18500,
    oldPrice: 28000,
    stock: 24,
    images: [
      "https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=600",
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600"
    ]
  },
  {
    id: 2,
    name: "iPhone 14 Pro Max Case",
    description: "Shockproof transparent case with MagSafe support. Slim design that protects against drops.",
    category: "Accessories",
    price: 4500,
    oldPrice: 7500,
    stock: 50,
    images: ["https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?w=600"]
  },
  {
    id: 3,
    name: "MacBook Air M2 Sleeve",
    description: "Premium leather laptop sleeve for 13-inch MacBook. Soft interior, magnetic closure.",
    category: "Laptops",
    price: 12500,
    oldPrice: 18000,
    stock: 15,
    images: ["https://images.unsplash.com/photo-1541807084-5c52b6b3adef?w=600"]
  },
  {
    id: 4,
    name: "65W GaN Fast Charger",
    description: "Compact 65W GaN charger with dual USB-C ports. Charges laptop + phone simultaneously.",
    category: "Chargers",
    price: 9800,
    oldPrice: 15000,
    stock: 30,
    images: ["https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=600"]
  },
  {
    id: 5,
    name: "Samsung Galaxy S24 Ultra",
    description: "Brand new Samsung Galaxy S24 Ultra 256GB. Titanium frame, 200MP camera, S-Pen included.",
    category: "Phones",
    price: 1250000,
    oldPrice: 1450000,
    stock: 8,
    images: [
      "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=600",
      "https://images.unsplash.com/photo-1592890288564-76628a30a657?w=600"
    ]
  },
  {
    id: 6,
    name: "Wireless Charging Stand",
    description: "3-in-1 wireless charger for iPhone, AirPods and Apple Watch. Fast 15W charging.",
    category: "Chargers",
    price: 15500,
    oldPrice: 22000,
    stock: 20,
    images: ["https://images.unsplash.com/photo-1591290619762-c588f0eaa87e?w=600"]
  },
  {
    id: 7,
    name: "Sony WH-1000XM5",
    description: "Industry-leading noise cancelling headphones.",
    category: "Earbuds",
    price: 185000,
    oldPrice: 220000,
    stock: 6,
    images: ["https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?w=600"]
  },
  {
    id: 8,
    name: "USB-C to HDMI Hub",
    description: "7-in-1 USB-C hub with HDMI 4K and 100W PD.",
    category: "Accessories",
    price: 14500,
    oldPrice: 21000,
    stock: 18,
    images: ["https://images.unsplash.com/photo-1625948515291-69613efd103f?w=600"]
  }
];

const DEFAULT_SETTINGS = {
  contactPhone: "+234 905 923 3184",
  contactEmail: "",
  address: "",
  bankAccounts: [
    { accountName: "Shopora Stores", accountNumber: "0123456789", bankName: "GTBank" },
    { accountName: "Shopora Ltd", accountNumber: "9876543210", bankName: "Access Bank" },
    { accountName: "Shopora NG", accountNumber: "1122334455", bankName: "Zenith Bank" }
  ]
};

// ---------- Data helpers ----------
function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    }
  } catch (e) {
    console.error("Failed to read data.json, using defaults", e.message);
  }
  return {
    products: DEFAULT_PRODUCTS,
    settings: DEFAULT_SETTINGS,
    orders: [],
    users: []
  };
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

// Ensure data file exists on start
if (!fs.existsSync(DATA_FILE)) {
  saveData({
    products: DEFAULT_PRODUCTS,
    settings: DEFAULT_SETTINGS,
    orders: [],
    users: []
  });
  console.log("Created data.json with seed products");
}

// ---------- Auth middleware ----------
function requireAdmin(req, res, next) {
  const password = req.headers["x-admin-password"] || req.body?.password;
  if (password === ADMIN_PASSWORD) {
    return next();
  }
  return res.status(401).json({ error: "Unauthorized. Invalid admin password." });
}

// ---------- Public API ----------

// Get all products
app.get("/api/products", (req, res) => {
  const data = loadData();
  res.json(data.products);
});

// Get single product
app.get("/api/products/:id", (req, res) => {
  const data = loadData();
  const product = data.products.find(p => p.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: "Product not found" });
  res.json(product);
});

// Get settings (public – needed for contact info & bank accounts on checkout)
app.get("/api/settings", (req, res) => {
  const data = loadData();
  res.json(data.settings);
});

// Place order (public)
app.post("/api/orders", (req, res) => {
  const { customer, items, deposit, total, bank, note } = req.body;

  if (!customer?.name || !customer?.phone || !items?.length) {
    return res.status(400).json({ error: "Missing required order fields" });
  }

  const data = loadData();

  // Reduce stock
  for (const item of items) {
    const product = data.products.find(p => p.id === item.id);
    if (!product) continue;
    if (product.stock < item.quantity) {
      return res.status(400).json({
        error: `Not enough stock for ${product.name}. Only ${product.stock} left.`
      });
    }
    product.stock -= item.quantity;
  }

  const order = {
    id: "ORD-" + Date.now().toString(36).toUpperCase(),
    customer,
    items,
    deposit: deposit || Math.ceil((total || 0) / 2),
    total: total || 0,
    bank: bank || null,
    note: note || "",
    status: "pending",
    createdAt: new Date().toISOString()
  };

  data.orders.unshift(order);

  // Save / update user
  let user = data.users.find(u => u.phone === customer.phone);
  if (!user) {
    user = {
      id: uuidv4(),
      name: customer.name,
      phone: customer.phone,
      email: customer.email || "",
      address: customer.address || "",
      orders: 1,
      totalSpent: order.deposit,
      createdAt: new Date().toISOString()
    };
    data.users.unshift(user);
  } else {
    user.name = customer.name;
    user.email = customer.email || user.email;
    user.address = customer.address || user.address;
    user.orders = (user.orders || 0) + 1;
    user.totalSpent = (user.totalSpent || 0) + order.deposit;
  }

  saveData(data);
  res.status(201).json(order);
});

// ---------- Admin API (password required) ----------

// Login check
app.post("/api/admin/login", (req, res) => {
  if (req.body.password === ADMIN_PASSWORD) {
    return res.json({ ok: true, message: "Logged in" });
  }
  res.status(401).json({ error: "Incorrect password" });
});

// Dashboard stats
app.get("/api/admin/stats", requireAdmin, (req, res) => {
  const data = loadData();
  const revenue = data.orders.reduce((s, o) => s + (o.deposit || 0), 0);
  res.json({
    products: data.products.length,
    orders: data.orders.length,
    users: data.users.length,
    revenue
  });
});

// All orders
app.get("/api/admin/orders", requireAdmin, (req, res) => {
  const data = loadData();
  res.json(data.orders);
});

// Update order status
app.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
  const data = loadData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found" });
  if (req.body.status) order.status = req.body.status;
  saveData(data);
  res.json(order);
});

// Customers
app.get("/api/admin/users", requireAdmin, (req, res) => {
  const data = loadData();
  res.json(data.users);
});

// Create product
app.post("/api/admin/products", requireAdmin, (req, res) => {
  const data = loadData();
  const maxId = data.products.reduce((m, p) => Math.max(m, p.id), 0);
  const product = {
    id: maxId + 1,
    name: req.body.name || "Untitled",
    description: req.body.description || "",
    category: req.body.category || "Accessories",
    price: Number(req.body.price) || 0,
    oldPrice: Number(req.body.oldPrice) || 0,
    stock: Number(req.body.stock) || 0,
    images: Array.isArray(req.body.images) ? req.body.images.filter(Boolean) : []
  };
  data.products.unshift(product);
  saveData(data);
  res.status(201).json(product);
});

// Update product
app.put("/api/admin/products/:id", requireAdmin, (req, res) => {
  const data = loadData();
  const idx = data.products.findIndex(p => p.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: "Product not found" });

  const p = data.products[idx];
  p.name = req.body.name ?? p.name;
  p.description = req.body.description ?? p.description;
  p.category = req.body.category ?? p.category;
  p.price = Number(req.body.price) ?? p.price;
  p.oldPrice = Number(req.body.oldPrice) ?? p.oldPrice;
  p.stock = Number(req.body.stock) ?? p.stock;
  if (Array.isArray(req.body.images)) p.images = req.body.images.filter(Boolean);

  saveData(data);
  res.json(p);
});

// Delete product
app.delete("/api/admin/products/:id", requireAdmin, (req, res) => {
  const data = loadData();
  const before = data.products.length;
  data.products = data.products.filter(p => p.id !== Number(req.params.id));
  if (data.products.length === before) {
    return res.status(404).json({ error: "Product not found" });
  }
  saveData(data);
  res.json({ ok: true });
});

// Update settings
app.put("/api/admin/settings", requireAdmin, (req, res) => {
  const data = loadData();
  data.settings = {
    ...data.settings,
    ...req.body
  };
  saveData(data);
  res.json(data.settings);
});

// Reset all data (dangerous)
app.post("/api/admin/reset", requireAdmin, (req, res) => {
  saveData({
    products: DEFAULT_PRODUCTS,
    settings: DEFAULT_SETTINGS,
    orders: [],
    users: []
  });
  res.json({ ok: true, message: "Data reset to defaults" });
});

// Fallback – serve index.html for SPA-like routing
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Shopora running on http://localhost:${PORT}`);
  console.log(`Admin password: ${ADMIN_PASSWORD}`);
});
