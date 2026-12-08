/* =========================================================================
   Absensi Digital SMA Trinitas — Demo API statis
   -------------------------------------------------------------------------
   File ini membuat aplikasi frontend yang sama dapat berjalan tanpa server.
   Semua permintaan ke /api/* dicegat dan dilayani di browser memakai data
   simulasi yang disimpan di localStorage.

   Catatan keamanan:
   - Ini HANYA untuk demo. Password disimpan apa adanya di localStorage,
     bukan di-hash, dan seluruh validasi dapat diubah lewat DevTools.
   - Data hanya ada di browser/perangkat ini dan tidak dibagikan ke perangkat
     lain. Gunakan tombol "Reset data" untuk mengembalikan data demo.
   ========================================================================= */
(function () {
  'use strict';

  const DATA_KEY = 'absensi-trinitas-demo-data-v2';
  const SESSION_KEY = 'absensi-trinitas-demo-session-v1';
  const STAFF_CODE = 'DEMO-STAF-2026';
  const TZ = 'Asia/Jakarta';

  const DEFAULT_SETTINGS = {
    schoolName: 'SMA Trinitas Bandung',
    address: 'Jl. Kebon Jati, Ciroyom, Andir, Kota Bandung, Jawa Barat 40181',
    latitude: -6.9171146,
    longitude: 107.5916152,
    radiusM: 150,
    startTime: '07:15',
    maxAccuracyM: 120
  };

  const DEMO_ACCOUNTS = [
    { role: 'siswa', label: 'Siswa', email: 'lionel@student.trinitas.sch.id', password: 'Siswa#12345' },
    { role: 'ortu', label: 'Orang Tua', email: 'ortu.lionel@email.com', password: 'Ortu#12345' },
    { role: 'wali', label: 'Wali Kelas', email: 'wali.xii4@trinitas.sch.id', password: 'Staf#12345' },
    { role: 'bk', label: 'Guru BK', email: 'bk@trinitas.sch.id', password: 'Staf#12345' }
  ];

  /* Satu akun siswa saja — bukan daftar contoh untuk memenuhi tabel. */
  const DEMO_STUDENTS = [
    {
      name: 'Lionel Villarreal',
      nis: '261001',
      kelas: 'XII-4',
      email: 'lionel@student.trinitas.sch.id',
      phone: '081234567890'
    }
  ];

  const DEMO_STAFF = [
    { name: 'Maria Wulandari', email: 'wali.xii4@trinitas.sch.id', role: 'wali', kelas: 'XII-4', phone: '081234567891' },
    { name: 'Andreas Salim', email: 'guru@trinitas.sch.id', role: 'guru', kelas: null, phone: '081234567892' },
    { name: 'Ruth Lestari', email: 'bk@trinitas.sch.id', role: 'bk', kelas: null, phone: '081234567893' }
  ];

  const DEMO_PARENTS = [
    { name: 'Bapak Villarreal', email: 'ortu.lionel@email.com', childNis: '261001', phone: '081234567894' }
  ];

  const ROLES = ['siswa', 'ortu', 'guru', 'wali', 'bk', 'admin'];
  const STAFF_ROLES = ['guru', 'wali', 'bk', 'admin'];
  const STATUS_LABELS = {
    hadir: 'Hadir',
    terlambat: 'Terlambat',
    izin: 'Izin',
    sakit: 'Sakit',
    alpa: 'Alpa',
    belum: 'Belum absen'
  };

  /* -----------------------------------------------------------------------
     Penyimpanan
     ----------------------------------------------------------------------- */

  const memoryStore = new Map();
  const store = {
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return memoryStore.has(key) ? memoryStore.get(key) : null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        memoryStore.set(key, value);
      }
    },
    remove(key) {
      try {
        localStorage.removeItem(key);
      } catch {
        memoryStore.delete(key);
      }
    }
  };

  /* -----------------------------------------------------------------------
     Waktu
     ----------------------------------------------------------------------- */

  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  const timeFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  function jakartaParts(date = new Date()) {
    const dateText = dateFormatter.format(date);
    const timeText = timeFormatter.format(date);
    return {
      date: dateText,
      time: timeText,
      hhmm: timeText.slice(0, 5)
    };
  }

  const todayJakarta = (date = new Date()) => jakartaParts(date).date;

  function nowIso() {
    return new Date().toISOString();
  }

  function schoolNow(date = new Date()) {
    const parts = jakartaParts(date);
    return {
      now: date.toISOString(),
      date: parts.date,
      time: parts.time,
      timezone: TZ
    };
  }

  function addDays(dateString, amount) {
    const d = new Date(`${dateString}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + amount);
    return d.toISOString().slice(0, 10);
  }

  function diffDays(from, to) {
    const a = Date.parse(`${from}T12:00:00Z`);
    const b = Date.parse(`${to}T12:00:00Z`);
    return Math.round((b - a) / 86_400_000);
  }

  function isDateString(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }

  function isWeekday(dateString) {
    const day = new Date(`${dateString}T12:00:00Z`).getUTCDay();
    return day >= 1 && day <= 5;
  }

  function datesBetween(from, to, { weekdaysOnly = false } = {}) {
    const out = [];
    const total = diffDays(from, to);
    if (total < 0) return out;
    for (let i = 0; i <= total; i += 1) {
      const date = addDays(from, i);
      if (!weekdaysOnly || isWeekday(date)) out.push(date);
    }
    return out;
  }

  function lastSchoolDays(count, endDate = todayJakarta()) {
    const out = [];
    let cursor = endDate;
    let guard = 0;
    while (out.length < count && guard < count * 3 + 10) {
      if (isWeekday(cursor)) out.unshift(cursor);
      cursor = addDays(cursor, -1);
      guard += 1;
    }
    return out;
  }

  function isLate(time, startTime) {
    if (!time) return false;
    return time.slice(0, 5) > startTime.slice(0, 5);
  }

  /* -----------------------------------------------------------------------
     Validasi
     ----------------------------------------------------------------------- */

  class ApiError extends Error {
    constructor(status, message, details = null) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.details = details;
    }
  }

  const clean = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();

  function textValue(value, field, { min = 1, max = 160, required = true } = {}) {
    const out = clean(value);
    if (!out) {
      if (required) throw new ApiError(400, `${field} wajib diisi.`);
      return null;
    }
    if (out.length < min) throw new ApiError(400, `${field} minimal ${min} karakter.`);
    if (out.length > max) throw new ApiError(400, `${field} maksimal ${max} karakter.`);
    return out;
  }

  function emailValue(value) {
    const out = textValue(value, 'Email', { min: 5, max: 180 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out)) throw new ApiError(400, 'Format email tidak valid.');
    return out;
  }

  function passwordValue(value, field = 'Password') {
    if (typeof value !== 'string' || value.length < 8) throw new ApiError(400, `${field} minimal 8 karakter.`);
    if (value.length > 128) throw new ApiError(400, `${field} maksimal 128 karakter.`);
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) throw new ApiError(400, `${field} harus memuat huruf dan angka.`);
    return value;
  }

  function roleValue(value, allowed = ROLES) {
    const out = clean(value).toLowerCase();
    if (!allowed.includes(out)) throw new ApiError(400, 'Peran akun tidak valid.');
    return out;
  }

  function nisValue(value, { required = true } = {}) {
    const out = textValue(value, 'NIS', { min: 2, max: 30, required });
    if (!out) return null;
    if (!/^[A-Za-z0-9._/-]+$/.test(out)) {
      throw new ApiError(400, 'NIS hanya boleh berisi huruf, angka, titik, garis miring, atau strip.');
    }
    return out;
  }

  function kelasValue(value, { required = true } = {}) {
    const out = textValue(value, 'Kelas', { min: 1, max: 24, required });
    if (!out) return null;
    if (!/^[A-Za-z0-9 ._/-]+$/.test(out)) throw new ApiError(400, 'Nama kelas tidak valid.');
    return out;
  }

  function phoneValue(value, { required = false } = {}) {
    const out = textValue(value, 'Nomor telepon', { min: 6, max: 24, required });
    if (!out) return null;
    if (!/^[0-9+()\s-]+$/.test(out)) throw new ApiError(400, 'Nomor telepon tidak valid.');
    return out;
  }

  function integerValue(value, field, { min = 0, max = 100_000, fallback = null } = {}) {
    if ((value === undefined || value === null || value === '') && fallback !== null) return fallback;
    const n = Number.parseInt(value, 10);
    if (!Number.isFinite(n) || n < min || n > max) {
      throw new ApiError(400, `${field} harus berupa angka antara ${min} dan ${max}.`);
    }
    return n;
  }

  function numberValue(value, field, { min = -Infinity, max = Infinity } = {}) {
    const n = typeof value === 'number' ? value : Number.parseFloat(String(value ?? '').replace(',', '.'));
    if (!Number.isFinite(n)) throw new ApiError(400, `${field} harus berupa angka.`);
    if (n < min || n > max) throw new ApiError(400, `${field} harus di antara ${min} dan ${max}.`);
    return n;
  }

  function boolValue(value, fallback = false) {
    if (value === undefined || value === null || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
  }

  function oneOf(value, allowed, field = 'Nilai') {
    const out = clean(value).toLowerCase();
    if (!allowed.includes(out)) throw new ApiError(400, `${field} tidak valid.`);
    return out;
  }

  function clockValue(value, field = 'Jam') {
    if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      throw new ApiError(400, `${field} tidak valid (format HH:MM).`);
    }
    return value;
  }

  function dateValue(value, field = 'Tanggal') {
    if (!isDateString(value)) throw new ApiError(400, `${field} tidak valid (format YYYY-MM-DD).`);
    return value;
  }

  /* -----------------------------------------------------------------------
     Data awal
     ----------------------------------------------------------------------- */

  function emptyState() {
    return {
      version: 2,
      settings: { ...DEFAULT_SETTINGS, updatedAt: nowIso() },
      users: [],
      attendance: [],
      absenceRequests: [],
      notifications: [],
      activity: [],
      meta: { demoSeeded: true, seededAt: nowIso() }
    };
  }

  const nextId = (rows) => (rows.length ? Math.max(...rows.map((row) => Number(row.id) || 0)) + 1 : 1);

  function addUser(data, fields) {
    const user = {
      id: nextId(data.users),
      name: fields.name,
      email: String(fields.email || '').toLowerCase(),
      password: fields.password,
      role: fields.role,
      nis: fields.nis || null,
      kelas: fields.kelas || null,
      childNis: fields.childNis || null,
      phone: fields.phone || null,
      isActive: true,
      tokenVersion: 0,
      createdAt: nowIso(),
      lastLoginAt: null
    };
    data.users.push(user);
    return user;
  }

  function addAttendance(data, fields) {
    const record = {
      id: nextId(data.attendance),
      userId: fields.userId,
      date: fields.date,
      time: fields.time || null,
      status: fields.status,
      lat: fields.lat ?? null,
      lng: fields.lng ?? null,
      distance: fields.distance ?? null,
      accuracy: fields.accuracy ?? null,
      method: fields.method || 'manual',
      note: fields.note || null,
      createdBy: fields.createdBy || null,
      createdAt: fields.createdAt || nowIso(),
      updatedAt: fields.updatedAt || fields.createdAt || nowIso()
    };
    data.attendance.push(record);
    return record;
  }

  function addNotification(data, userId, type, title, body, link, createdAt) {
    const row = {
      id: nextId(data.notifications),
      userId,
      type,
      title,
      body,
      link: link || null,
      isRead: false,
      createdAt: createdAt || nowIso()
    };
    data.notifications.push(row);
    return row;
  }

  function mulberry32(seed) {
    let a = seed;
    return function random() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pickStatus(random) {
    const n = random();
    if (n < 0.855) return 'hadir';
    if (n < 0.935) return 'terlambat';
    if (n < 0.962) return 'izin';
    if (n < 0.985) return 'sakit';
    return 'alpa';
  }

  function timeForStatus(status, random) {
    if (status === 'hadir') {
      const total = 6 * 60 + 35 + Math.floor(random() * 40);
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}:00`;
    }
    if (status === 'terlambat') {
      const total = 7 * 60 + 16 + Math.floor(random() * 55);
      return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}:00`;
    }
    return null;
  }

  function seedDemoData() {
    const data = emptyState();
    const now = nowIso();

    const admin = addUser(data, {
      name: 'Administrator Demo',
      email: 'admin@demo.local',
      password: 'Admin#12345',
      role: 'admin'
    });

    const students = DEMO_STUDENTS.map((student) =>
      addUser(data, { ...student, password: 'Siswa#12345', role: 'siswa' })
    );

    for (const staff of DEMO_STAFF) {
      addUser(data, { ...staff, password: 'Staf#12345' });
    }

    for (const parent of DEMO_PARENTS) {
      addUser(data, { ...parent, password: 'Ortu#12345', role: 'ortu' });
    }

    const random = mulberry32(20261107);
    const today = todayJakarta();
    const schoolDays = lastSchoolDays(15, today);
    if (!schoolDays.includes(today)) schoolDays.push(today);
    schoolDays.sort();

    const mainStudent = students.find((student) => student.nis === '261001');
    const pastDays = schoolDays.filter((date) => date < today);

    for (const date of pastDays) {
      for (const student of students) {
        let status = pickStatus(random);
        if (student.id === mainStudent.id) {
          const recentIndex = pastDays.indexOf(date);
          if (recentIndex >= pastDays.length - 5) {
            status = ['hadir', 'terlambat', 'hadir', 'terlambat', 'terlambat'][recentIndex - (pastDays.length - 5)];
          }
        }
        const time = timeForStatus(status, random);
        const manual = !time;
        addAttendance(data, {
          userId: student.id,
          date,
          time,
          status,
          lat: manual ? null : data.settings.latitude,
          lng: manual ? null : data.settings.longitude,
          distance: manual ? null : Math.round((8 + random() * 120) * 10) / 10,
          accuracy: manual ? null : Math.round((5 + random() * 25) * 10) / 10,
          method: manual ? 'manual' : 'gps',
          note: manual ? 'Data demo' : null,
          createdAt: now,
          updatedAt: now
        });
      }
    }

    // Hari ini sengaja dibiarkan kosong agar alur absen GPS dan izin/sakit dapat dicoba.

    const parent = data.users.find((user) => user.email === 'ortu.lionel@email.com');
    const lateRows = data.attendance
      .filter((row) => row.userId === mainStudent.id && row.status === 'terlambat')
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 2);

    if (parent) {
      for (const row of lateRows) {
        addNotification(
          data,
          parent.id,
          'warning',
          `${mainStudent.name} tercatat terlambat`,
          `${mainStudent.name} tiba di sekolah pukul ${String(row.time).slice(0, 5)} pada ${row.date}. Status: Terlambat.`,
          '#/app/riwayat',
          new Date(`${row.date}T01:00:00Z`).toISOString()
        );
      }
    }

    addNotification(
      data,
      mainStudent.id,
      'info',
      'Selamat datang di Absensi Digital',
      'Akun demo siswa aktif. Coba tombol absen berbasis GPS di halaman Absen.',
      '#/app/absen',
      now
    );

    data.activity.push({
      id: 1,
      actorId: admin.id,
      action: 'demo_seed',
      detail: 'Data demo dimuat.',
      ip: null,
      createdAt: now
    });

    return data;
  }

  function loadState() {
    // Data demo versi lama (24 siswa contoh) tidak dipakai lagi.
    store.remove('absensi-trinitas-demo-data-v1');
    const raw = store.get(DATA_KEY);
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (!data || data.version !== 2 || !Array.isArray(data.users) || !data.settings) return null;
      if (!Array.isArray(data.absenceRequests)) data.absenceRequests = [];
      return data;
    } catch {
      return null;
    }
  }

  let db = loadState();
  if (!db) {
    db = seedDemoData();
    store.set(DATA_KEY, JSON.stringify(db));
  }

  function persist() {
    store.set(DATA_KEY, JSON.stringify(db));
  }

  /* -----------------------------------------------------------------------
     Sesi
     ----------------------------------------------------------------------- */

  function currentUser() {
    const id = Number(store.get(SESSION_KEY) || 0);
    if (!id) return null;
    return db.users.find((user) => user.id === id && user.isActive) || null;
  }

  function setSession(user) {
    store.set(SESSION_KEY, String(user.id));
  }

  function clearSession() {
    store.remove(SESSION_KEY);
  }

  function requireUser() {
    const user = currentUser();
    if (!user) throw new ApiError(401, 'Silakan masuk terlebih dahulu.');
    return user;
  }

  function requireRole(user, ...roles) {
    if (!roles.includes(user.role)) throw new ApiError(403, 'Akses ditolak untuk peran ini.');
    return user;
  }

  function publicUser(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      nis: row.nis || null,
      kelas: row.kelas || null,
      childNis: row.childNis || null,
      phone: row.phone || null,
      isActive: Boolean(row.isActive),
      lastLoginAt: row.lastLoginAt || null,
      createdAt: row.createdAt
    };
  }

  function userPayload(user) {
    const payload = publicUser(user);
    if (user.role === 'ortu' && user.childNis) {
      const child = db.users.find(
        (row) => row.role === 'siswa' && String(row.nis || '').toLowerCase() === String(user.childNis).toLowerCase()
      );
      payload.child = child
        ? { id: child.id, name: child.name, nis: child.nis, kelas: child.kelas, isActive: Boolean(child.isActive) }
        : null;
    }
    return payload;
  }

  function findUserByEmail(email) {
    const needle = String(email || '').toLowerCase();
    return db.users.find((user) => user.email.toLowerCase() === needle) || null;
  }

  function findUserById(id) {
    return db.users.find((user) => user.id === Number(id)) || null;
  }

  function emailTaken(email, exceptId = null) {
    const needle = String(email || '').toLowerCase();
    return db.users.some((user) => user.email.toLowerCase() === needle && user.id !== exceptId);
  }

  function nisTaken(nis, exceptId = null) {
    if (!nis) return false;
    const needle = String(nis).toLowerCase();
    return db.users.some(
      (user) => user.role === 'siswa' && String(user.nis || '').toLowerCase() === needle && user.id !== exceptId
    );
  }

  /* -----------------------------------------------------------------------
     Pengaturan sekolah
     ----------------------------------------------------------------------- */

  function getSettings() {
    return {
      schoolName: db.settings.schoolName,
      address: db.settings.address,
      latitude: db.settings.latitude,
      longitude: db.settings.longitude,
      radiusM: db.settings.radiusM,
      startTime: db.settings.startTime,
      maxAccuracyM: db.settings.maxAccuracyM,
      updatedAt: db.settings.updatedAt
    };
  }

  function getPublicSettings() {
    const settings = getSettings();
    return {
      name: settings.schoolName,
      address: settings.address,
      latitude: settings.latitude,
      longitude: settings.longitude,
      radiusM: settings.radiusM,
      startTime: settings.startTime,
      maxAccuracyM: settings.maxAccuracyM
    };
  }

  /* -----------------------------------------------------------------------
     Absensi dan statistik
     ----------------------------------------------------------------------- */

  function distanceMeters(lat1, lng1, lat2, lng2) {
    const R = 6_371_008.8;
    const rad = (value) => (value * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLng = rad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
  }

  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'id', { sensitivity: 'base' });
  const byClass = (a, b) =>
    String(a.kelas || '').localeCompare(String(b.kelas || ''), 'id', { sensitivity: 'base' }) || byName(a, b);

  function getStudents({ kelas = null, search = null, activeOnly = true } = {}) {
    const needle = search ? search.toLowerCase() : null;
    return db.users
      .filter((user) => user.role === 'siswa')
      .filter((user) => !activeOnly || user.isActive)
      .filter((user) => !kelas || String(user.kelas || '').toLowerCase() === String(kelas).toLowerCase())
      .filter(
        (user) =>
          !needle ||
          String(user.name).toLowerCase().includes(needle) ||
          String(user.nis || '').toLowerCase().includes(needle)
      )
      .sort(byClass);
  }

  function getStudentById(id) {
    return db.users.find((user) => user.role === 'siswa' && user.id === Number(id)) || null;
  }

  function countStudents({ kelas = null } = {}) {
    return getStudents({ kelas }).length;
  }

  function getClasses() {
    const groups = new Map();
    for (const student of getStudents()) {
      const kelas = String(student.kelas || '').trim();
      if (!kelas) continue;
      groups.set(kelas, (groups.get(kelas) || 0) + 1);
    }
    return [...groups.entries()]
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
  }

  function getAttendance(userId, date) {
    return db.attendance.find((row) => row.userId === Number(userId) && row.date === date) || null;
  }

  function serializeAttendance(row) {
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      date: row.date,
      time: row.time || null,
      status: row.status,
      lat: row.lat ?? null,
      lng: row.lng ?? null,
      distance: row.distance ?? null,
      accuracy: row.accuracy ?? null,
      method: row.method,
      note: row.note || null,
      createdAt: row.createdAt
    };
  }

  function dailyRoster({ date, kelas = null, search = null }) {
    return getStudents({ kelas, search }).map((student) => {
      const record = getAttendance(student.id, date);
      return {
        userId: student.id,
        name: student.name,
        nis: student.nis,
        kelas: student.kelas,
        date,
        time: record?.time || null,
        status: record?.status || 'belum',
        lat: record?.lat ?? null,
        lng: record?.lng ?? null,
        distance: record?.distance ?? null,
        accuracy: record?.accuracy ?? null,
        method: record?.method || null,
        note: record?.note || null
      };
    });
  }

  function summarizeRoster(rows) {
    const summary = { total: rows.length, hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, belum: 0 };
    for (const row of rows) {
      if (Object.hasOwn(summary, row.status)) summary[row.status] += 1;
    }
    const present = summary.hadir + summary.terlambat;
    summary.recorded = summary.total - summary.belum;
    summary.present = present;
    summary.rate = summary.total ? Math.round((present / summary.total) * 1000) / 10 : 0;
    return summary;
  }

  function getHistory(userId, { from, to } = {}) {
    return db.attendance
      .filter((row) => row.userId === Number(userId))
      .filter((row) => (!from || row.date >= from) && (!to || row.date <= to))
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(serializeAttendance);
  }

  function historySummary(rows) {
    const summary = { total: rows.length, hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 };
    for (const row of rows) {
      if (Object.hasOwn(summary, row.status)) summary[row.status] += 1;
    }
    summary.present = summary.hadir + summary.terlambat;
    summary.rate = summary.total ? Math.round((summary.present / summary.total) * 1000) / 10 : 0;
    return summary;
  }

  function getRangeStats({ from, to, kelas = null, search = null }) {
    const days = datesBetween(from, to, { weekdaysOnly: true });
    const students = getStudents({ kelas, search });
    if (!days.length) {
      return {
        from,
        to,
        days: [],
        rows: [],
        daily: [],
        summary: { total: 0, hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, belum: 0, recorded: 0, present: 0, rate: 0 }
      };
    }

    const daySet = new Set(days);
    const studentIds = new Set(students.map((student) => student.id));
    const perStudent = new Map(
      students.map((student) => [
        student.id,
        {
          userId: student.id,
          name: student.name,
          nis: student.nis,
          kelas: student.kelas,
          hadir: 0,
          terlambat: 0,
          izin: 0,
          sakit: 0,
          alpa: 0,
          belum: 0,
          lastLate: null
        }
      ])
    );
    const perDay = new Map(days.map((date) => [date, { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0 }]));

    for (const row of db.attendance) {
      if (!studentIds.has(row.userId) || !daySet.has(row.date)) continue;
      const student = perStudent.get(row.userId);
      if (!student) continue;
      if (Object.hasOwn(student, row.status)) student[row.status] += 1;
      const day = perDay.get(row.date);
      if (day && Object.hasOwn(day, row.status)) day[row.status] += 1;
      if (row.status === 'terlambat' && (!student.lastLate || row.date > student.lastLate)) {
        student.lastLate = row.date;
      }
    }

    const rows = students.map((student) => {
      const item = perStudent.get(student.id);
      item.belum = Math.max(0, days.length - (item.hadir + item.terlambat + item.izin + item.sakit + item.alpa));
      item.totalDays = days.length;
      item.rate = Math.round(((item.hadir + item.terlambat) / days.length) * 1000) / 10;
      return item;
    });

    const daily = days.map((date) => {
      const day = perDay.get(date);
      const recorded = day.hadir + day.terlambat + day.izin + day.sakit + day.alpa;
      return {
        date,
        ...day,
        total: students.length,
        belum: Math.max(0, students.length - recorded),
        recorded,
        rate: students.length ? Math.round(((day.hadir + day.terlambat) / students.length) * 1000) / 10 : 0
      };
    });

    const summary = {
      total: students.length * days.length,
      hadir: rows.reduce((sum, row) => sum + row.hadir, 0),
      terlambat: rows.reduce((sum, row) => sum + row.terlambat, 0),
      izin: rows.reduce((sum, row) => sum + row.izin, 0),
      sakit: rows.reduce((sum, row) => sum + row.sakit, 0),
      alpa: rows.reduce((sum, row) => sum + row.alpa, 0),
      belum: rows.reduce((sum, row) => sum + row.belum, 0)
    };
    summary.recorded = summary.total - summary.belum;
    summary.present = summary.hadir + summary.terlambat;
    summary.rate = summary.total ? Math.round((summary.present / summary.total) * 1000) / 10 : 0;

    return { from, to, days, rows, daily, summary };
  }

  function getDailySeries({ dates, kelas = null }) {
    if (!dates.length) return [];
    const totalStudents = countStudents({ kelas });
    const students = new Set(getStudents({ kelas }).map((student) => student.id));
    const map = new Map(
      dates.map((date) => [date, { date, hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, belum: 0, total: totalStudents }])
    );

    for (const row of db.attendance) {
      if (!students.has(row.userId)) continue;
      const item = map.get(row.date);
      if (item && Object.hasOwn(item, row.status)) item[row.status] += 1;
    }

    return dates.map((date) => {
      const item = map.get(date);
      const recorded = item.hadir + item.terlambat + item.izin + item.sakit + item.alpa;
      item.belum = Math.max(0, item.total - recorded);
      item.recorded = recorded;
      item.rate = item.total ? Math.round(((item.hadir + item.terlambat) / item.total) * 1000) / 10 : 0;
      return item;
    });
  }

  function getLastSchoolDaySeries({ days = 7, kelas = null } = {}) {
    return getDailySeries({ dates: lastSchoolDays(days), kelas });
  }

  function getClassBreakdown({ date, kelas = null }) {
    const groups = new Map();
    for (const row of dailyRoster({ date, kelas })) {
      const key = row.kelas || 'Tanpa kelas';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    return [...groups.entries()]
      .map(([name, items]) => ({ kelas: name, ...summarizeRoster(items) }))
      .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { sensitivity: 'base' }));
  }

  function getPembinaan({ days = 30, threshold = 3, kelas = null } = {}) {
    const endDate = todayJakarta();
    const cutoff = addDays(endDate, -days);
    const students = getStudents({ kelas });
    const map = new Map();

    for (const row of db.attendance) {
      if (row.date < cutoff || row.date > endDate) continue;
      const student = students.find((item) => item.id === row.userId);
      if (!student) continue;
      if (!map.has(row.userId)) {
        map.set(row.userId, {
          userId: student.id,
          name: student.name,
          nis: student.nis,
          kelas: student.kelas,
          terlambat: 0,
          alpa: 0,
          izin: 0,
          sakit: 0,
          lastLate: null
        });
      }
      const item = map.get(row.userId);
      if (row.status === 'terlambat') {
        item.terlambat += 1;
        if (!item.lastLate || row.date > item.lastLate) item.lastLate = row.date;
      }
      if (row.status === 'alpa') item.alpa += 1;
      if (row.status === 'izin') item.izin += 1;
      if (row.status === 'sakit') item.sakit += 1;
    }

    return [...map.values()]
      .filter((row) => row.terlambat >= threshold)
      .sort((a, b) => b.terlambat - a.terlambat || b.alpa - a.alpa || byName(a, b));
  }

  function getTopLate({ days = 30, kelas = null, limit = 5 } = {}) {
    const cutoff = addDays(todayJakarta(), -days);
    const students = new Map(getStudents({ kelas }).map((student) => [student.id, student]));
    const map = new Map();

    for (const row of db.attendance) {
      if (row.status !== 'terlambat' || row.date < cutoff) continue;
      const student = students.get(row.userId);
      if (!student) continue;
      if (!map.has(row.userId)) {
        map.set(row.userId, {
          userId: student.id,
          name: student.name,
          nis: student.nis,
          kelas: student.kelas,
          lateCount: 0,
          lastLate: null
        });
      }
      const item = map.get(row.userId);
      item.lateCount += 1;
      if (!item.lastLate || row.date > item.lastLate) item.lastLate = row.date;
    }

    return [...map.values()]
      .sort((a, b) => b.lateCount - a.lateCount || String(b.lastLate).localeCompare(String(a.lastLate)))
      .slice(0, limit);
  }

  function getUserCounts() {
    const out = { siswa: 0, ortu: 0, guru: 0, wali: 0, bk: 0, admin: 0, staff: 0, total: 0, inactive: 0 };
    for (const user of db.users) {
      out[user.role] = (out[user.role] || 0) + 1;
      out.total += 1;
      if (!user.isActive) out.inactive += 1;
      if (STAFF_ROLES.includes(user.role)) out.staff += 1;
    }
    return out;
  }

  function getRecentActivity(limit = 8) {
    return [...db.activity]
      .sort((a, b) => b.id - a.id)
      .slice(0, limit)
      .map((row) => {
        const actor = row.actorId ? findUserById(row.actorId) : null;
        return {
          id: row.id,
          action: row.action,
          detail: row.detail,
          createdAt: row.createdAt,
          actorName: actor?.name || 'Sistem',
          actorRole: actor?.role || 'sistem'
        };
      });
  }

  function linkedParentIds(nis) {
    const needle = String(nis || '').toLowerCase();
    return db.users
      .filter(
        (user) =>
          user.role === 'ortu' &&
          user.isActive &&
          String(user.childNis || '').toLowerCase() === needle
      )
      .map((user) => user.id);
  }

  function notifyAttendance({ student, attendance }) {
    const label = STATUS_LABELS[attendance.status] || attendance.status;
    const timeText = attendance.time ? ` pukul ${attendance.time.slice(0, 5)}` : '';
    const title =
      attendance.status === 'terlambat'
        ? `${student.name} tercatat terlambat`
        : attendance.status === 'hadir'
          ? `${student.name} sudah hadir`
          : `${student.name} tercatat ${label.toLowerCase()}`;

    const body =
      attendance.status === 'hadir' || attendance.status === 'terlambat'
        ? attendance.method === 'manual'
          ? `${student.name} dikonfirmasi ${label.toLowerCase()}${timeText} oleh staf sekolah.`
          : `${student.name} melakukan absensi${timeText} di ${db.settings.schoolName}. Status: ${label}.`
        : `${student.name} tercatat ${label.toLowerCase()} pada ${attendance.date}.`;

    const recipients = [student.id, ...linkedParentIds(student.nis)];
    for (const userId of [...new Set(recipients)]) {
      addNotification(
        db,
        userId,
        attendance.status === 'terlambat' || attendance.status === 'alpa' ? 'warning' : 'attendance',
        title,
        body,
        '#/app/riwayat'
      );
    }
  }

  function logActivity(actorId, action, detail, ip = null) {
    db.activity.push({
      id: nextId(db.activity),
      actorId: actorId || null,
      action,
      detail,
      ip: ip || null,
      createdAt: nowIso()
    });
  }

  function unreadCount(userId) {
    return db.notifications.filter((row) => row.userId === Number(userId) && !row.isRead).length;
  }

  /* -----------------------------------------------------------------------
     Pengajuan izin / sakit
     ----------------------------------------------------------------------- */

  function serializeAbsenceRequest(row) {
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      date: row.date,
      status: row.status,
      note: row.note,
      lat: row.lat ?? null,
      lng: row.lng ?? null,
      distance: row.distance ?? null,
      accuracy: row.accuracy ?? null,
      state: row.state,
      handledBy: row.handledBy ?? null,
      handledAt: row.handledAt || null,
      decisionNote: row.decisionNote || null,
      createdAt: row.createdAt
    };
  }

  function getTodayRequest(userId, date) {
    const rows = db.absenceRequests
      .filter((row) => row.userId === Number(userId) && row.date === date)
      .sort((a, b) => b.id - a.id);
    return rows.length ? serializeAbsenceRequest(rows[0]) : null;
  }

  function parentsOf(nis) {
    const needle = String(nis || '').toLowerCase();
    if (!needle) return [];
    return db.users
      .filter(
        (user) =>
          user.role === 'ortu' &&
          user.isActive &&
          String(user.childNis || '').toLowerCase() === needle
      )
      .map((user) => ({ id: user.id, name: user.name, phone: user.phone || null }));
  }

  function staffForClass(kelas) {
    const needle = String(kelas || '').toLowerCase();
    return db.users
      .filter(
        (user) =>
          user.isActive &&
          (user.role === 'bk' ||
            user.role === 'admin' ||
            (user.role === 'wali' && String(user.kelas || '').toLowerCase() === needle))
      )
      .map((user) => user.id);
  }

  function notifyAbsenceRequest({ student, request }) {
    const label = STATUS_LABELS[request.status] || request.status;
    const distanceText =
      request.distance !== null && request.distance !== undefined
        ? ` Jarak terdeteksi ${Math.round(request.distance)} m dari sekolah.`
        : '';

    for (const userId of [...new Set(staffForClass(student.kelas))]) {
      addNotification(
        db,
        userId,
        'warning',
        `Pengajuan ${label.toLowerCase()} · ${student.name}`,
        `${student.name} (${student.kelas || '-'}) mengajukan ${label.toLowerCase()} untuk ${request.date}. Alasan: ${request.note}.${distanceText} Hubungi siswa/orang tua via WhatsApp lalu konfirmasi.`,
        '#/app/konfirmasi'
      );
    }
  }

  function notifyAbsenceDecision({ student, request, decision, note, actor }) {
    const label = STATUS_LABELS[request.status] || request.status;
    const confirmed = decision === 'confirmed';
    const decisionText = note ? ` Catatan: ${note}` : '';
    const recipients = [student.id, ...linkedParentIds(student.nis)];

    for (const userId of [...new Set(recipients)]) {
      addNotification(
        db,
        userId,
        confirmed ? 'attendance' : 'warning',
        confirmed
          ? `${student.name}: ${label.toLowerCase()} dikonfirmasi`
          : `Pengajuan ${label.toLowerCase()} ${student.name} ditolak`,
        confirmed
          ? `${actor.name} mengonfirmasi ${label.toLowerCase()} untuk ${request.date}.${decisionText}`
          : `${actor.name} menolak pengajuan ${label.toLowerCase()} untuk ${request.date}.${decisionText}`,
        '#/app/riwayat'
      );
    }
    return recipients.length;
  }

  function countPendingRequests(user) {
    const needle = String(user.kelas || '').toLowerCase();
    return db.absenceRequests.filter((row) => {
      if (row.state !== 'pending') return false;
      if (user.role !== 'wali') return true;
      const student = getStudentById(row.userId);
      return student && String(student.kelas || '').toLowerCase() === needle;
    }).length;
  }

  function listAbsenceRequests({ user, state = 'pending', limit = 50 }) {
    const needle = String(user.kelas || '').toLowerCase();
    const rows = db.absenceRequests
      .filter((row) => {
        if (state && state !== 'all' && row.state !== state) return false;
        const student = getStudentById(row.userId);
        if (!student) return false;
        if (user.role === 'wali' && String(student.kelas || '').toLowerCase() !== needle) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.state !== b.state) return a.state === 'pending' ? -1 : 1;
        return String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id;
      })
      .slice(0, limit);

    return rows.map((row) => {
      const student = getStudentById(row.userId);
      const handler = row.handledBy ? findUserById(row.handledBy) : null;
      return {
        ...serializeAbsenceRequest(row),
        student: {
          id: student.id,
          name: student.name,
          nis: student.nis,
          kelas: student.kelas,
          phone: student.phone || null
        },
        parents: parentsOf(student.nis),
        handledByName: handler?.name || null
      };
    });
  }

  function createAbsenceRequest({ user, status, note, lat = null, lng = null, accuracy = null }) {
    const date = todayJakarta();
    const existing = getAttendance(user.id, date);
    if (existing) {
      throw new ApiError(
        409,
        `Kamu sudah memiliki catatan absensi hari ini (${existing.status}). Pengajuan izin/sakit tidak diperlukan.`,
        { attendance: serializeAttendance(existing) }
      );
    }

    const pending = db.absenceRequests.some(
      (row) => row.userId === user.id && row.date === date && row.state === 'pending'
    );
    if (pending) {
      throw new ApiError(409, 'Pengajuan izin/sakit hari ini masih menunggu konfirmasi wali kelas atau BK.');
    }

    const hasCoords = lat !== null && lng !== null;
    let distance = null;
    if (hasCoords && db.settings.latitude !== null && db.settings.longitude !== null) {
      distance = distanceMeters(lat, lng, db.settings.latitude, db.settings.longitude);
    }

    const request = {
      id: nextId(db.absenceRequests),
      userId: user.id,
      date,
      status,
      note,
      lat,
      lng,
      distance,
      accuracy,
      state: 'pending',
      handledBy: null,
      handledAt: null,
      decisionNote: null,
      createdAt: nowIso()
    };
    db.absenceRequests.push(request);

    notifyAbsenceRequest({ student: user, request });
    broadcast('absence', { date, kelas: user.kelas, state: 'pending', source: 'student' });
    logActivity(
      user.id,
      'absence_request',
      `${user.name} mengajukan ${status} untuk ${date}${distance !== null ? ` (${Math.round(distance)} m dari sekolah)` : ''}.`
    );
    persist();

    return {
      request: serializeAbsenceRequest(request),
      message:
        status === 'izin'
          ? 'Pengajuan izin terkirim. Wali kelas/BK akan mengonfirmasi dan menghubungi orang tua.'
          : 'Pengajuan sakit terkirim. Wali kelas/BK akan mengonfirmasi dan menghubungi orang tua.'
    };
  }

  function decideAbsenceRequest({ id, actor, action, note = null }) {
    const row = db.absenceRequests.find((item) => item.id === Number(id));
    if (!row) throw new ApiError(404, 'Pengajuan tidak ditemukan.');
    if (row.state !== 'pending') throw new ApiError(409, 'Pengajuan ini sudah diproses.');

    const student = getStudentById(row.userId);
    if (!student) throw new ApiError(404, 'Siswa tidak ditemukan.');
    if (
      actor.role === 'wali' &&
      String(student.kelas || '').toLowerCase() !== String(actor.kelas || '').toLowerCase()
    ) {
      throw new ApiError(403, 'Kamu hanya dapat memproses pengajuan siswa di kelas yang kamu ampu.');
    }

    const state = action === 'confirm' ? 'confirmed' : 'rejected';
    row.state = state;
    row.handledBy = actor.id;
    row.handledAt = nowIso();
    row.decisionNote = note;

    let attendance = null;
    if (state === 'confirmed') {
      const existing = getAttendance(student.id, row.date);
      const finalNote = note ? `${row.note} · ${note}` : row.note;
      if (existing) {
        existing.time = null;
        existing.status = row.status;
        existing.lat = null;
        existing.lng = null;
        existing.distance = null;
        existing.accuracy = null;
        existing.method = 'manual';
        existing.note = finalNote;
        existing.createdBy = actor.id;
        existing.updatedAt = nowIso();
        attendance = serializeAttendance(existing);
      } else {
        attendance = addAttendance(db, {
          userId: student.id,
          date: row.date,
          time: null,
          status: row.status,
          method: 'manual',
          note: finalNote,
          createdBy: actor.id
        });
      }
    }

    notifyAbsenceDecision({ student, request: row, decision: state, note, actor });
    broadcast('absence', {
      date: row.date,
      kelas: student.kelas,
      state,
      status: row.status,
      source: 'staff'
    });
    logActivity(
      actor.id,
      state === 'confirmed' ? 'absence_confirmed' : 'absence_rejected',
      state === 'confirmed'
        ? `${actor.name} mengonfirmasi ${row.status} ${student.name} (${row.date}).`
        : `${actor.name} menolak pengajuan ${row.status} ${student.name} (${row.date})${note ? `: ${String(note).replace(/\.$/, '')}` : ''}.`
    );
    persist();

    return {
      request: serializeAbsenceRequest(row),
      attendance,
      message:
        state === 'confirmed'
          ? `Pengajuan ${row.status} ${student.name} dikonfirmasi. Siswa dan orang tua sudah diberi notifikasi.`
          : `Pengajuan ${student.name} ditolak. Siswa dan orang tua sudah diberi notifikasi.`
    };
  }

  /* -----------------------------------------------------------------------
     EventSource tiruan
     ----------------------------------------------------------------------- */

  const eventSources = new Set();

  class DemoEventSource {
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.listeners = new Map();
      eventSources.add(this);
      window.setTimeout(() => {
        if (this.readyState === 2) return;
        this.readyState = 1;
        this.dispatch('hello', { type: 'hello', server: schoolNow() });
      }, 20);
    }

    addEventListener(type, callback) {
      if (typeof callback !== 'function') return;
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(callback);
    }

    removeEventListener(type, callback) {
      this.listeners.get(type)?.delete(callback);
    }

    dispatch(type, payload) {
      const event = { type, data: JSON.stringify(payload) };
      const listeners = this.listeners.get(type);
      if (listeners) {
        for (const callback of listeners) {
          try {
            callback(event);
          } catch {
            // Abaikan kegagalan satu listener.
          }
        }
      }
      const inline = this[`on${type}`];
      if (typeof inline === 'function') {
        try {
          inline(event);
        } catch {
          // Abaikan.
        }
      }
    }

    close() {
      this.readyState = 2;
      eventSources.delete(this);
    }
  }

  function broadcast(type, payload) {
    const data = { ...payload, type };
    for (const source of eventSources) {
      source.dispatch(type, data);
    }
  }

  /* -----------------------------------------------------------------------
     CSV dan unduhan
     ----------------------------------------------------------------------- */

  function escapeCell(value) {
    if (value === null || value === undefined) return '';
    let text = String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    if (/[",\r\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
    return text;
  }

  function toCsv(headers, rows) {
    const head = headers.map((header) => escapeCell(header.label)).join(',');
    const body = rows.map((row) => headers.map((header) => escapeCell(row[header.key])).join(','));
    return `\uFEFF${[head, ...body].join('\r\n')}\r\n`;
  }

  function attachment(text, filename, type = 'text/csv; charset=utf-8') {
    return new Response(text, {
      status: 200,
      headers: {
        'Content-Type': type,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store'
      }
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* -----------------------------------------------------------------------
     Handler API
     ----------------------------------------------------------------------- */

  function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    });
  }

  function staffKelas(user, requested) {
    if (user.role === 'wali') {
      if (requested && String(requested).toLowerCase() !== String(user.kelas || '').toLowerCase()) {
        throw new ApiError(403, 'Kamu hanya dapat mengakses kelas yang kamu ampu.');
      }
      return user.kelas || null;
    }
    return requested || null;
  }

  function ensureClassAccess(user, kelas) {
    if (
      user.role === 'wali' &&
      String(kelas || '').toLowerCase() !== String(user.kelas || '').toLowerCase()
    ) {
      throw new ApiError(403, 'Kamu hanya dapat mengakses siswa di kelas yang kamu ampu.');
    }
  }

  function rangeParams(query, { defaultDays = 30, maxDays = 120 } = {}) {
    const to = query.get('to') ? dateValue(query.get('to'), 'Tanggal akhir') : todayJakarta();
    const from = query.get('from') ? dateValue(query.get('from'), 'Tanggal awal') : addDays(to, -defaultDays);
    if (from > to) throw new ApiError(400, 'Tanggal awal tidak boleh melebihi tanggal akhir.');
    if (diffDays(from, to) > maxDays) throw new ApiError(400, `Rentang tanggal maksimal ${maxDays} hari.`);
    return { from, to };
  }

  function validateRoleFields(role, source, existing = null) {
    let nis = null;
    let kelas = null;
    let childNis = null;

    if (role === 'siswa') {
      nis = source.nis !== undefined ? nisValue(source.nis) : existing?.nis || null;
      kelas = source.kelas !== undefined ? kelasValue(source.kelas) : existing?.kelas || null;
      if (!nis || !kelas) throw new ApiError(400, 'Siswa wajib memiliki NIS dan kelas.');
    } else if (role === 'ortu') {
      childNis =
        source.childNis !== undefined ? nisValue(source.childNis) : existing?.childNis || null;
      if (!childNis) throw new ApiError(400, 'Orang tua wajib dihubungkan ke NIS anak.');
      const child = db.users.find(
        (user) =>
          user.role === 'siswa' &&
          String(user.nis || '').toLowerCase() === String(childNis).toLowerCase()
      );
      if (!child) throw new ApiError(409, 'NIS anak tidak ditemukan.');
    } else if (role === 'wali') {
      kelas = source.kelas !== undefined ? kelasValue(source.kelas) : existing?.kelas || null;
      if (!kelas) throw new ApiError(400, 'Wali kelas wajib memiliki kelas yang diampu.');
    }

    return { nis, kelas, childNis };
  }

  function generatedPassword() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    return `Siswa#${1000 + Math.floor(Math.random() * 9000)}${letters[Math.floor(Math.random() * letters.length)]}`;
  }

  async function handleApi(method, path, query, body) {
    const user = currentUser();

    /* ----------------------------- Publik ----------------------------- */

    if (method === 'GET' && path === '/public/school') {
      const today = todayJakarta();
      const rows = dailyRoster({ date: today });
      const summary = summarizeRoster(rows);
      const classes = getClasses();
      return json({
        school: getPublicSettings(),
        stats: {
          students: countStudents(),
          classes: classes.length,
          recordedToday: summary.recorded,
          presentToday: summary.present,
          lateToday: summary.terlambat,
          rateToday: summary.rate,
          today: summary
        },
        server: schoolNow(),
        demoAccounts: DEMO_ACCOUNTS
      });
    }

    if (method === 'GET' && path === '/public/board') {
      const date = query.get('date') || todayJakarta();
      if (!isDateString(date)) throw new ApiError(400, 'Format tanggal tidak valid.');
      const kelas = clean(query.get('kelas'));
      if (kelas.length > 24) throw new ApiError(400, 'Nama kelas terlalu panjang.');
      const rows = dailyRoster({ date, kelas: kelas || null });
      const summary = summarizeRoster(rows);
      const settings = getPublicSettings();
      return json({
        date,
        summary,
        rows: rows.map((row) => ({
          name: row.name,
          kelas: row.kelas,
          time: row.time,
          status: row.status
        })),
        classes: getClasses(),
        school: {
          name: settings.name,
          startTime: settings.startTime,
          radiusM: settings.radiusM
        },
        server: schoolNow()
      });
    }

    if (method === 'GET' && path === '/public/classes') {
      return json({ classes: getClasses() });
    }

    /* ------------------------------ Auth ------------------------------ */

    if (method === 'POST' && path === '/auth/login') {
      const email = emailValue(body?.email);
      if (typeof body?.password !== 'string' || !body.password) {
        throw new ApiError(400, 'Password wajib diisi.');
      }
      const found = findUserByEmail(email);
      if (!found || found.password !== body.password) {
        throw new ApiError(401, 'Email atau password salah.');
      }
      if (!found.isActive) throw new ApiError(403, 'Akun ini dinonaktifkan. Hubungi admin sekolah.');
      found.lastLoginAt = nowIso();
      setSession(found);
      logActivity(found.id, 'login', `${found.name} masuk sebagai ${found.role}.`);
      persist();
      return json({ token: 'demo-token', user: userPayload(found) });
    }

    if (method === 'POST' && path === '/auth/register') {
      const name = textValue(body?.name, 'Nama lengkap', { min: 2, max: 120 });
      const email = emailValue(body?.email);
      const password = passwordValue(body?.password);
      const role = roleValue(body?.role, ['siswa', 'ortu', 'guru', 'wali', 'bk']);

      if (emailTaken(email)) {
        throw new ApiError(409, 'Email sudah terdaftar. Silakan masuk atau gunakan email lain.');
      }

      let nis = null;
      let kelas = null;
      let childNis = null;

      if (role === 'siswa') {
        nis = nisValue(body?.nis);
        kelas = kelasValue(body?.kelas);
        if (nisTaken(nis)) {
          throw new ApiError(409, 'NIS sudah terdaftar. Hubungi admin bila NIS dipakai akun lain.');
        }
      }

      if (role === 'ortu') {
        childNis = nisValue(body?.childNis);
        const child = db.users.find(
          (row) =>
            row.role === 'siswa' &&
            row.isActive &&
            String(row.nis || '').toLowerCase() === String(childNis).toLowerCase()
        );
        if (!child) {
          throw new ApiError(
            409,
            'NIS anak tidak ditemukan. Siswa harus mendaftar terlebih dahulu sebelum orang tua membuat akun.'
          );
        }
      }

      if (role === 'wali') kelas = kelasValue(body?.kelas);

      if (['guru', 'wali', 'bk'].includes(role) && String(body?.staffCode || '') !== STAFF_CODE) {
        throw new ApiError(403, 'Kode staf salah. Minta kode pendaftaran staf kepada admin sekolah.');
      }

      const created = addUser(db, {
        name,
        email,
        password,
        role,
        nis,
        kelas,
        childNis,
        phone: phoneValue(body?.phone)
      });
      setSession(created);
      logActivity(created.id, 'register', `${name} mendaftar sebagai ${role}.`);
      persist();
      return json({ token: 'demo-token', user: userPayload(created) }, 201);
    }

    if (method === 'POST' && path === '/auth/logout') {
      const auth = requireUser();
      logActivity(auth.id, 'logout', `${auth.name} keluar.`);
      clearSession();
      persist();
      return json({ ok: true });
    }

    if (method === 'GET' && path === '/auth/me') {
      const auth = requireUser();
      return json({ user: userPayload(auth), unread: unreadCount(auth.id) });
    }

    if (method === 'PUT' && path === '/auth/profile') {
      const auth = requireUser();
      const name = textValue(body?.name, 'Nama lengkap', { min: 2, max: 120 });
      const phone = phoneValue(body?.phone);
      auth.name = name;
      auth.phone = phone;
      logActivity(auth.id, 'profile_update', `${auth.name} memperbarui profil.`);
      persist();
      return json({ user: userPayload(auth) });
    }

    if (method === 'PUT' && path === '/auth/password') {
      const auth = requireUser();
      const currentPassword = String(body?.currentPassword || '');
      const newPassword = passwordValue(body?.newPassword, 'Password baru');
      if (auth.password !== currentPassword) throw new ApiError(401, 'Password saat ini salah.');
      if (auth.password === newPassword) {
        throw new ApiError(400, 'Password baru harus berbeda dari password saat ini.');
      }
      auth.password = newPassword;
      auth.tokenVersion = Number(auth.tokenVersion || 0) + 1;
      logActivity(auth.id, 'password_change', `${auth.name} mengganti password.`);
      persist();
      return json({ token: 'demo-token', user: userPayload(auth) });
    }

    /* --------------------------- Absensi ------------------------------ */

    if (method === 'POST' && path === '/attendance/checkin') {
      const auth = requireUser();
      requireRole(auth, 'siswa');

      const lat = numberValue(body?.lat, 'Latitude', { min: -90, max: 90 });
      const lng = numberValue(body?.lng, 'Longitude', { min: -180, max: 180 });
      const accuracy = numberValue(body?.accuracy, 'Akurasi GPS', { min: 0, max: 10_000 });

      if (db.settings.latitude === null || db.settings.longitude === null) {
        throw new ApiError(409, 'Lokasi sekolah belum diatur oleh admin. Hubungi operator sekolah.');
      }
      if (!(accuracy >= 1)) {
        throw new ApiError(
          422,
          'Akurasi GPS 0 m tidak wajar. Matikan lokasi simulasi/DevTools dan aktifkan GPS asli sebelum absen.',
          { accuracy }
        );
      }
      if (accuracy > db.settings.maxAccuracyM) {
        throw new ApiError(
          422,
          `Akurasi GPS terlalu rendah (${Math.round(accuracy)} m). Coba di area terbuka dan tunggu beberapa detik sebelum absen.`,
          { accuracy, maxAccuracy: db.settings.maxAccuracyM }
        );
      }

      const distance = distanceMeters(lat, lng, db.settings.latitude, db.settings.longitude);
      if (distance > db.settings.radiusM) {
        throw new ApiError(
          403,
          `Kamu berada ${Math.round(distance)} m dari sekolah, di luar radius ${db.settings.radiusM} m.`,
          { distance, radius: db.settings.radiusM }
        );
      }

      const parts = jakartaParts();
      const existing = getAttendance(auth.id, parts.date);
      if (existing) {
        throw new ApiError(
          409,
          `Kamu sudah absen hari ini pukul ${String(existing.time || '').slice(0, 5) || '-'} (${STATUS_LABELS[existing.status]}).`,
          { attendance: serializeAttendance(existing) }
        );
      }

      const status = isLate(parts.time, db.settings.startTime) ? 'terlambat' : 'hadir';
      const record = addAttendance(db, {
        userId: auth.id,
        date: parts.date,
        time: parts.time,
        status,
        lat,
        lng,
        distance,
        accuracy,
        method: 'gps'
      });

      notifyAttendance({ student: auth, attendance: record });
      broadcast('attendance', { date: parts.date, kelas: auth.kelas, status, source: 'gps' });
      logActivity(
        auth.id,
        'checkin',
        `${auth.name} absen ${status} pukul ${parts.time} (${Math.round(distance)} m).`
      );
      persist();

      return json(
        {
          attendance: record,
          distance,
          radius: db.settings.radiusM,
          status,
          message: status === 'terlambat' ? 'Absen tercatat, tetapi kamu terlambat.' : 'Absen berhasil. Selamat belajar!',
          server: schoolNow()
        },
        201
      );
    }

    if (method === 'GET' && path === '/attendance/me/today') {
      const auth = requireUser();
      requireRole(auth, 'siswa');
      const date = todayJakarta();
      const row = getAttendance(auth.id, date);
      return json({
        date,
        attendance: row
          ? {
              date: row.date,
              time: row.time,
              status: row.status,
              distance: row.distance,
              accuracy: row.accuracy,
              method: row.method,
              note: row.note
            }
          : null,
        request: getTodayRequest(auth.id, date),
        settings: getPublicSettings(),
        server: schoolNow()
      });
    }

    if (method === 'POST' && path === '/attendance/absence-request') {
      const auth = requireUser();
      requireRole(auth, 'siswa');
      const status = oneOf(body?.status, ['izin', 'sakit'], 'Jenis pengajuan');
      const note = textValue(body?.note, 'Alasan', { min: 5, max: 300 });

      let lat = null;
      let lng = null;
      let accuracy = null;
      if (body?.lat !== undefined && body?.lat !== null && body?.lat !== '') {
        lat = numberValue(body.lat, 'Latitude', { min: -90, max: 90 });
      }
      if (body?.lng !== undefined && body?.lng !== null && body?.lng !== '') {
        lng = numberValue(body.lng, 'Longitude', { min: -180, max: 180 });
      }
      if ((lat === null) !== (lng === null)) {
        throw new ApiError(400, 'Koordinat lokasi tidak lengkap.');
      }
      if (body?.accuracy !== undefined && body?.accuracy !== null && body?.accuracy !== '') {
        accuracy = numberValue(body.accuracy, 'Akurasi GPS', { min: 0, max: 10_000 });
        if (!(accuracy >= 1)) {
          throw new ApiError(422, 'Akurasi GPS 0 m tidak wajar. Matikan lokasi simulasi/DevTools lalu coba lagi.');
        }
      }

      const result = createAbsenceRequest({ user: auth, status, note, lat, lng, accuracy });
      return json({ ...result, server: schoolNow() }, 201);
    }

    if (method === 'GET' && path === '/attendance/absence-requests') {
      const auth = requireUser();
      requireRole(auth, 'wali', 'bk', 'admin');
      const state = oneOf(query.get('state') || 'pending', ['pending', 'confirmed', 'rejected', 'all'], 'Status pengajuan');
      const limit = integerValue(query.get('limit'), 'Limit', { min: 1, max: 200, fallback: 50 });
      const rows = listAbsenceRequests({ user: auth, state, limit });
      return json({ state, rows, pending: countPendingRequests(auth), server: schoolNow() });
    }

    const absenceDecisionMatch =
      method === 'POST' ? path.match(/^\/attendance\/absence-requests\/(\d+)\/(confirm|reject)$/) : null;
    if (absenceDecisionMatch) {
      const auth = requireUser();
      requireRole(auth, 'wali', 'bk', 'admin');
      const action = absenceDecisionMatch[2];
      const note =
        action === 'confirm'
          ? textValue(body?.note, 'Catatan konfirmasi', { required: false, max: 300 })
          : textValue(body?.note, 'Alasan penolakan', { min: 5, max: 300 });

      const result = decideAbsenceRequest({
        id: Number(absenceDecisionMatch[1]),
        actor: auth,
        action,
        note
      });
      return json({ ...result, server: schoolNow() });
    }

    if (method === 'GET' && path === '/attendance/me') {
      const auth = requireUser();
      requireRole(auth, 'siswa');
      const { from, to } = rangeParams(query, { defaultDays: 30, maxDays: 366 });
      const rows = getHistory(auth.id, { from, to });
      return json({ from, to, rows, summary: historySummary(rows), server: schoolNow() });
    }

    if (method === 'GET' && path === '/attendance/child') {
      const auth = requireUser();
      requireRole(auth, 'ortu');
      if (!auth.childNis) throw new ApiError(400, 'Akun belum terhubung dengan NIS anak.');
      const child = db.users.find(
        (row) =>
          row.role === 'siswa' &&
          String(row.nis || '').toLowerCase() === String(auth.childNis).toLowerCase()
      );
      if (!child) throw new ApiError(404, 'Data anak tidak ditemukan. Hubungi admin sekolah.');
      const { from, to } = rangeParams(query, { defaultDays: 30, maxDays: 366 });
      const rows = getHistory(child.id, { from, to });
      return json({
        child: { id: child.id, name: child.name, nis: child.nis, kelas: child.kelas, isActive: Boolean(child.isActive) },
        from,
        to,
        rows,
        summary: historySummary(rows),
        todayRequest: getTodayRequest(child.id, todayJakarta()),
        server: schoolNow()
      });
    }

    if (method === 'GET' && path === '/attendance/recap') {
      const auth = requireUser();
      requireRole(auth, ...STAFF_ROLES);
      const date = query.get('date') ? dateValue(query.get('date'), 'Tanggal') : todayJakarta();
      const kelas = staffKelas(auth, clean(query.get('kelas')));
      const search = clean(query.get('search')) || null;
      const rows = dailyRoster({ date, kelas, search });
      return json({
        date,
        kelas,
        rows,
        summary: summarizeRoster(rows),
        classes: getClasses(),
        server: schoolNow()
      });
    }

    if (method === 'GET' && path === '/attendance/range') {
      const auth = requireUser();
      requireRole(auth, ...STAFF_ROLES);
      const { from, to } = rangeParams(query);
      const kelas = staffKelas(auth, clean(query.get('kelas')));
      const search = clean(query.get('search')) || null;
      const data = getRangeStats({ from, to, kelas, search });
      return json({ ...data, kelas, classes: getClasses(), server: schoolNow() });
    }

    if (method === 'POST' && path === '/attendance/mark') {
      const auth = requireUser();
      requireRole(auth, ...STAFF_ROLES);

      const userId = integerValue(body?.userId, 'Siswa', { min: 1 });
      const date = dateValue(body?.date, 'Tanggal');
      const status = oneOf(body?.status, ['izin', 'sakit', 'alpa', 'hadir', 'terlambat'], 'Status');
      const note = textValue(body?.note, 'Catatan', { required: false, max: 300 });
      const student = getStudentById(userId);
      if (!student) throw new ApiError(404, 'Siswa tidak ditemukan.');

      ensureClassAccess(auth, student.kelas);

      const isPresence = ['hadir', 'terlambat'].includes(status);
      if (isPresence && !['admin', 'wali'].includes(auth.role)) {
        throw new ApiError(403, 'Koreksi kehadiran hanya dapat dilakukan oleh administrator atau wali kelas.');
      }
      if (isPresence && !note) {
        throw new ApiError(400, 'Catatan alasan wajib diisi untuk koreksi hadir/terlambat.');
      }

      let time = null;
      if (isPresence) {
        const arrival = clockValue(body?.time, 'Jam kehadiran');
        const late = isLate(arrival, db.settings.startTime);
        if (status === 'hadir' && late) {
          throw new ApiError(
            400,
            `Jam ${arrival} melewati jam masuk ${db.settings.startTime}. Pilih status Terlambat.`
          );
        }
        if (status === 'terlambat' && !late) {
          throw new ApiError(
            400,
            `Jam ${arrival} masih sebelum jam masuk ${db.settings.startTime}. Pilih status Hadir.`
          );
        }
        time = `${arrival}:00`;
      }

      const today = todayJakarta();
      if (date > today) throw new ApiError(400, 'Tidak bisa mengubah kehadiran untuk tanggal yang akan datang.');
      if (diffDays(date, today) > 120) throw new ApiError(400, 'Tanggal maksimal 120 hari ke belakang.');

      const existing = getAttendance(student.id, date);
      let record;
      if (existing) {
        existing.time = time;
        existing.status = status;
        existing.lat = null;
        existing.lng = null;
        existing.distance = null;
        existing.accuracy = null;
        existing.method = 'manual';
        existing.note = note;
        existing.createdBy = auth.id;
        existing.updatedAt = nowIso();
        record = existing;
      } else {
        record = addAttendance(db, {
          userId: student.id,
          date,
          time,
          status,
          method: 'manual',
          note,
          createdBy: auth.id
        });
      }

      notifyAttendance({ student, attendance: record });
      broadcast('attendance', { date, kelas: student.kelas, status, source: 'manual' });
      logActivity(
        auth.id,
        'manual_attendance',
        `${auth.name} menandai ${student.name} (${date}) sebagai ${status}${time ? ` pukul ${String(time).slice(0, 5)}` : ''}${existing ? ` (sebelumnya ${existing.status})` : ''}.`
      );
      persist();

      const label = STATUS_LABELS[status] || status;
      return json(
        {
          attendance: serializeAttendance(record),
          message: isPresence
            ? `${student.name} dikonfirmasi ${label.toLowerCase()} pukul ${String(time).slice(0, 5)} pada ${date}.`
            : `${student.name} ditandai ${label.toLowerCase()} pada ${date}.`
        },
        201
      );
    }

    if (method === 'GET' && path === '/attendance/pembinaan') {
      const auth = requireUser();
      requireRole(auth, ...STAFF_ROLES);
      const days = integerValue(query.get('days'), 'Rentang hari', { min: 7, max: 120, fallback: 30 });
      const threshold = integerValue(query.get('threshold'), 'Ambang keterlambatan', { min: 1, max: 20, fallback: 3 });
      const kelas = staffKelas(auth, clean(query.get('kelas')));
      const rows = getPembinaan({ days, threshold, kelas });
      return json({ days, threshold, kelas, rows, classes: getClasses(), server: schoolNow() });
    }

    if (method === 'GET' && path === '/attendance/export.csv') {
      const auth = requireUser();
      requireRole(auth, ...STAFF_ROLES);
      const kelas = staffKelas(auth, clean(query.get('kelas')));
      const search = clean(query.get('search')) || null;
      const hasRange = Boolean(query.get('from') || query.get('to'));

      if (hasRange) {
        const { from, to } = rangeParams(query);
        const data = getRangeStats({ from, to, kelas, search });
        const content = toCsv(
          [
            { key: 'nis', label: 'NIS' },
            { key: 'name', label: 'Nama' },
            { key: 'kelas', label: 'Kelas' },
            { key: 'totalDays', label: 'Hari Sekolah' },
            { key: 'hadir', label: 'Hadir' },
            { key: 'terlambat', label: 'Terlambat' },
            { key: 'izin', label: 'Izin' },
            { key: 'sakit', label: 'Sakit' },
            { key: 'alpa', label: 'Alpa' },
            { key: 'belum', label: 'Belum Tercatat' },
            { key: 'rate', label: 'Kehadiran (%)' }
          ],
          data.rows
        );
        return attachment(content, `rekap-absensi-${from}-sd-${to}.csv`);
      }

      const date = query.get('date') ? dateValue(query.get('date'), 'Tanggal') : todayJakarta();
      const rows = dailyRoster({ date, kelas, search });
      const content = toCsv(
        [
          { key: 'date', label: 'Tanggal' },
          { key: 'nis', label: 'NIS' },
          { key: 'name', label: 'Nama' },
          { key: 'kelas', label: 'Kelas' },
          { key: 'time', label: 'Jam' },
          { key: 'status', label: 'Status' },
          { key: 'distance', label: 'Jarak (m)' },
          { key: 'accuracy', label: 'Akurasi (m)' },
          { key: 'method', label: 'Metode' },
          { key: 'note', label: 'Catatan' }
        ],
        rows.map((row) => ({ ...row, time: row.time ? row.time.slice(0, 8) : '' }))
      );
      return attachment(content, `absensi-${date}.csv`);
    }

    const studentMatch = method === 'GET' ? path.match(/^\/attendance\/student\/(\d+)$/) : null;
    if (studentMatch) {
      const auth = requireUser();
      requireRole(auth, ...STAFF_ROLES);
      const student = getStudentById(studentMatch[1]);
      if (!student) throw new ApiError(404, 'Siswa tidak ditemukan.');
      ensureClassAccess(auth, student.kelas);
      const { from, to } = rangeParams(query, { defaultDays: 30, maxDays: 366 });
      const rows = getHistory(student.id, { from, to });
      return json({
        student: publicUser(student),
        from,
        to,
        rows,
        summary: historySummary(rows)
      });
    }

    /* ---------------------------- Laporan ----------------------------- */

    if (method === 'GET' && path === '/reports/overview') {
      const auth = requireUser();
      requireRole(auth, ...STAFF_ROLES);
      const days = integerValue(query.get('days'), 'Jumlah hari', { min: 3, max: 30, fallback: 7 });
      let kelas = clean(query.get('kelas')) || null;
      if (auth.role === 'wali') {
        if (kelas) ensureClassAccess(auth, kelas);
        kelas = auth.kelas || null;
      }

      const date = todayJakarta();
      const roster = dailyRoster({ date, kelas });
      const today = summarizeRoster(roster);
      const trend = getLastSchoolDaySeries({ days, kelas });
      const classes = getClassBreakdown({ date, kelas });
      const topLate = getTopLate({ days: 30, kelas, limit: 6 });
      const counts = getUserCounts();
      const attendanceRecords = db.attendance.filter((row) => {
        const student = getStudentById(row.userId);
        if (!student) return false;
        return !kelas || String(student.kelas || '').toLowerCase() === String(kelas).toLowerCase();
      }).length;

      return json({
        date,
        kelas,
        today,
        trend,
        classes,
        topLate,
        counts,
        attendanceRecords,
        recent: auth.role === 'admin' ? getRecentActivity(8) : [],
        school: getPublicSettings(),
        server: schoolNow()
      });
    }

    /* -------------------------- Notifikasi ---------------------------- */

    if (method === 'GET' && path === '/notifications') {
      const auth = requireUser();
      const limit = integerValue(query.get('limit'), 'Limit', { min: 1, max: 100, fallback: 50 });
      const rows = db.notifications
        .filter((row) => row.userId === auth.id)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id)
        .slice(0, limit)
        .map((row) => ({
          id: row.id,
          type: row.type,
          title: row.title,
          body: row.body,
          link: row.link,
          isRead: Boolean(row.isRead),
          createdAt: row.createdAt
        }));
      return json({ rows, unread: unreadCount(auth.id) });
    }

    if (method === 'GET' && path === '/notifications/unread-count') {
      const auth = requireUser();
      return json({ unread: unreadCount(auth.id) });
    }

    if (method === 'POST' && path === '/notifications/read-all') {
      const auth = requireUser();
      for (const row of db.notifications) {
        if (row.userId === auth.id) row.isRead = true;
      }
      persist();
      return json({ ok: true, unread: 0 });
    }

    const notifReadMatch = method === 'POST' ? path.match(/^\/notifications\/(\d+)\/read$/) : null;
    if (notifReadMatch) {
      const auth = requireUser();
      const row = db.notifications.find(
        (item) => item.id === Number(notifReadMatch[1]) && item.userId === auth.id
      );
      if (!row) throw new ApiError(404, 'Notifikasi tidak ditemukan.');
      row.isRead = true;
      persist();
      return json({ ok: true, unread: unreadCount(auth.id) });
    }

    /* ----------------------------- Admin ------------------------------ */

    if (path.startsWith('/admin/')) {
      const auth = requireUser();
      requireRole(auth, 'admin');

      if (method === 'GET' && path === '/admin/settings') {
        return json({ settings: getSettings() });
      }

      if (method === 'PUT' && path === '/admin/settings') {
        const schoolName = textValue(body?.schoolName, 'Nama sekolah', { min: 2, max: 120 });
        const address = textValue(body?.address, 'Alamat sekolah', { min: 3, max: 240 });
        const latitude = Number(body?.latitude);
        const longitude = Number(body?.longitude);
        if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
          throw new ApiError(400, 'Koordinat sekolah tidak valid. Gunakan tombol "Lokasi saya" atau isi manual.');
        }
        if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
          throw new ApiError(400, 'Koordinat sekolah tidak valid. Gunakan tombol "Lokasi saya" atau isi manual.');
        }
        const radiusM = integerValue(body?.radiusM, 'Radius', { min: 20, max: 2000 });
        const startTime = textValue(body?.startTime, 'Jam masuk', { min: 4, max: 5 });
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) throw new ApiError(400, 'Jam masuk tidak valid (HH:MM).');
        const maxAccuracyM = integerValue(body?.maxAccuracyM, 'Akurasi maksimal', { min: 10, max: 1000 });

        db.settings = {
          schoolName,
          address,
          latitude,
          longitude,
          radiusM,
          startTime,
          maxAccuracyM,
          updatedAt: nowIso()
        };
        broadcast('settings', { at: nowIso() });
        logActivity(auth.id, 'settings_update', `${auth.name} memperbarui pengaturan sekolah.`);
        persist();
        return json({ settings: getSettings(), message: 'Pengaturan sekolah disimpan.' });
      }

      if (method === 'GET' && path === '/admin/users') {
        const page = Math.max(1, Number.parseInt(query.get('page'), 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(query.get('limit'), 10) || 25));
        const search = clean(query.get('search'));
        const roleFilter = clean(query.get('role'));
        const status = clean(query.get('status'));
        const kelas = clean(query.get('kelas'));

        let rows = [...db.users];
        if (search) {
          const needle = search.toLowerCase();
          rows = rows.filter(
            (row) =>
              String(row.name).toLowerCase().includes(needle) ||
              String(row.email).toLowerCase().includes(needle) ||
              String(row.nis || '').toLowerCase().includes(needle)
          );
        }
        if (roleFilter && ROLES.includes(roleFilter)) rows = rows.filter((row) => row.role === roleFilter);
        if (status === 'active') rows = rows.filter((row) => row.isActive);
        if (status === 'inactive') rows = rows.filter((row) => !row.isActive);
        if (kelas) rows = rows.filter((row) => String(row.kelas || '').toLowerCase() === kelas.toLowerCase());

        const order = { admin: 1, wali: 2, bk: 3, guru: 4, siswa: 5, ortu: 6 };
        rows.sort((a, b) => (order[a.role] || 9) - (order[b.role] || 9) || byName(a, b));

        const total = rows.length;
        const offset = (page - 1) * limit;
        return json({
          rows: rows.slice(offset, offset + limit).map(publicUser),
          total,
          page,
          pages: Math.max(1, Math.ceil(total / limit)),
          counts: getUserCounts(),
          classes: getClasses()
        });
      }

      if (method === 'POST' && path === '/admin/users') {
        const name = textValue(body?.name, 'Nama lengkap', { min: 2, max: 120 });
        const email = emailValue(body?.email);
        const password = passwordValue(body?.password);
        const role = roleValue(body?.role, ROLES);
        const phone = phoneValue(body?.phone);
        if (emailTaken(email)) throw new ApiError(409, 'Email sudah digunakan.');
        const fields = validateRoleFields(role, body);
        if (fields.nis && nisTaken(fields.nis)) throw new ApiError(409, 'NIS sudah digunakan.');

        const created = addUser(db, {
          name,
          email,
          password,
          role,
          nis: fields.nis,
          kelas: fields.kelas,
          childNis: fields.childNis,
          phone
        });
        logActivity(auth.id, 'user_create', `${auth.name} membuat akun ${role} untuk ${name}.`);
        persist();
        return json({ user: publicUser(created), message: 'Akun berhasil dibuat.' }, 201);
      }

      if (method === 'POST' && path === '/admin/users/import') {
        const rows = Array.isArray(body?.rows) ? body.rows : null;
        if (!rows) throw new ApiError(400, 'Data impor tidak valid.');
        if (rows.length === 0) throw new ApiError(400, 'Tidak ada baris untuk diimpor.');
        if (rows.length > 150) throw new ApiError(400, 'Maksimal 150 siswa per sekali impor.');

        const created = [];
        const errors = [];
        const seenEmails = new Set();
        const seenNis = new Set();

        rows.forEach((source, index) => {
          try {
            const name = textValue(source?.name ?? source?.nama, 'Nama lengkap', { min: 2, max: 120 });
            const email = emailValue(source?.email);
            const nis = nisValue(source?.nis);
            const kelas = kelasValue(source?.kelas);
            const phone = phoneValue(source?.phone);
            const rawPassword = clean(source?.password) || generatedPassword();
            const password = passwordValue(rawPassword, 'Password');

            if (emailTaken(email) || seenEmails.has(email)) throw new ApiError(409, 'Email sudah terdaftar.');
            if (nisTaken(nis) || seenNis.has(nis.toLowerCase())) throw new ApiError(409, 'NIS sudah terdaftar.');

            const user = addUser(db, {
              name,
              email,
              password,
              role: 'siswa',
              nis,
              kelas,
              phone
            });
            seenEmails.add(email);
            seenNis.add(nis.toLowerCase());
            created.push({ id: user.id, name, email, nis, kelas, password });
          } catch (error) {
            errors.push({
              row: index + 1,
              name: clean(source?.name ?? source?.nama) || null,
              message: error instanceof ApiError ? error.message : 'Baris tidak dapat diproses.'
            });
          }
        });

        logActivity(
          auth.id,
          'user_import',
          `${auth.name} mengimpor ${created.length} siswa (${errors.length} gagal).`
        );
        persist();
        return json(
          {
            created,
            errors,
            createdCount: created.length,
            errorCount: errors.length,
            message: `${created.length} akun siswa dibuat, ${errors.length} baris gagal.`
          },
          created.length ? 201 : 400
        );
      }

      const userMatch = method === 'PATCH' ? path.match(/^\/admin\/users\/(\d+)$/) : null;
      if (userMatch) {
        const existing = findUserById(userMatch[1]);
        if (!existing) throw new ApiError(404, 'Pengguna tidak ditemukan.');

        const role = body?.role !== undefined ? roleValue(body.role, ROLES) : existing.role;
        const name = body?.name !== undefined ? textValue(body.name, 'Nama lengkap', { min: 2, max: 120 }) : existing.name;
        const email = body?.email !== undefined ? emailValue(body.email) : existing.email;
        const phone = body?.phone !== undefined ? phoneValue(body.phone) : existing.phone;
        const isActive = body?.isActive !== undefined ? boolValue(body.isActive, true) : Boolean(existing.isActive);

        if (emailTaken(email, existing.id)) throw new ApiError(409, 'Email sudah digunakan akun lain.');
        if (existing.id === auth.id && (!isActive || role !== 'admin')) {
          throw new ApiError(400, 'Kamu tidak dapat menonaktifkan atau mengubah peran akun sendiri.');
        }
        if (existing.role === 'admin' && (role !== 'admin' || !isActive)) {
          const otherAdmins = db.users.filter(
            (user) => user.role === 'admin' && user.isActive && user.id !== existing.id
          ).length;
          if (!otherAdmins) throw new ApiError(400, 'Minimal harus ada satu admin aktif.');
        }

        const fields = validateRoleFields(role, body, existing);
        if (role === 'siswa' && fields.nis && nisTaken(fields.nis, existing.id)) {
          throw new ApiError(409, 'NIS sudah digunakan akun lain.');
        }

        const oldNis = existing.nis;
        existing.name = name;
        existing.email = email;
        existing.role = role;
        existing.nis = fields.nis;
        existing.kelas = fields.kelas;
        existing.childNis = fields.childNis;
        existing.phone = phone;
        existing.isActive = isActive;

        if (existing.role === 'siswa' && fields.nis && oldNis && String(oldNis).toLowerCase() !== String(fields.nis).toLowerCase()) {
          for (const parent of db.users) {
            if (
              parent.role === 'ortu' &&
              String(parent.childNis || '').toLowerCase() === String(oldNis).toLowerCase()
            ) {
              parent.childNis = fields.nis;
            }
          }
        }

        logActivity(auth.id, 'user_update', `${auth.name} memperbarui akun ${existing.name} (${existing.role}).`);
        persist();
        return json({ user: publicUser(existing), message: 'Akun diperbarui.' });
      }

      const resetMatch = method === 'POST' ? path.match(/^\/admin\/users\/(\d+)\/reset-password$/) : null;
      if (resetMatch) {
        const target = findUserById(resetMatch[1]);
        if (!target) throw new ApiError(404, 'Pengguna tidak ditemukan.');
        const newPassword = passwordValue(body?.newPassword, 'Password baru');
        target.password = newPassword;
        target.tokenVersion = Number(target.tokenVersion || 0) + 1;
        logActivity(auth.id, 'password_reset', `${auth.name} mereset password ${target.name}.`);
        persist();
        return json({ ok: true, message: 'Password berhasil direset. Sesi lama pengguna akan berakhir.' });
      }

      if (method === 'GET' && path === '/admin/activity') {
        const limit = integerValue(query.get('limit'), 'Limit', { min: 1, max: 200, fallback: 50 });
        const rows = [...db.activity]
          .sort((a, b) => b.id - a.id)
          .slice(0, limit)
          .map((row) => {
            const actor = row.actorId ? findUserById(row.actorId) : null;
            return {
              id: row.id,
              action: row.action,
              detail: row.detail,
              ip: row.ip,
              actorName: actor?.name || 'Sistem',
              actorRole: actor?.role || 'sistem',
              createdAt: row.createdAt
            };
          });
        return json({ rows });
      }

      if (method === 'GET' && path === '/admin/backup') {
        logActivity(auth.id, 'backup', `${auth.name} mengunduh backup database demo.`);
        persist();
        const stamp = nowIso().slice(0, 16).replaceAll(':', '').replace('T', '-');
        const payload = JSON.stringify(
          {
            app: 'Absensi Digital SMA Trinitas',
            mode: 'demo-statis',
            exportedAt: nowIso(),
            data: db
          },
          null,
          2
        );
        return attachment(
          payload,
          `backup-absensi-demo-${todayJakarta()}-${stamp}.json`,
          'application/json; charset=utf-8'
        );
      }

      throw new ApiError(404, 'Endpoint admin tidak ditemukan.');
    }

    throw new ApiError(404, `Endpoint demo tidak ditemukan: ${method} ${path}`);
  }

  /* -----------------------------------------------------------------------
     Intersepsi fetch
     ----------------------------------------------------------------------- */

  const originalFetch = window.fetch ? window.fetch.bind(window) : null;

  window.fetch = async function demoFetch(input, init = {}) {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url;
    if (!rawUrl) return originalFetch ? originalFetch(input, init) : Promise.reject(new Error('URL tidak valid.'));

    let parsed;
    try {
      parsed = new URL(rawUrl, window.location.href);
    } catch {
      return originalFetch ? originalFetch(input, init) : Promise.reject(new Error('URL tidak valid.'));
    }

    if (!parsed.pathname.startsWith('/api/')) {
      if (!originalFetch) throw new Error('Fetch tidak tersedia.');
      return originalFetch(input, init);
    }

    const method = String(init.method || 'GET').toUpperCase();
    let body = null;
    if (typeof init.body === 'string' && init.body) {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = null;
      }
    }

    const apiPath = parsed.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';

    try {
      return await handleApi(method, apiPath, parsed.searchParams, body);
    } catch (error) {
      if (error instanceof ApiError) {
        return json({ error: error.message, ...(error.details ? { details: error.details } : {}) }, error.status);
      }
      console.error('[demo-api]', error);
      return json({ error: 'Terjadi kesalahan pada demo statis.' }, 500);
    }
  };

  window.EventSource = DemoEventSource;

  /* -----------------------------------------------------------------------
     Unduhan (tautan /api/...)
     ----------------------------------------------------------------------- */

  document.addEventListener(
    'click',
    async (event) => {
      const link = event.target.closest ? event.target.closest('a[href]') : null;
      if (!link) return;
      const href = link.getAttribute('href') || '';
      if (!href.startsWith('/api/')) return;

      event.preventDefault();
      event.stopPropagation();

      try {
        const url = new URL(href, window.location.href);
        const apiPath = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
        const response = await handleApi('GET', apiPath, url.searchParams, null);
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          window.alert(data?.error || 'Gagal mengunduh berkas demo.');
          return;
        }
        const disposition = response.headers.get('content-disposition') || '';
        const match = /filename="([^"]+)"/.exec(disposition);
        const filename = match ? match[1] : 'unduhan-demo';
        downloadBlob(await response.blob(), filename);
      } catch (error) {
        window.alert(error?.message || 'Gagal mengunduh berkas demo.');
      }
    },
    true
  );

  /* -----------------------------------------------------------------------
     Banner mode demo dan reset
     ----------------------------------------------------------------------- */

  function resetDemo() {
    const ok = window.confirm(
      'Reset semua data demo di browser ini?\n\nAkun, absensi, notifikasi, dan perubahan pengaturan yang kamu buat akan dihapus.'
    );
    if (!ok) return;
    store.remove(DATA_KEY);
    store.remove(SESSION_KEY);
    window.location.hash = '';
    window.location.reload();
  }

  function injectBanner() {
    if (!document.body || document.getElementById('demo-mode-banner')) return;

    const style = document.createElement('style');
    style.id = 'demo-mode-style';
    style.textContent = `
      #demo-mode-banner {
        position: fixed;
        left: 14px;
        bottom: calc(14px + env(safe-area-inset-bottom, 0px));
        z-index: 90;
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: calc(100vw - 28px);
        padding: 9px 11px;
        border-radius: 14px;
        background: rgba(10, 20, 15, 0.94);
        color: #f7f4ec;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.24);
        backdrop-filter: blur(8px);
        font-size: 12px;
        line-height: 1.25;
      }
      #demo-mode-banner .demo-dot {
        width: 8px;
        height: 8px;
        flex: none;
        border-radius: 50%;
        background: #7fe0a8;
        box-shadow: 0 0 0 4px rgba(127, 224, 168, 0.18);
      }
      #demo-mode-banner .demo-text {
        display: flex;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
      }
      #demo-mode-banner .demo-text strong {
        font-size: 11.5px;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }
      #demo-mode-banner .demo-text small {
        color: rgba(247, 244, 236, 0.72);
        font-size: 11px;
      }
      #demo-mode-banner button {
        flex: none;
        border: 1px solid rgba(247, 244, 236, 0.32);
        background: rgba(247, 244, 236, 0.1);
        color: #f7f4ec;
        border-radius: 9px;
        padding: 6px 9px;
        font: inherit;
        font-weight: 650;
        cursor: pointer;
      }
      #demo-mode-banner button:hover {
        background: rgba(247, 244, 236, 0.2);
      }
      @media (max-width: 760px) {
        #demo-mode-banner {
          left: 10px;
          right: 10px;
          bottom: calc(76px + env(safe-area-inset-bottom, 0px));
          max-width: none;
        }
        #demo-mode-banner .demo-text small {
          font-size: 10.5px;
        }
      }
      @media print {
        #demo-mode-banner { display: none !important; }
      }
    `;
    document.head.append(style);

    const banner = document.createElement('div');
    banner.id = 'demo-mode-banner';
    banner.setAttribute('role', 'status');
    banner.innerHTML = `
      <span class="demo-dot" aria-hidden="true"></span>
      <span class="demo-text">
        <strong>Mode demo statis</strong>
        <small>Data hanya tersimpan di browser ini.</small>
      </span>
      <button type="button" id="demo-reset">Reset data</button>
    `;
    document.body.append(banner);
    banner.querySelector('#demo-reset')?.addEventListener('click', resetDemo);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectBanner, { once: true });
  } else {
    injectBanner();
  }

  window.__absensiDemo = {
    storageKey: DATA_KEY,
    sessionKey: SESSION_KEY,
    reset: resetDemo,
    state: () => db
  };
})();
