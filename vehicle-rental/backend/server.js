const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const TN_DISTRICTS = [
  "Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore",
  "Dharmapuri", "Dindigul", "Erode", "Kallakurichi", "Kancheepuram",
  "Kanniyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai",
  "Nagapattinam", "Namakkal", "Nilgiris", "Perambalur", "Pudukkottai",
  "Ramanathapuram", "Ranipet", "Salem", "Sivaganga", "Tenkasi",
  "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli", "Tirunelveli",
  "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur",
  "Vellore", "Viluppuram", "Virudhunagar"
];

const users = [
  { id: 1, name: "Velan Admin", email: "admin@velan.in", password: "admin", role: "admin" },
  { id: 2, name: "Karthik Rider", email: "rider@velan.in", password: "user", role: "user" }
];

const baseVehicles = [
  {
    name: "Royal Enfield Hunter 350",
    type: "Bike",
    fuel: "Petrol",
    pricePerDay: 850,
    image: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=500"
  },
  {
    name: "Ather 450X Gen 3",
    type: "Scooter",
    fuel: "EV",
    pricePerDay: 650,
    image: "https://images.unsplash.com/photo-1609630875171-b1321377ee65?w=500"
  },
  {
    name: "Hyundai Creta SX",
    type: "Car",
    fuel: "Diesel",
    pricePerDay: 2400,
    image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=500"
  },
  {
    name: "Maruti Fronx Turbo",
    type: "Car",
    fuel: "Petrol",
    pricePerDay: 1850,
    image: "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=500"
  }
];

const vehicles = TN_DISTRICTS.flatMap((district, dIdx) =>
  baseVehicles.map((v, vIdx) => ({
    id: dIdx * 4 + vIdx + 1,
    name: v.name,
    type: v.type,
    fuel: v.fuel,
    pricePerDay: v.pricePerDay + (dIdx % 3) * 100,
    location: district,
    image: v.image,
    available: true,
    maintenance: false
  }))
);

const bookings = [];
let nextBookingId = 1;
let nextVehicleId = vehicles.length + 1;
let nextUserId = users.length + 1;

const computeRentalDuration = (pickupDate, returnDate, days) => {
  if (pickupDate && returnDate) {
    const start = new Date(pickupDate).getTime();
    const end = new Date(returnDate).getTime();
    if (!Number.isNaN(start) && !Number.isNaN(end) && end > start) {
      const hours = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60)));
      return { hours, days: Math.max(1, Math.ceil(hours / 24)) };
    }
  }
  const safeDays = Math.max(1, Number(days) || 1);
  return { hours: safeDays * 24, days: safeDays };
};

const getRole = (req) => (req.header("x-role") || "user").toLowerCase();

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const found = users.find(
    (u) => u.email.toLowerCase() === String(email || "").toLowerCase() && u.password === password
  );
  if (!found) return res.status(401).json({ message: "Invalid email or password" });
  const { password: _, ...safeUser } = found;
  res.json(safeUser);
});

app.post("/api/auth/register", (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email, and password are required" });
  }
  const exists = users.some((u) => u.email.toLowerCase() === email.toLowerCase());
  if (exists) return res.status(409).json({ message: "Email already registered" });
  const newUser = { id: nextUserId++, name, email, password, role: "user" };
  users.push(newUser);
  const { password: _, ...safeUser } = newUser;
  res.status(201).json(safeUser);
});

app.get("/api/locations", (_req, res) => {
  res.json(TN_DISTRICTS);
});

app.get("/api/vehicles", (req, res) => {
  const { type = "All", fuel = "All", location = "All", search = "" } = req.query;
  const q = String(search).trim().toLowerCase();

  const filtered = vehicles.filter((v) => {
    if (type !== "All" && v.type !== type) return false;
    if (fuel !== "All" && v.fuel !== fuel) return false;
    if (location !== "All" && v.location !== location) return false;
    if (q && !`${v.name} ${v.location} ${v.type} ${v.fuel}`.toLowerCase().includes(q)) return false;
    return true;
  });

  res.json(filtered);
});

app.post("/api/vehicles", (req, res) => {
  if (getRole(req) !== "admin") return res.status(403).json({ message: "Admin only" });
  const { name, type, fuel, pricePerDay, location, image } = req.body || {};
  if (!name || !location) return res.status(400).json({ message: "Name and location are required" });

  const vehicle = {
    id: nextVehicleId++,
    name,
    type: type || "Car",
    fuel: fuel || "Petrol",
    pricePerDay: Number(pricePerDay) || 1500,
    location,
    image: image || "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=500",
    available: true,
    maintenance: false
  };
  vehicles.unshift(vehicle);
  res.status(201).json(vehicle);
});

app.patch("/api/vehicles/:id/maintenance", (req, res) => {
  if (getRole(req) !== "admin") return res.status(403).json({ message: "Admin only" });
  const vehicle = vehicles.find((v) => v.id === Number(req.params.id));
  if (!vehicle) return res.status(404).json({ message: "Vehicle not found" });
  vehicle.maintenance = !vehicle.maintenance;
  res.json(vehicle);
});

app.delete("/api/vehicles/:id", (req, res) => {
  if (getRole(req) !== "admin") return res.status(403).json({ message: "Admin only" });
  const idx = vehicles.findIndex((v) => v.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ message: "Vehicle not found" });
  vehicles.splice(idx, 1);
  res.json({ deleted: true });
});

app.get("/api/bookings", (req, res) => {
  const role = getRole(req);
  const email = (req.header("x-user-email") || "").toLowerCase();
  if (role === "admin") return res.json(bookings);
  res.json(bookings.filter((b) => b.userEmail.toLowerCase() === email));
});

app.post("/api/bookings", (req, res) => {
  const {
    vehicleId,
    userEmail,
    customerName,
    dlNumber,
    pickupDate,
    returnDate,
    days,
    promoCode,
    paymentMethod,
    paymentRef
  } = req.body || {};

  const vehicle = vehicles.find((v) => v.id === Number(vehicleId));
  if (!vehicle) return res.status(404).json({ message: "Vehicle not found" });
  if (vehicle.maintenance || !vehicle.available) {
    return res.status(409).json({ message: "Vehicle is not available for booking" });
  }

  const startMs = pickupDate ? new Date(pickupDate).getTime() : Date.now();
  const safePickup = Number.isNaN(startMs) ? new Date().toISOString().slice(0, 16) : pickupDate;
  const { hours, days: billableDays } = computeRentalDuration(safePickup, returnDate, days);
  const computedReturn =
    returnDate && !Number.isNaN(new Date(returnDate).getTime()) && new Date(returnDate).getTime() > new Date(safePickup).getTime()
      ? returnDate
      : new Date(new Date(safePickup).getTime() + hours * 3600 * 1000).toISOString().slice(0, 16);

  const basePrice = vehicle.pricePerDay * billableDays;
  const normalizedPromo = String(promoCode || "").trim().toUpperCase();
  const discount = normalizedPromo === "FIRST10" ? Math.round(basePrice * 0.1) : 0;
  const taxable = Math.max(0, basePrice - discount);
  const gst = Math.round(taxable * 0.18);
  const totalAmount = taxable + gst;

  const booking = {
    id: nextBookingId++,
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    location: vehicle.location,
    userEmail: userEmail || "rider@velan.in",
    customerName: customerName || "Rider",
    dlNumber: dlNumber || "",
    pickupDate: safePickup,
    returnDate: computedReturn,
    hours,
    days: billableDays,
    promoCode: discount > 0 ? normalizedPromo : "",
    basePrice,
    discount,
    gst,
    totalAmount,
    paymentMethod: paymentMethod || "UPI (Demo)",
    paymentRef: paymentRef || `VELAN-DEMO-${Date.now().toString().slice(-6)}`,
    paymentStatus: "Paid (Demo)",
    otp: String(Math.floor(1000 + Math.random() * 9000)),
    status: "Active",
    createdAt: new Date().toISOString()
  };

  vehicle.available = false;
  bookings.unshift(booking);
  res.status(201).json(booking);
});

app.post("/api/bookings/:id/return", (req, res) => {
  const booking = bookings.find((b) => b.id === Number(req.params.id));
  if (!booking) return res.status(404).json({ message: "Booking not found" });
  booking.status = "Returned";
  const vehicle = vehicles.find((v) => v.id === booking.vehicleId);
  if (vehicle) vehicle.available = true;
  res.json(booking);
});

app.post("/api/bookings/:id/cancel", (req, res) => {
  const booking = bookings.find((b) => b.id === Number(req.params.id));
  if (!booking) return res.status(404).json({ message: "Booking not found" });
  booking.status = "Cancelled";
  const vehicle = vehicles.find((v) => v.id === booking.vehicleId);
  if (vehicle) vehicle.available = true;
  res.json(booking);
});

app.get("/api/admin/summary", (req, res) => {
  if (getRole(req) !== "admin") return res.status(403).json({ message: "Admin only" });
  const totalVehicles = vehicles.length;
  const availableCount = vehicles.filter((v) => v.available && !v.maintenance).length;
  const serviceCount = vehicles.filter((v) => v.maintenance).length;
  const revenue = bookings
    .filter((b) => b.status !== "Cancelled")
    .reduce((sum, b) => sum + (Number(b.basePrice) || 0), 0);
  const operatingCost = Math.round(revenue * 0.35);
  const netProfit = revenue - operatingCost;

  res.json({
    totalBookingsCount: bookings.length,
    availableCount,
    totalVehicles,
    serviceCount,
    operatingCost,
    netProfit
  });
});

app.listen(PORT, () => {
  console.log(`VELAN MOBILITY Backend running on http://localhost:${PORT}`);
});