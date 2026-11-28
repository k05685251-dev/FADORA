
import React, { useCallback, useEffect, useState } from "react";
import "./Admin.css";

const API = "http://localhost:5000";

const money = (value) =>
  new Intl.NumberFormat("uz-UZ").format(Number(value) || 0) + " so'm";

const servicePrices = {
  "Classic haircut": 40000,
  "Fade haircut": 30000,
  "Beard styling": 20000,
  "Haircut + Beard": 50000,
};

export default function Admin({ token, onLogout }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [service, setService] = useState("Classic haircut");

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // ADMIN MA'LUMOTLARINI YUKLASH
  const loadDashboard = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/api/admin/dashboard`, {
        method: "GET",
        headers,
      });

      const result = await response.json();

      if (response.status === 401) {
        setNotice(result.message || "Admin sessiyasi tugagan!");
        onLogout();
        return;
      }

      if (!response.ok) {
        throw new Error(
          result.message || "Admin ma'lumotlarini yuklashda xatolik!"
        );
      }

      setData(result);
      setNotice("");
    } catch (error) {
      console.error("ADMIN DASHBOARD ERROR:", error);
      setNotice(error.message || "Server bilan bog'lanib bo'lmadi!");
    } finally {
      setLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // TASHRIFNI QAYD ETISH
  const recordVisit = async (customer, type = "paid") => {
    if (busy) return;

    const confirmations = {
      firstFree: `${customer.name} soch oldirishni pullik qilib, yuz maskasini bepul olish aksiyasini tasdiqlaysizmi?`,
      onePlusOne: `${customer.name} uchun 7-tashrif 1+1 aksiyasini tasdiqlaysizmi?`,
      free: `${customer.name} uchun 10-xizmat bepul aksiyasini tasdiqlaysizmi?`,
      paid: `${customer.name} uchun pullik tashrifni tasdiqlaysizmi?`,
    };

    if (!window.confirm(confirmations[type] || confirmations.paid)) return;

    setBusy(true);

    try {
      const response = await fetch(
        `${API}/api/admin/users/${customer._id}/visit`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ service, type }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Tashrif qayd etilmadi!");
      }

      setNotice(result.message || "Tashrif muvaffaqiyatli qayd etildi!");
      await loadDashboard();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  // MIJOZNI O'CHIRISH
  const deleteCustomer = async (customer) => {
    if (busy) return;

    const confirmation = window.confirm(
      `${customer.name} akkauntini va barcha tegishli ma'lumotlarini o'chirmoqchimisiz?`
    );

    if (!confirmation) return;

    setBusy(true);

    try {
      const response = await fetch(
        `${API}/api/admin/users/${customer._id}`,
        {
          method: "DELETE",
          headers,
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Mijoz o'chirilmadi!");
      }

      setNotice(result.message || "Mijoz o'chirildi!");
      await loadDashboard();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  // YUKLANISH
  if (loading && !data) {
    return (
      <div className="admin-page">
        <div className="admin-loading">
          <div className="admin-brand">FADEON / ADMIN</div>

          <div className="admin-spinner"></div>

          <h2>Ma'lumotlar yuklanmoqda...</h2>

          <p>MongoDB serveridan ma'lumotlar olinmoqda.</p>
        </div>
      </div>
    );
  }

  // XATOLIK
  if (!data) {
    return (
      <div className="admin-page">
        <div className="admin-error-box">
          <div className="admin-brand">FADEON / ADMIN</div>

          <h2>Admin panel</h2>

          <p className="admin-error-text">
            {notice || "Admin ma'lumotlarini yuklashda xatolik!"}
          </p>

          <button
            className="admin-refresh"
            onClick={loadDashboard}
          >
            Qayta urinish ↻
          </button>

          <button className="admin-logout" onClick={onLogout}>
            Chiqish
          </button>
        </div>
      </div>
    );
  }

  // QIDIRUV
  const customers = (data.customers || []).filter((customer) => {
    const value = [
      customer.name,
      customer.phone,
      customer.login,
      customer.customerNumber,
    ]
      .join(" ")
      .toLowerCase();

    return value.includes(search.toLowerCase());
  });

  const stats = data.stats || {};

  const statItems = [
    {
      icon: "♙",
      label: "Jami mijozlar",
      value: stats.customers ?? 0,
      type: "gold",
    },
    {
      icon: "✂",
      label: "Jami tashriflar",
      value: stats.visits ?? 0,
      type: "blue",
    },
    {
      icon: "↗",
      label: "Pullik tashriflar",
      value: stats.paidVisits ?? 0,
      type: "green",
    },
    {
      icon: "✦",
      label: "Bepul xizmatlar",
      value: stats.freeVisits ?? 0,
      type: "purple",
    },
    {
      icon: "▣",
      label: "Bronlar",
      value: stats.bookings ?? 0,
      type: "orange",
    },
    {
      icon: "UZS",
      label: "Umumiy tushum",
      value: money(stats.revenue),
      type: "gold",
    },
  ];

  return (
    <div className="admin-page">
      <div className="admin-container">

        {/* HEADER */}
        <header className="admin-header">
          <div className="admin-header-left">
            <div className="admin-brand">
              FADEON <span>/</span> ADMIN
            </div>

            <h1>Boshqaruv paneli</h1>

            <p>
              Mijozlar, tashriflar va tushumlar nazorati
            </p>
          </div>

          <div className="admin-header-right">
            <div className="admin-status">
              <span></span>
              Tizim faol
            </div>

            <button
              className="admin-logout"
              onClick={onLogout}
            >
              Chiqish <span>↗</span>
            </button>
          </div>
        </header>

        {/* STATISTIKA */}
        <section className="admin-stats">
          {statItems.map((item) => (
            <div className="admin-stat-card" key={item.label}>
              <div className="admin-stat-top">
                <span>{item.label}</span>

                <div className={`admin-stat-icon ${item.type}`}>
                  {item.icon}
                </div>
              </div>

              <strong>{item.value}</strong>

              <div className="admin-stat-line">
                <span></span>
              </div>
            </div>
          ))}
        </section>

        {/* MIJOZLAR */}
        <section className="admin-section">

          <div className="admin-section-header">
            <div>
              <div className="admin-section-label">
                CUSTOMER MANAGEMENT
              </div>

              <h2>Mijozlar</h2>

              <p>
                Barcha ro'yxatdan o'tgan mijozlar
              </p>
            </div>

            <button
              className="admin-refresh"
              onClick={loadDashboard}
              disabled={loading || busy}
            >
              {loading ? "Yuklanmoqda..." : "↻ Yangilash"}
            </button>
          </div>

          {/* SEARCH */}
          <div className="admin-search">
            <span>⌕</span>

            <input
              placeholder="Ism, telefon, login yoki ID orqali qidirish..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {search && (
              <button onClick={() => setSearch("")}>
                ×
              </button>
            )}
          </div>

          {/* SERVICE */}
          <div className="admin-service-select">
            <label>
              <span>✂</span>
              Tashrif uchun xizmat turini tanlang
            </label>

            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              {Object.entries(servicePrices).map(([name, price]) => (
                <option key={name} value={name}>
                  {name} — {money(price)}
                </option>
              ))}
            </select>
          </div>

          {/* CUSTOMER COUNT */}
          <div className="admin-customer-count">
            <span>JAMI MIJOZLAR</span>
            <strong>{customers.length}</strong>
          </div>

          {/* CUSTOMER LIST */}
          <div className="admin-customer-grid">

            {customers.map((customer) => {
              const visitCount = Number(customer.visits) || 0;

              const firstFreeAvailable =
                !customer.firstVisitUsed && visitCount === 0;

              const onePlusOneAvailable =
                visitCount === 6 && !customer.seventhPromoUsed;

              const hasFreeVisit = visitCount >= 9;

              const progress = Math.min(
                (visitCount / 9) * 100,
                100
              );

              return (
                <article
                  className="admin-customer-card"
                  key={customer._id}
                >

                  {/* CUSTOMER TOP */}
                  <div className="admin-customer-top">
                    <div className="admin-avatar">
                      {(customer.name || "M").charAt(0).toUpperCase()}
                    </div>

                    <div className="admin-customer-name">
                      <h3>{customer.name}</h3>

                      <span>
                        ID: {customer.customerNumber || "----"}
                      </span>
                    </div>

                    <div className="admin-visit-count">
                      <strong>{visitCount}</strong>
                      <span>/ 9</span>
                    </div>
                  </div>

                  {/* CUSTOMER INFO */}
                  <div className="admin-customer-info">
                    <div>
                      <span>Telefon</span>
                      <strong>{customer.phone || "—"}</strong>
                    </div>

                    <div>
                      <span>Login</span>
                      <strong>{customer.login || "—"}</strong>
                    </div>

                    <div>
                      <span>Yosh</span>
                      <strong>{customer.age || "—"}</strong>
                    </div>

                    <div>
                      <span>Ro'yxatdan o'tgan</span>
                      <strong>
                        {customer.createdAt
                          ? new Date(
                              customer.createdAt
                            ).toLocaleDateString("uz-UZ")
                          : "—"}
                      </strong>
                    </div>
                  </div>

                  {/* PROGRESS */}
                  <div className="admin-progress-heading">
                    <span>Bonus progressi</span>
                    <strong>{Math.round(progress)}%</strong>
                  </div>

                  <div className="admin-progress">
                    <div
                      className="admin-progress-fill"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  {/* PROMOTIONS */}
                  <div className="admin-promotions">
                    <div
                      className={
                        customer.firstVisitUsed
                          ? "promo-done"
                          : "promo-pending"
                      }
                    >
                      <span>
                        {customer.firstVisitUsed ? "✓" : "✦"}
                      </span>

                      {customer.firstVisitUsed
                        ? "1-tashrif yuz maskasi berilgan"
                        : "1-tashrif: soch pullik + maska bepul"}
                    </div>

                    <div
                      className={
                        customer.seventhPromoUsed
                          ? "promo-done"
                          : "promo-pending"
                      }
                    >
                      <span>
                        {customer.seventhPromoUsed ? "✓" : "✦"}
                      </span>

                      {customer.seventhPromoUsed
                        ? "7-tashrif 1+1 ishlatilgan"
                        : onePlusOneAvailable
                          ? "1+1 aksiyasi tayyor!"
                          : "7-pullik tashrifda 1+1"}
                    </div>
                  </div>

                  {/* FREE SERVICE */}
                  {hasFreeVisit ? (
                    <div className="admin-free-notice">
                      ✦ 10-XIZMAT BEPUL!
                    </div>
                  ) : (
                    <div className="admin-next-visit">
                      Yana {9 - visitCount} ta pullik tashrif kerak
                    </div>
                  )}

                  {/* ACTIONS */}
                  <div className="admin-actions">

                    {firstFreeAvailable && (
                      <button
                        className="admin-action-free"
                        disabled={busy}
                        onClick={() =>
                          recordVisit(customer, "firstFree")
                        }
                      >
                        1-tashrif: SOCH PULLIK + MASKA BEPUL
                      </button>
                    )}

                    {onePlusOneAvailable && (
                      <button
                        className="admin-action-promo"
                        disabled={busy}
                        onClick={() =>
                          recordVisit(customer, "onePlusOne")
                        }
                      >
                        7-tashrif: 1+1
                      </button>
                    )}

                    {hasFreeVisit ? (
                      <button
                        className="admin-action-free"
                        disabled={busy}
                        onClick={() =>
                          recordVisit(customer, "free")
                        }
                      >
                        10-xizmat bepul
                      </button>
                    ) : !onePlusOneAvailable &&
                      !firstFreeAvailable ? (
                      <button
                        className="admin-action-visit"
                        disabled={busy}
                        onClick={() =>
                          recordVisit(customer, "paid")
                        }
                      >
                        + Tashrifni tasdiqlash
                      </button>
                    ) : null}

                    <button
                      className="admin-action-delete"
                      disabled={busy}
                      onClick={() => deleteCustomer(customer)}
                    >
                      Akkauntni o'chirish
                    </button>
                  </div>
                </article>
              );
            })}

            {customers.length === 0 && (
              <div className="admin-empty">
                <span>⌕</span>
                <h3>Mijoz topilmadi</h3>
                <p>Qidiruv so'zini o'zgartirib ko'ring.</p>
              </div>
            )}

          </div>
        </section>

        {/* VISIT HISTORY */}
        <section className="admin-section">
          <div className="admin-section-header">
            <div>
              <div className="admin-section-label">
                TRANSACTION HISTORY
              </div>

              <h2>Oxirgi tashriflar</h2>

              <p>Mijozlarning oxirgi xizmatlari</p>
            </div>

            <div className="admin-history-icon">✂</div>
          </div>

          <div className="admin-history-list">
            {(data.visits || []).length === 0 ? (
              <div className="admin-empty">
                Hozircha tashriflar mavjud emas.
              </div>
            ) : (
              data.visits.map((visit) => (
                <div className="admin-history-item" key={visit._id}>
                  <div className="admin-history-avatar">✂</div>

                  <div className="admin-history-info">
                    <strong>
                      {visit.userId?.name || "Mijoz"}
                    </strong>

                    <p>
                      ID: {visit.userId?.customerNumber || "—"} ·{" "}
                      {visit.service}
                    </p>

                    {visit.promoType === "SEVENTH_ONE_PLUS_ONE" && (
                      <span className="admin-promo-tag">
                        1+1 (2 ta xizmat)
                      </span>
                    )}

                    {visit.promoType === "FIRST_VISIT_FREE" && (
                      <span className="admin-promo-tag">
                        Yuz maskasi BEPUL
                      </span>
                    )}

                    {visit.promoType === "TENTH_FREE" && (
                      <span className="admin-promo-tag">
                        10-xizmat aksiyasi
                      </span>
                    )}

                    <small>
                      {visit.createdAt
                        ? new Date(visit.createdAt).toLocaleString("uz-UZ")
                        : "—"}
                    </small>
                  </div>

                  <div
                    className={
                      visit.free
                        ? "admin-amount free"
                        : "admin-amount"
                    }
                  >
                    {visit.free ? "BEPUL" : money(visit.amount)}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* BOOKINGS */}
        <section className="admin-section">
          <div className="admin-section-header">
            <div>
              <div className="admin-section-label">
                APPOINTMENT MANAGEMENT
              </div>

              <h2>Oxirgi bronlar</h2>

              <p>Mijozlar tomonidan qilingan bronlar</p>
            </div>

            <div className="admin-history-icon">▣</div>
          </div>

          <div className="admin-history-list">
            {(data.bookings || []).length === 0 ? (
              <div className="admin-empty">
                Hozircha bronlar mavjud emas.
              </div>
            ) : (
              data.bookings.map((booking) => (
                <div className="admin-history-item" key={booking._id}>
                  <div className="admin-history-avatar">▣</div>

                  <div className="admin-history-info">
                    <strong>{booking.name}</strong>

                    <p>
                      {booking.phone} · {booking.service}
                    </p>

                    <small>
                      {booking.date} / {booking.time}
                    </small>
                  </div>

                  <div className="admin-booking-status">
                    BRON
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* FOOTER */}
        <footer className="admin-footer">
          <div className="admin-brand">
            FADEON <span>/</span> ADMIN
          </div>

          <p>Professional Barber Management System</p>

          <span>© {new Date().getFullYear()} FADEON</span>
        </footer>

        {/* NOTICE */}
        {notice && (
          <div className="admin-notice">
            <span>✦</span>
            <p>{notice}</p>

            <button onClick={() => setNotice("")}>
              ×
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
