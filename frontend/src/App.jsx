import { useEffect, useMemo, useState } from "react";
import BikeIntro3D from "./BikeIntro3D";
 const API = "https://velan-mobility-1.onrender.com/api";

const toLocalInput = (offsetHours = 0) => {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

const calcDuration = (pickupDate, returnDate) => {
  const start = new Date(pickupDate).getTime();
  const end = new Date(returnDate).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return { hours: 24, days: 1 };
  }
  const hours = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60)));
  const days = Math.max(1, Math.ceil(hours / 24));
  return { hours, days };
};

const buildUpiUri = ({ upiId, name, amount, ref }) => {
  const params = new URLSearchParams({
    pa: upiId || "velan.mobility@okaxis",
    pn: name || "VELAN MOBILITY",
    am: String(amount || 0),
    cu: "INR",
    tn: ref || "VELAN-BOOKING",
  });
  return `upi://pay?${params.toString()}`;
};

// Lightweight deterministic matrix for demo QR rendering
const makeQrMatrix = (text, size = 21) => {
  const matrix = Array.from({ length: size }, () => Array(size).fill(false));
  const addFinder = (r0, c0) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };
  addFinder(0, 0);
  addFinder(0, size - 7);
  addFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      const mix = (hash ^ Math.imul(r + 1, 73856093) ^ Math.imul(c + 1, 19349663)) >>> 0;
      matrix[r][c] = mix % 3 === 0;
    }
  }
  return matrix;
};

function UpiQrBox({ upiId, amount, refCode }) {
  const upiUri = buildUpiUri({ upiId, amount, ref: refCode });
  const size = 21;
  const matrix = useMemo(() => makeQrMatrix(upiUri, size), [upiUri]);

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #d6cdc0",
        borderRadius: "12px",
        padding: "12px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "8px",
      }}
    >
      <svg
        width="156"
        height="156"
        viewBox={`0 0 ${size} ${size}`}
        shapeRendering="crispEdges"
        aria-label="Demo UPI QR Code"
      >
        <rect width={size} height={size} fill="#ffffff" />
        {matrix.map((row, r) =>
          row.map((cell, c) =>
            cell ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#1c1917" /> : null
          )
        )}
      </svg>
      <div style={{ fontSize: "11px", color: "#57534e", textAlign: "center", wordBreak: "break-all" }}>
        Scan in GPay / PhonePe / Paytm (Demo) � <b>?{amount}</b>
        <div>Merchant UPI: <b>{upiId || "velan.mobility@okaxis"}</b></div>
      </div>
    </div>
  );
}

export default function App() {
  const [showIntro, setShowIntro] = useState(false);
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("de_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [authError, setAuthError] = useState("");

  const [vehicles, setVehicles] = useState([]);
  const [locations, setLocations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [summary, setSummary] = useState(null);
  const [tab, setTab] = useState("fleet");
  const [filterType, setFilterType] = useState("All");
  const [filterFuel, setFilterFuel] = useState("All");
  const [filterLocation, setFilterLocation] = useState("All");
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState(null);
  const [payMode, setPayMode] = useState("UPI");
  const [upiId, setUpiId] = useState("velan.mobility@okaxis");
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [walletPin, setWalletPin] = useState("1234");
  const [paying, setPaying] = useState(false);

  const [invoiceBooking, setInvoiceBooking] = useState(null);
  const [dismissedReminders, setDismissedReminders] = useState([]);
  const [notifiedIds, setNotifiedIds] = useState([]);

  const initialPickup = toLocalInput(2);
  const initialReturn = toLocalInput(26);
  const initialDur = calcDuration(initialPickup, initialReturn);

  const [form, setForm] = useState({
    customerName: "",
    dlNumber: "",
    pickupDate: initialPickup,
    returnDate: initialReturn,
    days: initialDur.days,
    hours: initialDur.hours,
    promoCode: "",
  });

  const [newVeh, setNewVeh] = useState({
    name: "",
    type: "Car",
    fuel: "Petrol",
    pricePerDay: 1500,
    location: "Chennai",
    image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=500",
  });

  const isAdmin = user?.role === "admin";
  const authHeaders = user ? { "x-role": user.role, "x-user-email": user.email } : {};

  const loadData = async () => {
    if (!user) return;
    const q = `type=${encodeURIComponent(filterType)}&fuel=${encodeURIComponent(filterFuel)}&location=${encodeURIComponent(filterLocation)}&search=${encodeURIComponent(search)}`;
    const reqs = [
      fetch(`${API}/vehicles?${q}`),
      fetch(`${API}/locations`),
      fetch(`${API}/bookings`, { headers: authHeaders }),
    ];
    if (user.role === "admin") reqs.push(fetch(`${API}/admin/summary`, { headers: authHeaders }));
    const res = await Promise.all(reqs);
    setVehicles(await res[0].json());
    setLocations(await res[1].json());
    setBookings(await res[2].json());
    if (res[3]) setSummary(await res[3].json());
  };

  useEffect(() => {
    loadData();
  }, [user, filterType, filterFuel, filterLocation, search]);

  useEffect(() => {
    if (user?.name) {
      setForm((prev) => ({ ...prev, customerName: prev.customerName || user.name }));
    }
  }, [user]);

  const updateRentalDates = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      const { hours, days } = calcDuration(next.pickupDate, next.returnDate);
      return { ...next, hours, days };
    });
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError("");
    const endpoint = authMode === "login" ? "login" : "register";
    const res = await fetch(`${API}/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(authForm),
    });
    const data = await res.json();
    if (!res.ok) return setAuthError(data.message || "Auth failed");
    localStorage.setItem("de_user", JSON.stringify(data));
    setUser(data);
    setTab("fleet");
    setForm((f) => ({ ...f, customerName: data.name }));
  };

  const logout = () => {
    localStorage.removeItem("de_user");
    setUser(null);
    setSummary(null);
    setBookings([]);
  };

  const liveDur = calcDuration(form.pickupDate, form.returnDate);
  const estBase = selected ? selected.pricePerDay * liveDur.days : 0;
  const estDiscount = form.promoCode.trim().toUpperCase() === "FIRST10" ? Math.round(estBase * 0.1) : 0;
  const estTotal = Math.round((estBase - estDiscount) * 1.18);

  const handleConfirmBookingWithPayment = async (e) => {
    e.preventDefault();
    if (!selected) return;

    if (payMode === "UPI" && !upiId.trim()) {
      alert("Enter a UPI ID to proceed.");
      return;
    }
    if (payMode === "Card" && cardNumber.replace(/\D/g, "").length < 4) {
      alert("Enter valid card digits.");
      return;
    }
    if (payMode === "Wallet" && walletPin.trim().length < 4) {
      alert("Enter 4-digit wallet PIN.");
      return;
    }

    setPaying(true);
    await new Promise((r) => setTimeout(r, 700));

    const last4 = cardNumber.replace(/\D/g, "").slice(-4) || "4242";
    const paymentMethod =
      payMode === "UPI"
        ? `UPI QR (${upiId.trim()})`
        : payMode === "Card"
        ? `Card ���� ${last4}`
        : "V�LAN Wallet";
    const paymentRef = `VELAN-PAY-${Math.floor(100000 + Math.random() * 900000)}`;

    const res = await fetch(`${API}/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId: selected.id,
        userEmail: user.email,
        ...form,
        hours: liveDur.hours,
        days: liveDur.days,
        paymentMethod,
        paymentRef,
      }),
    });

    setPaying(false);

    if (res.ok) {
      const data = await res.json();
      const nextPickup = toLocalInput(2);
      const nextReturn = toLocalInput(26);
      const nextDur = calcDuration(nextPickup, nextReturn);
      setSelected(null);
      setForm({
        customerName: user.name,
        dlNumber: "",
        pickupDate: nextPickup,
        returnDate: nextReturn,
        days: nextDur.days,
        hours: nextDur.hours,
        promoCode: "",
      });
      setInvoiceBooking(data);
      setTab("bookings");
      loadData();
    } else {
      const err = await res.json();
      alert(err.message || "Booking failed");
    }
  };

  const handleReturn = async (id) => {
    await fetch(`${API}/bookings/${id}/return`, { method: "POST" });
    loadData();
  };
  const handleCancel = async (id) => {
    await fetch(`${API}/bookings/${id}/cancel`, { method: "POST" });
    loadData();
  };
  const handleToggleMaintenance = async (id) => {
    await fetch(`${API}/vehicles/${id}/maintenance`, { method: "PATCH", headers: authHeaders });
    loadData();
  };
  const handleDeleteVehicle = async (id) => {
    await fetch(`${API}/vehicles/${id}`, { method: "DELETE", headers: authHeaders });
    loadData();
  };

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    await fetch(`${API}/vehicles`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({ ...newVeh, pricePerDay: Number(newVeh.pricePerDay) }),
    });
    setNewVeh({ ...newVeh, name: "" });
    setTab("fleet");
    loadData();
  };

  const requestBrowserNotify = async () => {
    if ("Notification" in window && Notification.permission === "default") {
      await Notification.requestPermission();
    }
  };

  const { userReminders, adminReminders } = useMemo(() => {
    const now = Date.now();
    const uList = [];
    const aList = [];

    for (const b of bookings) {
      if (b.status !== "Active") continue;
      const pickupMs = new Date(b.pickupDate).getTime();
      const returnMs = b.returnDate
        ? new Date(b.returnDate).getTime()
        : pickupMs + (Number(b.days) || 1) * 24 * 60 * 60 * 1000;

      const hrsToPickup = (pickupMs - now) / (1000 * 60 * 60);
      const hrsToReturn = (returnMs - now) / (1000 * 60 * 60);

      const uId = `u-${b.id}`;
      if (!dismissedReminders.includes(uId)) {
        if (hrsToReturn < 0) {
          uList.push({ id: uId, level: "overdue", text: `Return overdue for ${b.vehicleName} (OTP: ${b.otp}). Return immediately!` });
        } else if (hrsToReturn <= 24) {
          uList.push({ id: uId, level: "warn", text: `Return reminder: ${b.vehicleName} due in ${Math.max(1, Math.ceil(hrsToReturn))} hrs.` });
        } else if (hrsToPickup > 0 && hrsToPickup <= 24) {
          uList.push({ id: uId, level: "info", text: `Pickup reminder: ${b.vehicleName} at ${b.location} in ${Math.ceil(hrsToPickup)} hrs (OTP: ${b.otp}).` });
        }
      }

      if (isAdmin) {
        const aId = `a-${b.id}`;
        if (!dismissedReminders.includes(aId)) {
          if (hrsToReturn < 0) {
            aList.push({ id: aId, level: "overdue", bookingId: b.id, text: `OVERDUE: ${b.customerName} hasn't returned ${b.vehicleName} (${b.location}).` });
          } else if (hrsToReturn <= 12) {
            aList.push({ id: aId, level: "warn", bookingId: b.id, text: `Due soon: ${b.vehicleName} (${b.customerName}) ends in ${Math.max(1, Math.ceil(hrsToReturn))} hrs.` });
          }
        }
      }
    }
    return { userReminders: uList, adminReminders: aList };
  }, [bookings, dismissedReminders, isAdmin]);

  useEffect(() => {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const all = [...adminReminders, ...userReminders];
    for (const r of all) {
      if (!notifiedIds.includes(r.id)) {
        new Notification("V�LAN MOBILITY Reminder", { body: r.text });
        setNotifiedIds((prev) => [...prev, r.id]);
      }
    }
  }, [adminReminders, userReminders, notifiedIds]);

  const fontStyle = (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,700&family=Manrope:wght@400;500;600;700;800&display=swap');
      * { box-sizing: border-box; }
      body { margin: 0; font-family: 'Manrope', system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
      .hero-font { font-family: 'Cormorant Garamond', Georgia, serif; letter-spacing: 0.03em; }
      .velan-card { transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease; }
      .velan-card:hover { transform: translateY(-5px); box-shadow: 0 16px 34px rgba(15, 23, 21, 0.14); border-color: rgba(234, 88, 12, 0.45); }
      .velan-btn { transition: transform 0.15s ease, filter 0.15s ease; }
      .velan-btn:hover { filter: brightness(1.08); transform: translateY(-1px); }
    `}</style>
  );

  if (showIntro) {
    return (
      <>
        {fontStyle}
        <BikeIntro3D onFinish={() => setShowIntro(false)} />
      </>
    );
  }

  if (!user) {
    return (
      <div style={styles.authWrap}>
        {fontStyle}
        <div style={styles.authGrid}>
          <div style={styles.heroSide}>
            <div style={styles.tag}>TAMIL NADU � 38 DISTRICTS</div>
            <h1 className="hero-font" style={styles.heroTitle}>
              V�LAN <span style={{ color: "#fb923c", fontStyle: "italic" }}>MOBILITY</span>
            </h1>
            <p style={styles.heroDesc}>
              Tamil Nadu vehicle rental & fleet operations with auto hours/days billing, UPI QR checkout, and smart reminders.
            </p>
          </div>

          <div style={styles.authCard}>
            <h2 className="hero-font" style={{ margin: "0 0 4px 0", fontSize: "30px", color: "#1c1917" }}>
              {authMode === "login" ? "Member Sign In" : "Rider Registration"}
            </h2>
            {authError && <div style={styles.errorBox}>{authError}</div>}
            <form onSubmit={handleAuth} style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "12px" }}>
              {authMode === "register" && (
                <input required placeholder="Full Name" style={styles.input} value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} />
              )}
              <input required type="email" placeholder="Email ID" style={styles.input} value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
              <input required type="password" placeholder="Password" style={styles.input} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
              <button type="submit" className="velan-btn" style={{ ...styles.primaryBtn, padding: "11px" }}>
                {authMode === "login" ? "Login" : "Sign Up"}
              </button>
            </form>
            <button
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setAuthError("");
              }}
              style={{ ...styles.cancelBtn, width: "100%", marginTop: "12px" }}
            >
              {authMode === "login" ? "Need an account? Sign Up" : "Already Registered? Login"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalReminders = userReminders.length + adminReminders.length;

  return (
    <div style={styles.page}>
      {fontStyle}
      <nav style={styles.nav}>
        <h1 className="hero-font" style={styles.brand}>
          V�LAN <span style={{ color: "#fb923c", fontStyle: "italic" }}>MOBILITY</span>
        </h1>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={() => setShowIntro(true)} style={{ ...styles.navBtn, border: "1px solid rgba(251,146,60,0.4)", fontSize: "12px" }}>
            Replay 3D Intro
          </button>
          <button onClick={() => setTab("fleet")} style={{ ...styles.navBtn, ...(tab === "fleet" ? styles.navBtnActive : {}) }}>
            Vehicles ({vehicles.length})
          </button>
          <button onClick={() => setTab("bookings")} style={{ ...styles.navBtn, ...(tab === "bookings" ? styles.navBtnActive : {}) }}>
            {isAdmin ? "User Bookings" : "My Bookings"} ({bookings.length})
            {totalReminders > 0 ? ` � ${totalReminders}!` : ""}
          </button>
          {isAdmin && (
            <button onClick={() => setTab("admin")} style={{ ...styles.navBtn, ...(tab === "admin" ? styles.navBtnActive : {}) }}>
              Admin Console
            </button>
          )}
          <span style={{ fontSize: "12px", color: "#e7e5e4" }}>{user.name}</span>
          <button onClick={logout} style={{ ...styles.cancelBtn, padding: "6px 10px", fontSize: "12px" }}>
            Logout
          </button>
        </div>
      </nav>

      <main style={styles.container}>
        {totalReminders > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "0.08em", color: "#9a3412" }}>
                SMART REMINDERS ({totalReminders})
              </span>
              <button onClick={requestBrowserNotify} style={{ ...styles.cancelBtn, padding: "4px 10px", fontSize: "11px" }}>
                Enable Browser Alerts
              </button>
            </div>
            {[...adminReminders, ...userReminders].map((r) => (
              <div
                key={r.id}
                style={{
                  background: r.level === "overdue" ? "#fee2e2" : r.level === "warn" ? "#ffedd5" : "#fef3c7",
                  color: r.level === "overdue" ? "#991b1b" : "#7c2d12",
                  border: "1px solid rgba(234,88,12,0.25)",
                  padding: "10px 14px",
                  borderRadius: "12px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                <span>{r.text}</span>
                <div style={{ display: "flex", gap: "6px" }}>
                  {isAdmin && r.bookingId && (
                    <button onClick={() => handleReturn(r.bookingId)} style={{ ...styles.darkBtn, padding: "5px 10px", fontSize: "11px" }}>
                      Mark Returned
                    </button>
                  )}
                  <button onClick={() => setDismissedReminders((d) => [...d, r.id])} style={{ ...styles.cancelBtn, padding: "5px 9px", fontSize: "11px" }}>
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {isAdmin && summary && (
          <div style={styles.statsGrid}>
            <div style={styles.statCard}><div style={styles.statLabel}>User Bookings</div><div style={styles.statValue}>{summary.totalBookingsCount}</div></div>
            <div style={styles.statCard}><div style={styles.statLabel}>Availability</div><div style={styles.statValue}>{summary.availableCount}/{summary.totalVehicles}</div></div>
            <div style={styles.statCard}><div style={styles.statLabel}>Est. Cost</div><div style={styles.statValue}>?{summary.operatingCost.toLocaleString("en-IN")}</div></div>
            <div style={styles.statCard}><div style={styles.statLabel}>Est. Profit</div><div style={{ ...styles.statValue, color: "#15803d" }}>?{summary.netProfit.toLocaleString("en-IN")}</div></div>
            <div style={styles.statCard}><div style={styles.statLabel}>In Service</div><div style={{ ...styles.statValue, color: "#c2410c" }}>{summary.serviceCount}</div></div>
          </div>
        )}

        {tab === "fleet" && (
          <>
            <div style={styles.headerRow}>
              <div>
                <h2 className="hero-font" style={styles.heading}>V�LAN MOBILITY Fleet</h2>
                <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#57534e" }}>
                  Tamil Nadu rental network � 38 districts selectable � Auto hours/days & live reminders
                </p>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <input placeholder="Search vehicle or district..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...styles.input, width: "185px", padding: "6px 12px" }} />
                <select value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)} style={styles.selectSmall}>
                  <option value="All">All 38 TN Districts</option>
                  {locations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                </select>
                {["All", "Bike", "Scooter", "Car"].map((type) => (
                  <button key={type} onClick={() => setFilterType(type)} style={{ ...styles.filterBtn, ...(filterType === type ? styles.filterBtnActive : {}) }}>{type}</button>
                ))}
                <select value={filterFuel} onChange={(e) => setFilterFuel(e.target.value)} style={styles.selectSmall}>
                  <option value="All">All Fuel</option><option value="Petrol">Petrol</option><option value="Diesel">Diesel</option><option value="EV">EV</option>
                </select>
              </div>
            </div>

            <div style={styles.grid}>
              {vehicles.map((v) => {
                const statusLabel = v.maintenance ? "Service" : v.available ? "Available" : "Booked";
                const statusBg = v.maintenance ? "#ffedd5" : v.available ? "#dcfce7" : "#fee2e2";
                const statusColor = v.maintenance ? "#9a3412" : v.available ? "#166534" : "#991b1b";
                return (
                  <div key={v.id} className="velan-card" style={styles.card}>
                    <img src={v.image} alt={v.name} style={styles.cardImg} />
                    <div style={styles.cardBody}>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                          <h3 style={styles.cardTitle}>{v.name}</h3>
                          <span style={{ ...styles.badge, background: statusBg, color: statusColor }}>{statusLabel}</span>
                        </div>
                        <p style={styles.meta}>{v.type} � {v.fuel} � <b>{v.location}</b></p>
                      </div>
                      <div style={styles.cardFooter}>
                        <span style={styles.price}>?{v.pricePerDay}<span style={{ fontSize: "12px", fontWeight: "normal", color: "#78716c" }}>/day</span></span>
                        <button
                          disabled={!v.available || v.maintenance}
                          onClick={() => setSelected(v)}
                          className="velan-btn"
                          style={{ ...styles.primaryBtn, opacity: v.available && !v.maintenance ? 1 : 0.45, cursor: v.available && !v.maintenance ? "pointer" : "not-allowed" }}
                        >
                          {v.maintenance ? "In Service" : v.available ? "Book Now" : "Booked"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === "bookings" && (
          <div>
            <h2 className="hero-font" style={{ ...styles.heading, marginBottom: "16px" }}>{isAdmin ? "User Bookings" : "My Bookings"}</h2>
            {bookings.length === 0 ? (
              <div style={styles.emptyBox}>No bookings found yet.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {bookings.map((b) => (
                  <div key={b.id} style={styles.bookingCard}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: "17px" }}>
                        {b.vehicleName} <span style={{ fontWeight: "normal", fontSize: "13px", color: "#78716c" }}>({b.days} day/s{b.hours ? ` � ${b.hours} hrs` : ""})</span>
                      </h3>
                      <p style={{ margin: "6px 0", fontSize: "14px", color: "#57534e" }}>
                        {isAdmin ? `Customer: ${b.customerName} (${b.userEmail}) � ` : ""}
                        {b.location} � Pickup: {b.pickupDate} � OTP: <b>{b.otp}</b>
                      </p>
                      <p style={{ margin: 0, fontSize: "14px", fontWeight: "700", color: "#c2410c" }}>
                        Cost: ?{b.totalAmount} � {b.paymentStatus || "Paid (Demo)"} ({b.paymentMethod || "UPI"})
                      </p>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span style={{ ...styles.badge, background: b.status === "Active" ? "#ffedd5" : "#dcfce7", color: b.status === "Active" ? "#9a3412" : "#166534" }}>{b.status}</span>
                      <button onClick={() => setInvoiceBooking(b)} style={styles.cancelBtn}>Invoice</button>
                      {b.status === "Active" && (
                        <>
                          <button onClick={() => handleCancel(b.id)} style={styles.dangerBtn}>Cancel</button>
                          {isAdmin && <button onClick={() => handleReturn(b.id)} style={styles.darkBtn}>Return</button>}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "admin" && isAdmin && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
            <div style={styles.adminBox}>
              <h2 className="hero-font" style={{ ...styles.heading, fontSize: "24px", marginBottom: "14px" }}>Add Vehicle to District</h2>
              <form onSubmit={handleAddVehicle} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <input required placeholder="Vehicle Name" style={styles.input} value={newVeh.name} onChange={(e) => setNewVeh({ ...newVeh, name: e.target.value })} />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <select style={styles.input} value={newVeh.type} onChange={(e) => setNewVeh({ ...newVeh, type: e.target.value })}><option>Car</option><option>Bike</option><option>Scooter</option></select>
                  <select style={styles.input} value={newVeh.fuel} onChange={(e) => setNewVeh({ ...newVeh, fuel: e.target.value })}><option>Petrol</option><option>Diesel</option><option>EV</option></select>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <input required type="number" placeholder="Price / Day" style={styles.input} value={newVeh.pricePerDay} onChange={(e) => setNewVeh({ ...newVeh, pricePerDay: e.target.value })} />
                  <select style={styles.input} value={newVeh.location} onChange={(e) => setNewVeh({ ...newVeh, location: e.target.value })}>
                    {locations.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                  </select>
                </div>
                <input placeholder="Image URL (optional)" style={styles.input} value={newVeh.image} onChange={(e) => setNewVeh({ ...newVeh, image: e.target.value })} />
                <button type="submit" style={{ ...styles.primaryBtn, padding: "10px" }}>Add Vehicle</button>
              </form>
            </div>

            <div style={styles.adminBox}>
              <h2 className="hero-font" style={{ ...styles.heading, fontSize: "24px", marginBottom: "14px" }}>Service & Fleet Control ({vehicles.length})</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "520px", overflowY: "auto" }}>
                {vehicles.map((v) => (
                  <div key={v.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", paddingBottom: "8px", borderBottom: "1px solid #ede6da" }}>
                    <div>
                      <div style={{ fontWeight: "700", fontSize: "14px" }}>{v.name}</div>
                      <div style={{ fontSize: "12px", color: "#78716c" }}>{v.location} � {v.type} � ?{v.pricePerDay}/day</div>
                    </div>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button onClick={() => handleToggleMaintenance(v.id)} style={styles.cancelBtn}>{v.maintenance ? "Activate" : "Service"}</button>
                      <button onClick={() => handleDeleteVehicle(v.id)} style={styles.dangerBtn}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {selected && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3 className="hero-font" style={{ margin: "0 0 4px 0", fontSize: "26px" }}>Book {selected.name}</h3>
            <p style={{ margin: "0 0 12px 0", fontSize: "13px", color: "#78716c" }}>
              {selected.location} � ?{selected.pricePerDay}/day + 18% GST � Code: <b>FIRST10</b>
            </p>
            <form onSubmit={handleConfirmBookingWithPayment} style={{ display: "flex", flexDirection: "column", gap: "9px" }}>
              <input required placeholder="Your Name" style={styles.input} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
              <input required placeholder="Driving License No." style={styles.input} value={form.dlNumber} onChange={(e) => setForm({ ...form, dlNumber: e.target.value })} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "#57534e" }}>Pickup</label>
                  <input required type="datetime-local" style={styles.input} value={form.pickupDate} onChange={(e) => updateRentalDates("pickupDate", e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "#57534e" }}>Return</label>
                  <input required type="datetime-local" style={styles.input} value={form.returnDate} onChange={(e) => updateRentalDates("returnDate", e.target.value)} />
                </div>
              </div>
              <input placeholder="Promo (FIRST10)" style={styles.input} value={form.promoCode} onChange={(e) => setForm({ ...form, promoCode: e.target.value })} />

              <div style={{ marginTop: "2px" }}>
                <div style={{ fontSize: "11px", fontWeight: 800, color: "#57534e", marginBottom: "6px" }}>
                  PAYMENT MODE (DEMO)
                </div>
                <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
                  {["UPI", "Card", "Wallet"].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPayMode(mode)}
                      style={{
                        ...(payMode === mode ? styles.filterBtnActive : styles.filterBtn),
                        borderRadius: "8px",
                        flex: 1,
                        padding: "6px 8px",
                      }}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                {payMode === "UPI" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <UpiQrBox upiId={upiId} amount={estTotal} refCode={`VELAN-${selected.id}`} />
                    <input
                      required
                      placeholder="Merchant / Payer UPI ID (e.g. velan.mobility@okaxis)"
                      style={styles.input}
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                    />
                  </div>
                )}

                {payMode === "Card" && (
                  <input
                    required
                    placeholder="Card Number (e.g. 4242 4242 4242 4242)"
                    style={styles.input}
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                  />
                )}

                {payMode === "Wallet" && (
                  <input
                    required
                    type="password"
                    maxLength={4}
                    placeholder="4-digit Wallet PIN"
                    style={styles.input}
                    value={walletPin}
                    onChange={(e) => setWalletPin(e.target.value.replace(/\D/g, ""))}
                  />
                )}
              </div>

              <div style={styles.estimateBox}>
                Auto: <b>{liveDur.days} day(s)</b> ({liveDur.hours} hrs) � Base: ?{estBase}
                {estDiscount > 0 ? ` � Discount: -?${estDiscount}` : ""} � Total: <b>?{estTotal}</b>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" }}>
                <button type="button" disabled={paying} onClick={() => setSelected(null)} style={styles.cancelBtn}>
                  Cancel
                </button>
                <button type="submit" disabled={paying} style={styles.primaryBtn}>
                  {paying ? "Verifying QR..." : payMode === "UPI" ? `I Have Paid ?${estTotal} & Confirm Booking` : `Pay ?${estTotal} & Confirm Booking`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {invoiceBooking && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3 className="hero-font" style={{ margin: "0 0 4px 0", fontSize: "26px" }}>V�LAN MOBILITY Invoice</h3>
            <p style={{ margin: "0 0 12px 0", fontSize: "12px", color: "#78716c" }}>Booking #{invoiceBooking.id} � {invoiceBooking.status}</p>
            <div style={{ fontSize: "14px", lineHeight: 1.8 }}>
              <div><b>Customer:</b> {invoiceBooking.customerName}</div>
              <div><b>Vehicle:</b> {invoiceBooking.vehicleName} ({invoiceBooking.location})</div>
              <div><b>Pickup:</b> {invoiceBooking.pickupDate} ({invoiceBooking.days} day/s, {invoiceBooking.hours} hrs)</div>
              <div><b>OTP:</b> {invoiceBooking.otp}</div>
              <div><b>Payment:</b> {invoiceBooking.paymentStatus || "Paid (Demo)"} � {invoiceBooking.paymentMethod || "UPI"}</div>
              <div><b>Txn Ref:</b> {invoiceBooking.paymentRef || "DEMO-TXN"}</div>
              <hr style={{ border: "none", borderTop: "1px solid #e7e5e4", margin: "8px 0" }} />
              <div>Base Rent: ?{invoiceBooking.basePrice}</div>
              {invoiceBooking.discount > 0 && <div>Promo ({invoiceBooking.promoCode}): -?{invoiceBooking.discount}</div>}
              <div>GST (18%): ?{invoiceBooking.gst}</div>
              <div style={{ fontSize: "16px", fontWeight: "800" }}>Grand Total: ?{invoiceBooking.totalAmount}</div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "14px" }}>
              <button onClick={() => setInvoiceBooking(null)} style={styles.cancelBtn}>Close</button>
              <button onClick={() => window.print()} style={styles.primaryBtn}>Print / Save PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  authWrap: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #0b1413 0%, #162422 52%, #1c1917 100%)", padding: "24px" },
  authGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", maxWidth: "900px", width: "100%", borderRadius: "22px", overflow: "hidden", boxShadow: "0 25px 60px rgba(0,0,0,0.45)" },
  heroSide: { background: "linear-gradient(160deg, #292524 0%, #141210 100%)", color: "#fafaf9", padding: "36px", display: "flex", flexDirection: "column", justifyContent: "center" },
  tag: { fontSize: "11px", fontWeight: "700", letterSpacing: "0.18em", color: "#fb923c" },
  heroTitle: { fontSize: "54px", lineHeight: 0.98, margin: "10px 0 14px 0", fontWeight: "700" },
  heroDesc: { margin: 0, fontSize: "14px", lineHeight: 1.65, color: "#d6d3d1" },
  authCard: { background: "#faf7f2", padding: "36px", display: "flex", flexDirection: "column", justifyContent: "center" },
  page: { minHeight: "100vh", background: "linear-gradient(160deg, #f8f4ec 0%, #ede5d8 56%, #e1ebe7 100%)", color: "#1c1917" },
  nav: { background: "rgba(18, 22, 21, 0.92)", color: "#fafaf9", padding: "14px 28px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", position: "sticky", top: 0, zIndex: 40 },
  brand: { margin: 0, fontSize: "30px", fontWeight: "700" },
  navBtn: { background: "transparent", color: "#e7e5e4", border: "none", padding: "8px 14px", borderRadius: "8px", cursor: "pointer", fontWeight: "600" },
  navBtnActive: { background: "#ea580c", color: "#fff" },
  container: { maxWidth: "1180px", margin: "0 auto", padding: "24px" },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px", marginBottom: "24px" },
  statCard: { background: "#fffdf9", padding: "16px", borderRadius: "14px", border: "1px solid #dfd6c7" },
  statLabel: { fontSize: "11px", color: "#78716c", fontWeight: "700", textTransform: "uppercase" },
  statValue: { fontSize: "24px", fontWeight: "800", marginTop: "4px" },
  headerRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", flexWrap: "wrap", gap: "10px" },
  heading: { margin: 0, fontSize: "34px", fontWeight: "700" },
  filterBtn: { background: "#fffdf9", color: "#1c1917", border: "1px solid #d6cdc0", padding: "6px 14px", borderRadius: "999px", cursor: "pointer", fontSize: "13px", fontWeight: "700" },
  filterBtnActive: { background: "#1c1917", color: "#fff", borderColor: "#1c1917" },
  selectSmall: { padding: "6px 12px", borderRadius: "999px", border: "1px solid #d6cdc0", background: "#fffdf9", fontSize: "13px", fontWeight: "600" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(275px, 1fr))", gap: "20px" },
  card: { background: "#fffdf9", borderRadius: "16px", border: "1px solid #dfd6c7", overflow: "hidden", display: "flex", flexDirection: "column" },
  cardImg: { width: "100%", height: "172px", objectFit: "cover" },
  cardBody: { padding: "16px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" },
  cardTitle: { margin: 0, fontSize: "17px", fontWeight: "800" },
  meta: { margin: "6px 0 0 0", fontSize: "13px", color: "#57534e" },
  badge: { padding: "4px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: "800" },
  cardFooter: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px", paddingTop: "12px", borderTop: "1px solid #f0eae0" },
  price: { fontSize: "18px", fontWeight: "800", color: "#c2410c" },
  primaryBtn: { background: "#ea580c", color: "#fff", border: "none", padding: "8px 14px", borderRadius: "9px", fontWeight: "700", cursor: "pointer" },
  darkBtn: { background: "#1c1917", color: "#fff", border: "none", padding: "7px 14px", borderRadius: "9px", fontSize: "13px", fontWeight: "700", cursor: "pointer" },
  dangerBtn: { background: "#fee2e2", color: "#991b1b", border: "none", padding: "7px 12px", borderRadius: "9px", fontSize: "13px", fontWeight: "700", cursor: "pointer" },
  cancelBtn: { background: "#fffdf9", color: "#1c1917", border: "1px solid #d6cdc0", padding: "7px 12px", borderRadius: "9px", fontSize: "13px", fontWeight: "600", cursor: "pointer" },
  bookingCard: { background: "#fffdf9", padding: "16px", borderRadius: "14px", border: "1px solid #e4dcd0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" },
  emptyBox: { background: "#fffdf9", padding: "24px", borderRadius: "14px", border: "1px solid #e4dcd0", color: "#57534e" },
  adminBox: { background: "#fffdf9", padding: "20px", borderRadius: "14px", border: "1px solid #e4dcd0" },
  input: { width: "100%", padding: "9px 10px", borderRadius: "9px", border: "1px solid #d6cdc0", fontSize: "14px", background: "#fff" },
  modalOverlay: { position: "fixed", inset: 0, background: "rgba(20, 18, 16, 0.65)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px", zIndex: 99 },
  modal: { background: "#fffdf9", borderRadius: "16px", maxWidth: "450px", width: "100%", padding: "22px", border: "1px solid #e4dcd0", maxHeight: "92vh", overflowY: "auto" },
  estimateBox: { background: "#f2ece2", padding: "10px 12px", borderRadius: "9px", fontSize: "13px" },
  errorBox: { background: "#fee2e2", color: "#991b1b", padding: "10px 12px", borderRadius: "9px", marginTop: "8px", fontWeight: "700", fontSize: "13px" },
};
