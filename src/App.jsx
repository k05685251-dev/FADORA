
import React, { useCallback, useEffect, useState } from "react";
import "./App.css";
import Admin from "./Admin";

const API = "http://localhost:5000";
const TELEGRAM = "https://t.me/xusanbarber7";

const money = (value) =>
  new Intl.NumberFormat("uz-UZ").format(Number(value) || 0) + " so'm";

const services = [
  {
    name: "Classic haircut",
    description: "Klassik va zamonaviy soch turmagi",
    oldPrice: "60 000",
    price: "40 000",
    number: "01",
  },
  {
    name: "Fade haircut",
    description: "Professional fade va skin fade",
    oldPrice: "60 000",
    price: "30 000",
    number: "02",
  },
  {
    name: "Beard styling",
    description: "Soqolni shakllantirish va parvarish",
    oldPrice: "50 000",
    price: "20 000",
    number: "03",
  },
  {
    name: "Haircut + Beard",
    description: "Soch va soqol uchun to'liq xizmat",
    oldPrice: "70 000",
    price: "50 000",
    number: "04",
  },
];

// ======================================
// MAIN APP
// ======================================
function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("fadeonUser")) || null;
    } catch {
      return null;
    }
  });

  const [adminToken, setAdminToken] = useState(
    () => sessionStorage.getItem("fadeonAdminToken") || ""
  );

  const [visits, setVisits] = useState(0);
  const [promo, setPromo] = useState("");
  const [firstVisitUsed, setFirstVisitUsed] = useState(false);
  const [seventhPromoUsed, setSeventhPromoUsed] = useState(false);

  const [showRegister, setShowRegister] = useState(false);
  const [showBooking, setShowBooking] = useState(false);
  const [showLogout, setShowLogout] = useState(false);

  const [message, setMessage] = useState("");
  const [pendingBooking, setPendingBooking] = useState(null);
  const [showCancelBooking, setShowCancelBooking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [bonusLoading, setBonusLoading] = useState(false);
  const [authMode, setAuthMode] = useState("register");

  const [register, setRegister] = useState({
    name: "",
    phone: "",
    age: "",
    login: "",
    password: "",
  });

  const [loginData, setLoginData] = useState({
    login: "",
    password: "",
  });

  const [booking, setBooking] = useState({
    name: "",
    phone: "",
    service: "Classic haircut",
    date: "",
    time: "",
  });

  // USER LOCALSTORAGE
  useEffect(() => {
    if (user) {
      localStorage.setItem("fadeonUser", JSON.stringify(user));
    } else {
      localStorage.removeItem("fadeonUser");
    }
  }, [user]);

  // BONUSNI MONGODB'DAN OLISH
  const loadUserBonus = useCallback(async (userId) => {
    if (!userId) {
      setVisits(0);
      setPromo("");
      setFirstVisitUsed(false);
      setSeventhPromoUsed(false);
      return false;
    }

    setBonusLoading(true);

    try {
      const response = await fetch(`${API}/api/bonus/${userId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Bonusni yuklashda xatolik!");
      }

      setVisits(Number(data.visits) || 0);
      setPromo(data.promo || "");
      setFirstVisitUsed(Boolean(data.firstVisitUsed));
      setSeventhPromoUsed(Boolean(data.seventhPromoUsed));
      return true;
    } catch (error) {
      console.error("BONUS LOAD ERROR:", error);
      setMessage(error.message || "Bonus yuklanmadi!");
      return false;
    } finally {
      setBonusLoading(false);
    }
  }, []);

  // USER O'ZGARGANDA BONUSNI YUKLASH
  useEffect(() => {
    if (user?._id) {
      loadUserBonus(user._id);

      setBooking((prev) => ({
        ...prev,
        name: user.name || "",
        phone: user.phone || "",
      }));
    } else {
      setVisits(0);
      setPromo("");
      setFirstVisitUsed(false);
      setSeventhPromoUsed(false);
    }
  }, [user, loadUserBonus]);

  // XABAR
  useEffect(() => {
    if (!message) return;

    const timer = setTimeout(() => {
      setMessage("");
      setShowCancelBooking(false);
    }, 7000);

    return () => clearTimeout(timer);
  }, [message]);

  // TELEGRAM
  const openTelegram = (text) => {
    const telegramUrl =
      `${TELEGRAM}?text=${encodeURIComponent(text)}`;

    window.open(telegramUrl, "_blank", "noopener,noreferrer");
  };

  // REGISTER
  const registerUser = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (!register.name.trim() || !register.phone.trim()) {
      setMessage("Ism va telefon raqamingizni kiriting!");
      return;
    }

    if (Number(register.age) < 1 || Number(register.age) > 120) {
      setMessage("Yoshingizni to'g'ri kiriting!");
      return;
    }

    if (!/^[A-Za-z0-9_]{8,20}$/.test(register.login)) {
      setMessage("Login 8–20 ta belgi bo'lishi kerak!");
      return;
    }

    if (register.password.length < 8) {
      setMessage("Parol kamida 8 ta belgidan iborat bo'lishi kerak!");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/api/users/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...register,
          name: register.name.trim(),
          phone: register.phone.trim(),
          age: Number(register.age),
          login: register.login.trim().toLowerCase(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Ro'yxatdan o'tishda xatolik!");
      }

      const newUser = data.user || data;

      setUser(newUser);
      setVisits(0);
      setPromo("");

      setBooking((prev) => ({
        ...prev,
        name: newUser.name || "",
        phone: newUser.phone || "",
      }));

      setShowRegister(false);
      setRegister({
        name: "",
        phone: "",
        age: "",
        login: "",
        password: "",
      });

      setMessage(
        `FADEON oilasiga xush kelibsiz! Mijoz ID: ${
          newUser.customerNumber || "----"
        }`
      );
    } catch (error) {
      setMessage(error.message || "Server bilan bog'lanib bo'lmadi!");
    } finally {
      setLoading(false);
    }
  };

  // LOGIN
  const loginUser = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (!loginData.login.trim() || !loginData.password) {
      setMessage("Login va parolni kiriting!");
      return;
    }

    setLoading(true);

    try {
      // ADMIN LOGIN
      if (loginData.login.trim().toLowerCase() === "admin123") {
        const adminResponse = await fetch(`${API}/api/admin/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(loginData),
        });

        const adminData = await adminResponse.json();

        if (!adminResponse.ok || !adminData.token) {
          throw new Error(
            adminData.message || "Admin login yoki paroli noto'g'ri!"
          );
        }

        sessionStorage.setItem("fadeonAdminToken", adminData.token);
        setAdminToken(adminData.token);
        setShowRegister(false);
        setLoginData({ login: "", password: "" });
        setMessage("");
        return;
      }

      // ODDIY USER LOGIN
      const response = await fetch(`${API}/api/users/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(loginData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login yoki parol noto'g'ri!");
      }

      const loggedUser = data.user || data;

      setUser(loggedUser);
      setBooking((prev) => ({
        ...prev,
        name: loggedUser.name || "",
        phone: loggedUser.phone || "",
      }));

      await loadUserBonus(loggedUser._id);

      setShowRegister(false);
      setLoginData({ login: "", password: "" });
      setMessage(`Xush kelibsiz, ${loggedUser.name}!`);
    } catch (error) {
      setMessage(error.message || "Server bilan bog'lanib bo'lmadi!");
    } finally {
      setLoading(false);
    }
  };

  // BOOKING
  const makeBooking = async (e) => {
    e.preventDefault();
    if (loading) return;

    const newBooking = {
      name: user?.name || booking.name.trim(),
      phone: user?.phone || booking.phone.trim(),
      service: booking.service,
      date: booking.date,
      time: booking.time,
      userId: user?._id || null,
    };

    if (!newBooking.name || !newBooking.phone) {
      setMessage("Ism va telefon raqamingizni kiriting!");
      return;
    }

    if (!booking.date || !booking.time) {
      setMessage("Sana va vaqtni tanlang!");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/api/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newBooking),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Bronni saqlashda xatolik!");
      }

      const savedBooking = data.booking || data;

      const oldBookings = JSON.parse(
        localStorage.getItem("fadeonBookings") || "[]"
      );

      oldBookings.push(savedBooking);
      localStorage.setItem("fadeonBookings", JSON.stringify(oldBookings));

      const telegramMessage = [
        "FADEON — YANGI BRON",
        `Mijoz ID: ${user?.customerNumber || "Ro'yxatdan o'tmagan"}`,
        `Ism: ${savedBooking.name}`,
        `Telefon: ${savedBooking.phone}`,
        `Xizmat: ${savedBooking.service}`,
        `Sana: ${savedBooking.date}`,
        `Soat: ${savedBooking.time}`,
      ].join("\n");

      openTelegram(telegramMessage);

      setPendingBooking(savedBooking);
      setShowCancelBooking(false);
      setShowBooking(false);

      setMessage(
        "Bron ma'lumotlari Telegramda tayyorlandi. Yuborish uchun Telegramda Send tugmasini bosing."
      );

      setBooking({
        name: user?.name || "",
        phone: user?.phone || "",
        service: "Classic haircut",
        date: "",
        time: "",
      });
    } catch (error) {
      setMessage(error.message || "Bronni saqlashda xatolik!");
    } finally {
      setLoading(false);
    }
  };

  // CANCEL BOOKING
  const cancelBooking = async () => {
    if (!pendingBooking?._id || loading) return;

    setLoading(true);

    try {
      const response = await fetch(
        `${API}/api/bookings/${pendingBooking._id}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Bronni bekor qilib bo'lmadi!");
      }

      const oldBookings = JSON.parse(
        localStorage.getItem("fadeonBookings") || "[]"
      );

      const updatedBookings = oldBookings.filter(
        (item) => item._id !== pendingBooking._id
      );

      localStorage.setItem(
        "fadeonBookings",
        JSON.stringify(updatedBookings)
      );

      openTelegram(
        [
          "FADEON — BRON BEKOR QILINDI",
          `Ism: ${pendingBooking.name}`,
          `Telefon: ${pendingBooking.phone}`,
          `Xizmat: ${pendingBooking.service}`,
          `Sana: ${pendingBooking.date}`,
          `Soat: ${pendingBooking.time}`,
        ].join("\n")
      );

      setPendingBooking(null);
      setShowCancelBooking(false);
      setMessage("Bron bekor qilindi. Telegramda Send tugmasini bosing.");
    } catch (error) {
      setMessage(error.message || "Bronni bekor qilishda xatolik!");
    } finally {
      setLoading(false);
    }
  };

  // LOGOUT
  const logout = () => {
    setUser(null);
    setVisits(0);
    setPromo("");
    setPendingBooking(null);
    setShowLogout(false);
    setMessage("Hisobdan chiqdingiz!");

    setBooking({
      name: "",
      phone: "",
      service: "Classic haircut",
      date: "",
      time: "",
    });
  };

  // ADMIN PANEL
  const token = adminToken;

  const onLogout = () => {
    sessionStorage.removeItem("fadeonAdminToken");
    setAdminToken("");
    setMessage("Admin paneldan chiqdingiz!");
  };

  if (token) {
    return <Admin token={token} onLogout={onLogout} />;
  }

  return (
    <div className="fadeon">
      {/* NAVBAR */}
      <header className="navbar">
        <a href="#home" className="logo">
          FADE<span>ON</span>
        </a>

        <nav>
          <a href="#home">Bosh sahifa</a>
          <a href="#services">Xizmatlar</a>
          <a href="#bonus">Bonus karta</a>
          <a href="#about">Biz haqimizda</a>
        </nav>

        <div className="nav-right">
          {user ? (
            <button
              className="account-btn"
              onClick={() => setShowLogout(true)}
            >
              {user.name} · #{user.customerNumber || "----"} · Chiqish
            </button>
          ) : (
            <button
              className="login-btn"
              onClick={() => {
                setAuthMode("login");
                setShowRegister(true);
              }}
            >
              Kirish
            </button>
          )}

          <button
            className="nav-book"
            onClick={() => setShowBooking(true)}
          >
            Bron qilish ↗
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="hero" id="home">
        <div className="hero-content">
          <div className="hero-label">
            <span /> PREMIUM BARBERSHOP
          </div>

          <h1>
            YOUR STYLE
            <br />
            YOUR <span>FADE</span>
          </h1>

          <p>
            Uslubingizni bizga ishoning. Professional barberlar,
            mukammal xizmat va o'zgacha atmosfera.
          </p>

          <div className="hero-buttons">
            <button
              className="primary-btn"
              onClick={() => setShowBooking(true)}
            >
              Hozir bron qilish <span>↗</span>
            </button>

            <a href="#services" className="outline-btn">
              Xizmatlarni ko'rish
            </a>
          </div>

          <div className="hero-stats">
            <div>
              <strong>2+</strong>
              <span>Yillik tajriba</span>
            </div>
            <div>
              <strong>1K+</strong>
              <span>Mamnun mijozlar</span>
            </div>
            <div>
              <strong>100%</strong>
              <span>Professional xizmat</span>
            </div>
          </div>
        </div>

        <div className="hero-image">
          <div className="hero-image-overlay">
            <span>FADEON BARBERSHOP</span>
            <strong>EST. 2026</strong>
          </div>
        </div>

        <div className="hero-bottom">
          <span>SCROLL TO EXPLORE</span>
          <span>↓</span>
        </div>
      </section>

      {/* MARQUEE */}
      <div className="marquee">
        <div>
          FADEON ✦ PREMIUM HAIRCUT ✦ YOUR STYLE ✦ FADEON ✦
          PREMIUM HAIRCUT ✦ YOUR STYLE ✦
        </div>
      </div>

      {/* SERVICES */}
      <section className="services section" id="services">
        <div className="section-top">
          <div>
            <span className="section-label">01 / OUR SERVICES</span>
            <h2>
              Bizning <span>xizmatlar</span>
            </h2>
          </div>

          <p>
            Har bir detal muhim. Siz uchun eng yaxshi xizmatlarni taklif qilamiz.
          </p>
        </div>

        <div className="service-grid">
          {services.map((service) => (
            <div className="service-card" key={service.number}>
              <div className="service-number">{service.number}</div>
              <div className="service-icon">✂</div>
              <h3>{service.name}</h3>
              <p>{service.description}</p>

              <div className="service-bottom">
                <div>
                  <small>NARXI</small>
                  <div className="price-box">
                    <del>{service.oldPrice} UZS</del>
                    <strong>
                      {service.price} <small>UZS</small>
                    </strong>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setBooking((prev) => ({
                      ...prev,
                      service: service.name,
                    }));
                    setShowBooking(true);
                  }}
                  aria-label={`${service.name} bron qilish`}
                >
                  ↗
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* BONUS */}
      <section className="bonus-section" id="bonus">
        <div className="bonus-container">
          <div className="bonus-left">
            <span className="section-label">02 / FADEON REWARDS</span>

            <h2>
FIRST VISIT MASK FREE
              <br />
              <span>7TH 1+1 · 10TH FREE</span>
            </h2>

            <p>
Birinchi tashrifda soch oldirish pullik, yuz maskasi esa bizdan bepul! 7-pullik tashrifingizda 1+1 aksiyasi, 9 ta pullik tashrifdan keyin esa 10-xizmatingiz mutlaqo bepul.
            </p>

            <div className="bonus-progress">
              <div className="progress-info">
                <span>SIZNING NATIJANGIZ</span>
                <strong>
                  {bonusLoading ? "..." : `${visits}/9`}
                </strong>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min((visits / 9) * 100, 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="bonus-card">
            <div className="bonus-card-top">
              <div>
                <span>FADEON</span>
                <small>LOYALTY CARD</small>
              </div>
              <div className="bonus-star">✦</div>
            </div>

            <h3>YOUR VISITS · {visits}/9</h3>
            <div className="bonus-offers">
              <div className={firstVisitUsed ? "bonus-offer used" : "bonus-offer active-offer"}>
                <strong>01</strong><span>1-TASHRIF</span><b>{firstVisitUsed ? "MASKA OLINDI" : "MASKA BEPUL"}</b>
              </div>
              <div className={seventhPromoUsed ? "bonus-offer used" : visits >= 6 ? "bonus-offer active-offer" : "bonus-offer"}>
                <strong>07</strong><span>7-TASHRIF</span><b>{seventhPromoUsed ? "ISHLATILDI" : "1 + 1"}</b>
              </div>
            </div>

            <div className="stamps">
              {Array.from({ length: 9 }).map((_, index) => (
                <div
                  key={index}
                  className={`stamp ${index < visits ? "active" : ""}`}
                >
                  {index < visits ? "✓" : index + 1}
                </div>
              ))}

              <div className={`stamp free-stamp ${visits >= 9 ? "active" : ""}`}>
                {visits >= 9 ? "FREE" : "10"}
              </div>
            </div>

            <div className="bonus-card-bottom">
              <span>9 PULLIK TASHRIF</span>
              <strong>10-XIZMAT BEPUL ✦</strong>
            </div>
          </div>
        </div>

        {visits >= 9 && (
          <div className="free-message">
            <div className="free-icon">✦</div>
            <div>
              <h3>TABRIKLAYMIZ! 10-XIZMAT SIZ UCHUN BEPUL!</h3>
              <p>
                Siz 9 ta tashrifni to'pladingiz. Endi 10-xizmatingiz mutlaqo bepul.
              </p>
            </div>
          </div>
        )}

        {seventhPromoUsed && (
          <div className="oneplus-ticket">
            <div className="ticket-topline"><span>FADEON BARBERSHOP</span><span>№ 0007</span></div>
            <div className="ticket-spark">✦</div>
            <p className="ticket-kicker">TABRIKLAYMIZ! SIZ YUTDINGIZ</p>
            <h3>1 + 1 <span>AKSIYASI</span></h3>
            <p className="ticket-copy">Siz 1+1 aksiyasini qo‘lga kiritdingiz. Endi do‘stingizni ham FADEON’ga taklif qiling!</p>
            <div className="ticket-dash" />
            <p className="ticket-share-text">“Assalomu alaykum! Men FADEON’da 1+1 aksiyasini yutib oldim. Yur, do‘stim, birga boramiz! Bu taklifni sen bilan bo‘lishmoqchiman.”</p>
            <a
              className="telegram-share-button"
              href={`https://t.me/share/url?url=${encodeURIComponent(typeof window !== "undefined" ? window.location.origin : "")}&text=${encodeURIComponent("Assalomu alaykum! Men FADEON’da 1+1 aksiyasini yutib oldim. Yur, do‘stim, birga boramiz! Bu taklifni sen bilan bo‘lishmoqchiman.")}`}
              target="_blank"
              rel="noreferrer"
            >
              <span className="telegram-plane">➤</span> Telegram orqali do‘stga yuborish
            </a>
            <small className="ticket-footnote">Chekni Telegram orqali do‘stingizga ulashing</small>
          </div>
        )}

        <div className="bonus-hint">
          <span>✦</span>
          {user
            ? !firstVisitUsed
              ? "Birinchi tashrifda soch oldirish pullik, yuz maskasi esa bepul!"
              : visits >= 9
                ? "Siz 10-xizmat bepul aksiyasidan foydalanishingiz mumkin!"
                : visits === 6 && !seventhPromoUsed
                  ? "Keyingi 7-pullik tashrifingizda 1+1 aksiyasi sizni kutmoqda!"
                  : `Yana ${9 - visits} ta pullik tashrif va 10-xizmatingiz bepul!`
            : "Bonus kartangizni ko'rish uchun hisobingizga kiring."}
        </div>
      </section>

      {/* ABOUT */}
      <section className="about section" id="about">
        <div className="about-image">
          <div className="about-image-text">
            <span>FADEON</span>
            <strong>THE ART OF FADE</strong>
          </div>
        </div>

        <div className="about-content">
          <span className="section-label">03 / ABOUT US</span>

          <h2>
            Bu shunchaki
            <br />
            soch emas
            <br />
            <span>Bu uslub</span>
          </h2>

          <p>
            FADEON — bu zamonaviy barber madaniyati,
            professional xizmat va individual yondashuv birlashgan maskan.
          </p>

          <p>
            Biz har bir mijozning uslubiga alohida e'tibor beramiz.
            Siz bu yerdan faqat yangi soch turmagi bilan emas,
            yangi kayfiyat bilan chiqasiz.
          </p>

          <button
            className="primary-btn"
            onClick={() => setShowBooking(true)}
          >
            Biz bilan uchrashing ↗
          </button>
        </div>
      </section>

      {/* CTA */}
      <section className="cta">
        <span>READY FOR A NEW LOOK?</span>
        <h2>
          YOUR NEXT
          <br />
          <span>FADE STARTS HERE.</span>
        </h2>
        <button onClick={() => setShowBooking(true)}>
          HOZIR BRON QILING ↗
        </button>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <div className="footer-top">
          <a href="#home" className="logo">
            FADE<span>ON.</span>
          </a>
          <p>YOUR STYLE. YOUR FADE.</p>
          <a href="#home">Yuqoriga ↑</a>
        </div>

        <div className="footer-bottom">
          <span>© 2026 FADEON BARBERSHOP</span>
          <span>ALL RIGHTS RESERVED.</span>
        </div>
      </footer>

      {/* LOGOUT MODAL */}
      {showLogout && (
        <div className="modal-overlay" onClick={() => setShowLogout(false)}>
          <div className="logout-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setShowLogout(false)}
            >
              ×
            </button>

            <div className="logout-icon">?</div>
            <span className="section-label">FADEON ACCOUNT</span>
            <h2>Hisobdan chiqmoqchimisiz?</h2>
            <p>Haqiqatan ham hisobingizdan chiqishni xohlaysizmi?</p>

            <div className="logout-buttons">
              <button
                className="logout-cancel"
                onClick={() => setShowLogout(false)}
              >
                Bekor qilish
              </button>
              <button className="logout-confirm" onClick={logout}>
                Ha, chiqish ↗
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REGISTER / LOGIN MODAL */}
      {showRegister && (
        <div className="modal-overlay" onClick={() => setShowRegister(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setShowRegister(false)}
            >
              ×
            </button>

            <span className="section-label">FADEON ACCOUNT</span>

            {authMode === "register" ? (
              <>
                <h2>Ro'yxatdan o'tish</h2>
                <p>FADEON oilasiga qo'shiling.</p>

                <form onSubmit={registerUser}>
                  <label>Ismingiz</label>
                  <input
                    required
                    placeholder="Ismingizni kiriting"
                    value={register.name}
                    onChange={(e) =>
                      setRegister({ ...register, name: e.target.value })
                    }
                  />

                  <label>Telefon raqamingiz</label>
                  <input
                    required
                    type="tel"
                    placeholder="+998 90 123 45 67"
                    value={register.phone}
                    onChange={(e) =>
                      setRegister({ ...register, phone: e.target.value })
                    }
                  />

                  <label>Yoshingiz</label>
                  <input
                    required
                    type="number"
                    min="1"
                    max="120"
                    placeholder="Yoshingiz"
                    value={register.age}
                    onChange={(e) =>
                      setRegister({ ...register, age: e.target.value })
                    }
                  />

                  <label>Login kiriting</label>
                  <small className="auth-hint">
                    8–20 ta belgi. Harf, raqam va _ ishlatishingiz mumkin.
                  </small>
                  <input
                    required
                    minLength={8}
                    maxLength={20}
                    autoComplete="username"
                    placeholder="Yangi login"
                    value={register.login}
                    onChange={(e) =>
                      setRegister({ ...register, login: e.target.value })
                    }
                  />

                  <label>Parol kiriting</label>
                  <small className="auth-hint">
                    Parol kamida 8 ta belgidan iborat bo'lishi kerak.
                  </small>
                  <input
                    required
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Kuchli parol"
                    value={register.password}
                    onChange={(e) =>
                      setRegister({ ...register, password: e.target.value })
                    }
                  />

                  <button
                    type="submit"
                    className="modal-submit"
                    disabled={loading}
                  >
                    {loading ? "KUTILMOQDA..." : "RO'YXATDAN O'TISH ↗"}
                  </button>
                </form>

                <div className="auth-switch">
                  <span>Akkauntingiz bormi?</span>
                  <button type="button" onClick={() => setAuthMode("login")}>
                    Kirish
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>Hisobga kirish</h2>
                <p>FADEON akkauntingizga xush kelibsiz.</p>

                <form onSubmit={loginUser}>
                  <label>Login kiriting</label>
                  <input
                    required
                    autoComplete="username"
                    placeholder="Loginingiz"
                    value={loginData.login}
                    onChange={(e) =>
                      setLoginData({ ...loginData, login: e.target.value })
                    }
                  />

                  <label>Parolni kiriting</label>
                  <input
                    required
                    type="password"
                    autoComplete="current-password"
                    placeholder="Parolingiz"
                    value={loginData.password}
                    onChange={(e) =>
                      setLoginData({ ...loginData, password: e.target.value })
                    }
                  />

                  <button
                    type="submit"
                    className="modal-submit"
                    disabled={loading}
                  >
                    {loading ? "TEKSHIRILMOQDA..." : "KIRISH ↗"}
                  </button>
                </form>

                <div className="auth-switch">
                  <span>Akkauntingiz yo'qmi?</span>
                  <button
                    type="button"
                    onClick={() => setAuthMode("register")}
                  >
                    Ro'yxatdan o'tish
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* BOOKING MODAL */}
      {showBooking && (
        <div className="modal-overlay" onClick={() => setShowBooking(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setShowBooking(false)}
            >
              ×
            </button>

            <span className="section-label">FADEON APPOINTMENT</span>
            <h2>Bron qilish</h2>
            <p>O'zingizga qulay vaqtni tanlang.</p>

            <form onSubmit={makeBooking}>
              {!user && (
                <>
                  <label>Ismingiz</label>
                  <input
                    required
                    placeholder="Ismingiz"
                    value={booking.name}
                    onChange={(e) =>
                      setBooking({ ...booking, name: e.target.value })
                    }
                  />

                  <label>Telefon raqamingiz</label>
                  <input
                    required
                    type="tel"
                    placeholder="+998 90 123 45 67"
                    value={booking.phone}
                    onChange={(e) =>
                      setBooking({ ...booking, phone: e.target.value })
                    }
                  />
                </>
              )}

              <label>Xizmat turi</label>
              <select
                value={booking.service}
                onChange={(e) =>
                  setBooking({ ...booking, service: e.target.value })
                }
              >
                {services.map((service) => (
                  <option key={service.number} value={service.name}>
                    {service.name} — {service.price} UZS
                  </option>
                ))}
              </select>

              <label>Sanani tanlang</label>
              <input
                required
                type="date"
                min={new Date().toLocaleDateString("en-CA")}
                value={booking.date}
                onChange={(e) =>
                  setBooking({ ...booking, date: e.target.value })
                }
              />

              <label>Soatni tanlang</label>
              <select
                required
                value={booking.time}
                onChange={(e) =>
                  setBooking({ ...booking, time: e.target.value })
                }
              >
                <option value="">Soatni tanlang</option>
                {[
                  "09:00",
                  "10:00",
                  "11:00",
                  "12:00",
                  "13:00",
                  "14:00",
                  "15:00",
                  "16:00",
                  "17:00",
                  "18:00",
                  "19:00",
                  "20:00",
                ].map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="modal-submit"
                disabled={loading}
              >
                {loading ? "KUTILMOQDA..." : "BRONNI TASDIQLASH ↗"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* NOTIFICATION */}
      {message && (
        <div className="toast">
          <span>✦</span>

          <div className="toast-content">
            <span>{message}</span>

            {pendingBooking && (
              <button
                type="button"
                className="cancel-booking-button"
                onClick={() => setShowCancelBooking((prev) => !prev)}
              >
                Bronni bekor qilish
              </button>
            )}

            {showCancelBooking && pendingBooking && (
              <button
                type="button"
                className="confirm-cancel-button"
                onClick={cancelBooking}
                disabled={loading}
              >
                {loading ? "KUTILMOQDA..." : "HA, BRONNI BEKOR QILISH"}
              </button>
            )}
          </div>

          <button
            className="toast-close"
            onClick={() => {
              setMessage("");
              setShowCancelBooking(false);
            }}
          >
            ×
          </button>
        </div>
      )}

      {/* FLOATING BUTTON */}
      <button
        className="floating-book"
        onClick={() => setShowBooking(true)}
        aria-label="Bron qilish"
      >
        +
      </button>
    </div>
  );
}

export default App;
