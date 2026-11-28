
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
require("dotenv").config();

const app = express();

// ================= SERVER SETTINGS =================

const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.length === 0 ||
        allowedOrigins.includes(origin.replace(/\/$/, "")) ||
        /^http:\/\/localhost:\d+$/.test(origin)
      ) {
        return callback(null, true);
      }

      return callback(new Error("CORS: Frontend ruxsat etilmagan!"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "1mb" }));

// ================= DATABASE MODELS =================

// USER MODEL
const User = mongoose.model(
  "User",
  new mongoose.Schema(
    {
      name: {
        type: String,
        required: true,
        trim: true,
      },
      phone: {
        type: String,
        required: true,
        trim: true,
      },
      age: {
        type: Number,
        required: true,
        min: 1,
        max: 120,
      },
      login: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
      },
      password: {
        type: String,
        required: true,
        select: false,
      },
      customerNumber: {
        type: String,
        unique: true,
        sparse: true,
      },
    },
    { timestamps: true }
  )
);

// BOOKING MODEL
const Booking = mongoose.model(
  "Booking",
  new mongoose.Schema(
    {
      name: {
        type: String,
        required: true,
        trim: true,
      },
      phone: {
        type: String,
        required: true,
        trim: true,
      },
      service: {
        type: String,
        required: true,
      },
      date: {
        type: String,
        required: true,
      },
      time: {
        type: String,
        required: true,
      },
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },
    { timestamps: true }
  )
);

// BONUS MODEL
const Bonus = mongoose.model(
  "Bonus",
  new mongoose.Schema(
    {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true,
      },
      // 9 ta pullik tashrifdan keyin 10-xizmat bepul.
      visits: {
        type: Number,
        default: 0,
        min: 0,
        max: 9,
      },
      promo: {
        type: String,
        default: "",
      },
      firstVisitUsed: {
        type: Boolean,
        default: false,
      },
      seventhPromoUsed: {
        type: Boolean,
        default: false,
      },
    },
    { timestamps: true }
  )
);

// VISIT MODEL
const Visit = mongoose.model(
  "Visit",
  new mongoose.Schema(
    {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      service: {
        type: String,
        required: true,
      },
      amount: {
        type: Number,
        required: true,
        min: 0,
      },
      free: {
        type: Boolean,
        default: false,
      },
      promoType: {
        type: String,
        enum: [
          "",
          "FIRST_VISIT_FREE",
          "SEVENTH_ONE_PLUS_ONE",
          "TENTH_FREE",
        ],
        default: "",
      },
      quantity: {
        type: Number,
        default: 1,
        min: 1,
      },
    },
    { timestamps: true }
  )
);

// COUNTER MODEL
const Counter = mongoose.model(
  "Counter",
  new mongoose.Schema({
    _id: String,
    seq: {
      type: Number,
      default: 0,
    },
  })
);

// ================= CONSTANTS =================

const isValidId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const servicePrices = {
  "Classic haircut": 40000,
  "Fade haircut": 30000,
  "Beard styling": 20000,
  "Haircut + Beard": 50000,
};

// ================= CUSTOMER NUMBER =================

async function nextCustomerNumber() {
  const counter = await Counter.findOneAndUpdate(
    { _id: "customerNumber" },
    { $inc: { seq: 1 } },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );

  if (counter.seq > 9999) {
    throw new Error("4 xonali mijoz raqamlari tugadi!");
  }

  return String(counter.seq).padStart(4, "0");
}

// Eski mijozlarga raqam berish
async function assignMissingNumbers() {
  const users = await User.find({
    $or: [
      { customerNumber: { $exists: false } },
      { customerNumber: null },
      { customerNumber: "" },
    ],
  })
    .select("_id customerNumber")
    .sort({ createdAt: 1 });

  for (const user of users) {
    const customerNumber = await nextCustomerNumber();

    await User.updateOne(
      { _id: user._id },
      { $set: { customerNumber } },
      { runValidators: false }
    );
  }
}

// ================= ADMIN SESSION =================

const adminSessions = new Map();

function adminAuth(req, res, next) {
  const authorization = req.headers.authorization || "";

  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!token) {
    return res.status(401).json({
      message: "Admin ruxsati kerak!",
    });
  }

  const session = adminSessions.get(token);

  if (!session || session.expiresAt < Date.now()) {
    adminSessions.delete(token);

    return res.status(401).json({
      message: "Admin sessiyasi tugagan. Qayta kiring!",
    });
  }

  next();
}

// ================= HOME & HEALTH =================

app.get("/", (req, res) => {
  res.send("FADEON BACKEND IS WORKING!");
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    server: "FADEON BACKEND",
    database:
      mongoose.connection.readyState === 1
        ? "Connected"
        : "Disconnected",
    time: new Date().toISOString(),
  });
});

// ================= ADMIN LOGIN =================

app.post("/api/admin/login", (req, res) => {
  try {
    const { login, password } = req.body;

    const adminLogin = process.env.ADMIN_LOGIN;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminLogin || !adminPassword) {
      return res.status(500).json({
        message: "Admin login yoki parol Render Environment ichida sozlanmagan!",
      });
    }

    if (
      typeof login !== "string" ||
      typeof password !== "string" ||
      login !== adminLogin ||
      password !== adminPassword
    ) {
      return res.status(401).json({
        message: "Admin login yoki parol noto'g'ri!",
      });
    }

    const token = crypto.randomBytes(32).toString("hex");

    adminSessions.set(token, {
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    });

    return res.json({
      message: "Admin panelga xush kelibsiz!",
      token,
    });
  } catch (error) {
    console.error("ADMIN LOGIN ERROR:", error);

    return res.status(500).json({
      message: "Admin tizimiga kirishda xatolik!",
    });
  }
});

// ================= ADMIN DASHBOARD =================

app.get("/api/admin/dashboard", adminAuth, async (req, res) => {
  try {
    await assignMissingNumbers();

    const users = await User.find()
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    // Eski tashriflari bor mijozlarga birinchi tashrif
    // aksiyasini qayta bermaymiz.
    const usersWithVisitHistory = await Visit.distinct("userId");

    if (usersWithVisitHistory.length) {
      await Bonus.updateMany(
        {
          userId: { $in: usersWithVisitHistory },
          firstVisitUsed: { $ne: true },
        },
        {
          $set: { firstVisitUsed: true },
        }
      );
    }

    const bonuses = await Bonus.find().lean();

    const visits = await Visit.find()
      .populate("userId", "name phone customerNumber")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const bookings = await Booking.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const totalRevenue = await Visit.aggregate([
      { $match: { free: false } },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" },
        },
      },
    ]);

    const bonusMap = new Map(
      bonuses.map((bonus) => [
        String(bonus.userId),
        bonus,
      ])
    );

    const customers = users.map((user) => {
      const bonus = bonusMap.get(String(user._id));

      return {
        ...user,
        visits: bonus?.visits || 0,
        promo: bonus?.promo || "",
        firstVisitUsed: Boolean(bonus?.firstVisitUsed),
        seventhPromoUsed: Boolean(bonus?.seventhPromoUsed),
      };
    });

    const stats = {
      customers: users.length,
      visits: await Visit.countDocuments(),
      paidVisits: await Visit.countDocuments({
        free: false,
      }),
      freeVisits: await Visit.countDocuments({
        free: true,
      }),
      revenue: totalRevenue[0]?.total || 0,
      bookings: await Booking.countDocuments(),
    };

    return res.json({
      stats,
      customers,
      visits,
      bookings,
    });
  } catch (error) {
    console.error("ADMIN DASHBOARD ERROR:", error);

    return res.status(500).json({
      message: "Admin ma'lumotlarini yuklashda xatolik!",
    });
  }
});

// ================= ADMIN: RECORD VISIT =================

app.post(
  "/api/admin/users/:id/visit",
  adminAuth,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { service, type = "paid" } = req.body;

      if (!isValidId(id)) {
        return res.status(400).json({
          message: "Mijoz ID noto'g'ri!",
        });
      }

      const user = await User.findById(id);

      if (!user) {
        return res.status(404).json({
          message: "Mijoz topilmadi!",
        });
      }

      if (!service || !servicePrices[service]) {
        return res.status(400).json({
          message: "Xizmat turi noto'g'ri!",
        });
      }

      let bonus = await Bonus.findOne({ userId: id });

      if (!bonus) {
        bonus = await Bonus.create({
          userId: id,
          visits: 0,
          promo: "",
          firstVisitUsed: false,
          seventhPromoUsed: false,
        });
      }

      const amount = servicePrices[service];

      // 1-TASHRIF:
      // Soch oldirish pullik, yuz maskasi bepul.
      if (type === "firstFree") {
        if (bonus.firstVisitUsed) {
          return res.status(400).json({
            message: "Birinchi tashrifdagi bepul yuz maskasi avval ishlatilgan!",
          });
        }

        const previousVisits = await Visit.countDocuments({
          userId: id,
        });

        if (previousVisits > 0 || bonus.visits > 0) {
          bonus.firstVisitUsed = true;
          await bonus.save();

          return res.status(400).json({
            message: "Bu mijozning oldingi tashriflari bor. Bepul yuz maskasi faqat birinchi tashrifda beriladi.",
          });
        }

        await Visit.create({
          userId: id,
          service,
          amount,
          free: false,
          promoType: "",
          quantity: 1,
        });

        await Visit.create({
          userId: id,
          service: "Face mask",
          amount: 0,
          free: true,
          promoType: "FIRST_VISIT_FREE",
          quantity: 1,
        });

        bonus.firstVisitUsed = true;
        bonus.visits = 1;

        await bonus.save();

        return res.json({
          message: "Birinchi tashrif qayd etildi: soch oldirish pullik, yuz maskasi BEPUL!",
          visits: bonus.visits,
          firstVisitUsed: true,
          maskFree: true,
        });
      }

      // 10-XIZMAT: BEPUL
      if (type === "free") {
        if (bonus.visits < 9) {
          return res.status(400).json({
            message: "10-xizmat bepul bo'lishi uchun avval 9 ta pullik tashrif kerak!",
          });
        }

        await Visit.create({
          userId: id,
          service,
          amount: 0,
          free: true,
          promoType: "TENTH_FREE",
          quantity: 1,
        });

        bonus.visits = 0;
        bonus.promo = "";
        bonus.seventhPromoUsed = false;

        await bonus.save();

        return res.json({
          message: "10-xizmat bepul qayd etildi! Bonus kartasi yangilandi.",
          visits: bonus.visits,
        });
      }

      // 7-PULLIK TASHRIF: 1+1
      if (type === "onePlusOne") {
        if (
          bonus.visits !== 6 ||
          bonus.seventhPromoUsed
        ) {
          return res.status(400).json({
            message: "1+1 aksiyasi faqat 7-pullik tashrifda qo'llanadi!",
          });
        }

        await Visit.create({
          userId: id,
          service,
          amount,
          free: false,
          promoType: "SEVENTH_ONE_PLUS_ONE",
          quantity: 2,
        });

        bonus.visits = 7;
        bonus.seventhPromoUsed = true;
        bonus.promo = "FADEON-1+1";

        await bonus.save();

        return res.json({
          message: "7-tashrif 1+1 aksiyasi qo'llandi: mijoz bitta xizmat narxiga ikkita xizmat oladi!",
          visits: bonus.visits,
          amount,
          quantity: 2,
        });
      }

      if (type !== "paid") {
        return res.status(400).json({
          message: "Tashrif turi noto'g'ri!",
        });
      }

      if (bonus.visits >= 9) {
        return res.status(400).json({
          message: "Mijoz 10-xizmat bepul huquqiga ega. Avval bepul xizmatni belgilang!",
        });
      }

      if (
        bonus.visits === 6 &&
        !bonus.seventhPromoUsed
      ) {
        return res.status(400).json({
          message: "Bu 7-pullik tashrif. Oddiy tashrif o'rniga 1+1 aksiyasini qo'llang!",
        });
      }

      await Visit.create({
        userId: id,
        service,
        amount,
        free: false,
        promoType: "",
        quantity: 1,
      });

      bonus.visits += 1;

      if (bonus.visits === 9) {
        bonus.promo = "FADEON-FREE";
      }

      await bonus.save();

      return res.json({
        message:
          bonus.visits === 9
            ? "9-pullik tashrif qayd etildi! Keyingi 10-xizmat bepul."
            : "Tashrif muvaffaqiyatli qayd etildi!",
        visits: bonus.visits,
        amount,
      });
    } catch (error) {
      console.error("ADMIN VISIT ERROR:", error);

      return res.status(500).json({
        message: "Tashrifni qayd etishda xatolik!",
      });
    }
  }
);

// ================= ADMIN: DELETE CUSTOMER =================

app.delete(
  "/api/admin/users/:id",
  adminAuth,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!isValidId(id)) {
        return res.status(400).json({
          message: "Mijoz ID noto'g'ri!",
        });
      }

      const user = await User.findByIdAndDelete(id);

      if (!user) {
        return res.status(404).json({
          message: "Mijoz topilmadi!",
        });
      }

      await Bonus.deleteOne({ userId: id });
      await Visit.deleteMany({ userId: id });
      await Booking.deleteMany({ userId: id });

      return res.json({
        message: "Mijoz akkaunti va unga tegishli ma'lumotlar o'chirildi!",
      });
    } catch (error) {
      console.error("DELETE CUSTOMER ERROR:", error);

      return res.status(500).json({
        message: "Mijozni o'chirishda xatolik!",
      });
    }
  }
);

// ================= USER REGISTER =================

app.post("/api/users/register", async (req, res) => {
  try {
    const {
      name,
      phone,
      age,
      login,
      password,
    } = req.body;

    if (
      !name ||
      !phone ||
      !age ||
      !login ||
      !password
    ) {
      return res.status(400).json({
        message: "Barcha maydonlarni to'ldiring!",
      });
    }

    if (
      typeof name !== "string" ||
      typeof phone !== "string" ||
      typeof login !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Ma'lumotlar formati noto'g'ri!",
      });
    }

    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanLogin = login.trim().toLowerCase();
    const numericAge = Number(age);

    if (!cleanName || !cleanPhone) {
      return res.status(400).json({
        message: "Ism va telefon raqamini to'g'ri kiriting!",
      });
    }

    if (!/^[a-zA-Z0-9_]{8,20}$/.test(cleanLogin)) {
      return res.status(400).json({
        message: "Login 8-20 ta belgidan iborat bo'lsin!",
      });
    }

    const strongPassword =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    if (!strongPassword.test(password)) {
      return res.status(400).json({
        message: "Parol kamida 8 ta belgi, katta-kichik harf, raqam va maxsus belgidan iborat bo'lsin!",
      });
    }

    if (
      !Number.isInteger(numericAge) ||
      numericAge < 1 ||
      numericAge > 120
    ) {
      return res.status(400).json({
        message: "Yoshingizni to'g'ri kiriting!",
      });
    }

    const existingUser = await User.findOne({
      login: cleanLogin,
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Bu login band. Boshqa login tanlang!",
      });
    }

    const hashedPassword = await bcrypt.hash(
      password,
      12
    );

    const customerNumber = await nextCustomerNumber();

    const user = await User.create({
      name: cleanName,
      phone: cleanPhone,
      age: numericAge,
      login: cleanLogin,
      password: hashedPassword,
      customerNumber,
    });

    await Bonus.create({
      userId: user._id,
      visits: 0,
      promo: "",
      firstVisitUsed: false,
      seventhPromoUsed: false,
    });

    return res.status(201).json({
      message: "Ro'yxatdan o'tish muvaffaqiyatli!",
      user: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        age: user.age,
        login: user.login,
        customerNumber: user.customerNumber,
      },
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Login yoki mijoz raqami band. Qayta urinib ko'ring!",
      });
    }

    return res.status(500).json({
      message: "Ro'yxatdan o'tishda server xatosi!",
    });
  }
});

// ================= USER LOGIN =================

app.post("/api/users/login", async (req, res) => {
  try {
    const { login, password } = req.body;

    if (
      typeof login !== "string" ||
      typeof password !== "string" ||
      !login.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Login va parolni kiriting!",
      });
    }

    const user = await User.findOne({
      login: login.trim().toLowerCase(),
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        message: "Login yoki parol noto'g'ri!",
      });
    }

    const passwordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordCorrect) {
      return res.status(401).json({
        message: "Login yoki parol noto'g'ri!",
      });
    }

    await Bonus.findOneAndUpdate(
      { userId: user._id },
      {
        $setOnInsert: {
          visits: 0,
          promo: "",
          firstVisitUsed: false,
          seventhPromoUsed: false,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.json({
      message: "Xush kelibsiz!",
      user: {
        _id: user._id,
        name: user.name,
        phone: user.phone,
        age: user.age,
        login: user.login,
        customerNumber: user.customerNumber || "",
      },
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);

    return res.status(500).json({
      message: "Server xatosi. Qayta urinib ko'ring!",
    });
  }
});

// ================= USER BONUS =================

app.get("/api/bonus/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isValidId(userId)) {
      return res.status(400).json({
        message: "User ID noto'g'ri!",
      });
    }

    const userExists = await User.exists({
      _id: userId,
    });

    if (!userExists) {
      return res.status(404).json({
        message: "Foydalanuvchi topilmadi!",
      });
    }

    let bonus = await Bonus.findOne({
      userId,
    });

    if (!bonus) {
      bonus = await Bonus.create({
        userId,
        visits: 0,
        promo: "",
        firstVisitUsed: false,
        seventhPromoUsed: false,
      });
    }

    // Eski bazadagi tashriflari bor foydalanuvchiga
    // birinchi tashrif bonusini qayta bermaymiz.
    if (
      !bonus.firstVisitUsed &&
      (
        bonus.visits > 0 ||
        (await Visit.exists({ userId }))
      )
    ) {
      bonus.firstVisitUsed = true;
      await bonus.save();
    }

    return res.json({
      visits: bonus.visits,
      promo: bonus.promo,
      firstVisitUsed: bonus.firstVisitUsed,
      seventhPromoUsed: bonus.seventhPromoUsed,
      firstVisitAvailable:
        !bonus.firstVisitUsed && bonus.visits === 0,
      onePlusOneAvailable:
        bonus.visits === 6 && !bonus.seventhPromoUsed,
      firstMaskAvailable:
        !bonus.firstVisitUsed && bonus.visits === 0,
      tenthFreeAvailable: bonus.visits >= 9,
    });
  } catch (error) {
    console.error("GET BONUS ERROR:", error);

    return res.status(500).json({
      message: "Bonusni olishda xatolik!",
    });
  }
});

// Foydalanuvchi o'zi tashrif qo'sha olmaydi.
app.post("/api/bonus/:userId", (req, res) => {
  return res.status(403).json({
    message: "Tashriflarni faqat admin belgilashi mumkin!",
  });
});

// ================= BOOKINGS =================

// BRON QILISH
app.post("/api/bookings", async (req, res) => {
  try {
    const {
      name,
      phone,
      service,
      date,
      time,
      userId,
    } = req.body;

    if (
      !name ||
      !phone ||
      !service ||
      !date ||
      !time
    ) {
      return res.status(400).json({
        message: "Barcha maydonlarni to'ldiring!",
      });
    }

    if (
      typeof name !== "string" ||
      typeof phone !== "string" ||
      typeof service !== "string" ||
      typeof date !== "string" ||
      typeof time !== "string"
    ) {
      return res.status(400).json({
        message: "Bron ma'lumotlari noto'g'ri!",
      });
    }

    if (userId && !isValidId(userId)) {
      return res.status(400).json({
        message: "User ID noto'g'ri!",
      });
    }

    if (userId && !(await User.exists({ _id: userId }))) {
      return res.status(404).json({
        message: "Foydalanuvchi topilmadi!",
      });
    }

    const booking = await Booking.create({
      name: name.trim(),
      phone: phone.trim(),
      service: service.trim(),
      date: date.trim(),
      time: time.trim(),
      userId: userId || null,
    });

    return res.status(201).json({
      message: "Bron saqlandi!",
      booking,
    });
  } catch (error) {
    console.error("BOOKING ERROR:", error);

    return res.status(500).json({
      message: "Bronni saqlashda xatolik!",
    });
  }
});

// ADMIN BRONLARI
app.get(
  "/api/admin/bookings",
  adminAuth,
  async (req, res) => {
    try {
      const bookings = await Booking.find()
        .sort({ createdAt: -1 })
        .limit(200)
        .lean();

      return res.json({ bookings });
    } catch (error) {
      console.error("GET BOOKINGS ERROR:", error);

      return res.status(500).json({
        message: "Bronlarni olishda xatolik!",
      });
    }
  }
);

// BRONNI BEKOR QILISH
app.delete("/api/bookings/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Bron ID noto'g'ri!",
      });
    }

    const booking = await Booking.findByIdAndDelete(id);

    if (!booking) {
      return res.status(404).json({
        message: "Bron topilmadi!",
      });
    }

    return res.json({
      message: "Bron bekor qilindi!",
    });
  } catch (error) {
    console.error("CANCEL BOOKING ERROR:", error);

    return res.status(500).json({
      message: "Bronni bekor qilishda xatolik!",
    });
  }
});

// ================= 404 =================

app.use((req, res) => {
  res.status(404).json({
    message: "Bunday API manzil topilmadi!",
    path: req.originalUrl,
  });
});

// ================= GLOBAL ERROR HANDLER =================

app.use((error, req, res, next) => {
  console.error("GLOBAL ERROR:", error.message);

  if (error.message?.startsWith("CORS:")) {
    return res.status(403).json({
      message: error.message,
    });
  }

  if (error instanceof SyntaxError && error.status === 400) {
    return res.status(400).json({
      message: "JSON ma'lumot formati noto'g'ri!",
    });
  }

  return res.status(500).json({
    message: "Serverda ichki xatolik yuz berdi!",
  });
});

// ================= DATABASE CONNECTION =================

async function startServer() {
  try {
    const MONGO_URI = process.env.MONGO_URI;

    if (!MONGO_URI) {
      throw new Error(
        "MONGO_URI Render Environment Variables ichida topilmadi!"
      );
    }

    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 15000,
    });

    console.log("================================");
    console.log("✅ MongoDB muvaffaqiyatli ulandi!");
    console.log("================================");

    app.listen(PORT, "0.0.0.0", () => {
      console.log("================================");
      console.log("🚀 FADEON BACKEND IS RUNNING");
      console.log(`🌐 PORT: ${PORT}`);
      console.log(`📡 HEALTH: /api/health`);
      console.log("================================");
    });
  } catch (error) {
    console.error("================================");
    console.error("❌ SERVER ISHGA TUSHA OLMADI!");
    console.error(error.message);
    console.error("================================");

    process.exit(1);
  }
}

// ================= PROCESS ERRORS =================

process.on("unhandledRejection", (error) => {
  console.error("UNHANDLED REJECTION:", error);
});

process.on("uncaughtException", (error) => {
  console.error("UNCAUGHT EXCEPTION:", error);
  process.exit(1);
});

// ================= START =================

startServer();
