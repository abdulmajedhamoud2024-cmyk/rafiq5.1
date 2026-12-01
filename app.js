(function () {
  "use strict";

  const DATA_KEY = "rafiq_quran_data_v18_secure";
  const SESSION_KEY = "rafiq_quran_session_v18_secure";
  const THEME_KEY = "rafiq_quran_theme_v18";
  const BIO_KEY = "rafiq_quran_biometric_v18";

  // مسح أي تخزين قديم من الإصدارات التي كانت تحتوي على حسابات افتراضية
  ["rafiq_quran_data_v16", "rafiq_quran_session_v16", "rafiq_quran_data_v17", "rafiq_quran_session_v17"].forEach((oldK) => {
    try { localStorage.removeItem(oldK); sessionStorage.removeItem(oldK); } catch (_e) {}
  });

  const COLLECTION_LABELS = {
    centers: "إدارة المراكز",
    managers: "مديرو المراكز",
    circles: "إدارة الحلقات",
    teachers: "إدارة المعلمين",
    students: "إدارة الطلاب",
    memorization: "الحفظ والمراجعة والتثبيت",
    plans: "خطط الحفظ والأهداف",
    exams: "الاختبارات",
    visits: "الزيارات والتوجيه",
    attendance: "الحضور والغياب",
    tasks: "المهام والإنجازات",
    announcements: "التعاميم والإعلانات",
    library: "المكتبة الرقمية",
    accounts: "إدارة الحسابات"
  };

  const MASTER_OWNER_ACCOUNT = {
    id: "owner-master-majed",
    displayName: "م. عبد الماجد حمود الشرعبي",
    username: "majed_gm",
    passHash: "ee1f214e08d9f382e7bdcdc2695e481ba0e29ae55b4d1f742ddf04063949ca42",
    role: "مدير المشروع العام",
    scope: "جميع المراكز والحلقات",
    active: true,
    isOwner: true
  };

  // حساب المدير العام الحصري مشفر بـ SHA-256 — لا توجد أي كلمات مرور افتراضية للزوار نهائياً لمنع دخول أي زائر للرابط
  const DEFAULT_DATA = {
    initialized: true,
    profile: {
      name: "م. عبد الماجد حمود الشرعبي",
      role: "مدير المشروع العام",
      org: "منظومة رفيق المؤسسة القرآنية",
      avatar: "",
      headerBg: "",
      appBg: "",
      reportBg: "",
      heroBg: ""
    },
    accounts: [{ ...MASTER_OWNER_ACCOUNT }],
    centers: [{ id: 1, name: "المركز الرئيسي", location: "المقر العام" }],
    managers: [{ id: 1, name: "أ. سالم أحمد", centerName: "المركز الرئيسي", phone: "—" }],
    circles: [{ id: 1, name: "حلقة الفرقان", centerName: "المركز الرئيسي" }],
    teachers: [{ id: 1, name: "أ. عبدالله سالم", circleName: "حلقة الفرقان" }],
    students: [{ id: 1, name: "أحمد محمد", circleName: "حلقة الفرقان" }],
    memorization: [],
    plans: [{ id: 1, targetName: "حلقة الفرقان", goal: "إتمام جزء عم وتبارك", progress: 60, deadline: "—" }],
    exams: [],
    visits: [],
    attendance: [],
    tasks: [{ id: 1, title: "متابعة الحفظ اليومي للحلقات", owner: "مدير المشروع العام", done: false }],
    announcements: [],
    library: [
      { id: 1, title: "جدول مراجعة الأجزاء الثلاثين", category: "منهج ودليل معلم", info: "مراجعة 5 صفحات يومياً لتثبيت المحفوظ" }
    ],
    trash: [],
    activityLog: []
  };

  let deferredInstallPrompt = null;
  let failedAttempts = 0;
  let lockUntil = 0;

  // دالة تجزئة أمنية SHA-256 لكلمات المرور حتى لا تُحفظ كنص مكشوف في الكود أو التخزين
  async function hashSecret(username, password) {
    const raw = `RAFIQ_V18_SALT::${String(username).trim().toLowerCase()}::${String(password)}`;
    if (window.crypto && window.crypto.subtle) {
      const enc = new TextEncoder().encode(raw);
      const buf = await window.crypto.subtle.digest("SHA-256", enc);
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return "fallback_" + (h >>> 0).toString(16);
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_DATA));
      const p = JSON.parse(raw);
      const accs = Array.isArray(p.accounts) ? p.accounts : [];
      if (!accs.some((a) => a.isOwner || a.id === MASTER_OWNER_ACCOUNT.id)) {
        accs.unshift({ ...MASTER_OWNER_ACCOUNT });
      }
      return {
        initialized: true,
        profile: { ...DEFAULT_DATA.profile, ...(p.profile || {}) },
        accounts: accs,
        centers: Array.isArray(p.centers) ? p.centers : [...DEFAULT_DATA.centers],
        managers: Array.isArray(p.managers) ? p.managers : [...DEFAULT_DATA.managers],
        circles: Array.isArray(p.circles) ? p.circles : [...DEFAULT_DATA.circles],
        teachers: Array.isArray(p.teachers) ? p.teachers : [...DEFAULT_DATA.teachers],
        students: Array.isArray(p.students) ? p.students : [...DEFAULT_DATA.students],
        memorization: Array.isArray(p.memorization) ? p.memorization : [],
        plans: Array.isArray(p.plans) ? p.plans : [...DEFAULT_DATA.plans],
        exams: Array.isArray(p.exams) ? p.exams : [],
        visits: Array.isArray(p.visits) ? p.visits : [],
        attendance: Array.isArray(p.attendance) ? p.attendance : [],
        tasks: Array.isArray(p.tasks) ? p.tasks : [...DEFAULT_DATA.tasks],
        announcements: Array.isArray(p.announcements) ? p.announcements : [],
        library: Array.isArray(p.library) ? p.library : [...DEFAULT_DATA.library],
        trash: Array.isArray(p.trash) ? p.trash : [],
        activityLog: Array.isArray(p.activityLog) ? p.activityLog : []
      };
    } catch (_e) {
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
  }

  function saveData(data) {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  }

  function logAction(data, actionText) {
    const sess = getCurrentSession();
    const actor = sess ? sess.displayName : data.profile.name;
    data.activityLog.unshift({
      id: Date.now() + Math.random(),
      action: actionText,
      actor,
      time: new Date().toLocaleString("ar-EG")
    });
    if (data.activityLog.length > 80) {
      data.activityLog = data.activityLog.slice(0, 80);
    }
  }

  function getCurrentSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      return s && s.username ? s : null;
    } catch (_e) {
      return null;
    }
  }

  function setCurrentSession(acc) {
    if (!acc) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({
        id: acc.id,
        username: acc.username,
        displayName: acc.displayName,
        role: acc.role
      }));
    }
  }

  function getBiometricLink() {
    try {
      const raw = localStorage.getItem(BIO_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.credentialId && parsed.username ? parsed : null;
    } catch (_e) {
      return null;
    }
  }

  function setBiometricLink(obj) {
    if (!obj) {
      localStorage.removeItem(BIO_KEY);
    } else {
      localStorage.setItem(BIO_KEY, JSON.stringify(obj));
    }
  }

  function bufToBase64Url(buf) {
    const bytes = new Uint8Array(buf);
    let str = "";
    for (let i = 0; i < bytes.byteLength; i++) {
      str += String.fromCharCode(bytes[i]);
    }
    return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBuf(b64url) {
    const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4 ? "=".repeat(4 - (b64.length % 4)) : "";
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }

  async function isPlatformBiometricAvailable() {
    if (!window.PublicKeyCredential || !navigator.credentials) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (_e) {
      return false;
    }
  }

  async function refreshBiometricUI() {
    const supported = await isPlatformBiometricAvailable();
    const bioLink = getBiometricLink();
    const statusEl = document.getElementById("bioStatusText");
    const loginWrap = document.getElementById("biometricLoginWrap");
    const loginHint = document.getElementById("bioLinkedAccountHint");

    if (statusEl) {
      if (!supported) {
        statusEl.textContent = "المتصفح أو الجهاز الحالي لا يدعم مستشعر البصمة عبر الويب (WebAuthn) أو أن الصفحة لا تعمل عبر HTTPS.";
      } else if (bioLink) {
        statusEl.textContent = `البصمة مفعّلة ومرتبطة على هذا الجهاز بالحساب: ${bioLink.displayName} (${bioLink.username}).`;
      } else {
        statusEl.textContent = "مستشعر البصمة مدعوم على جهازك. اضغط «تفعيل / ربط بصمة الأصبع بحسابي» لربط بصمتك.";
      }
    }

    if (loginWrap) {
      if (supported && bioLink) {
        loginWrap.classList.remove("hidden");
        if (loginHint) {
          loginHint.textContent = `البصمة مرتبطة بحساب: ${bioLink.displayName} (${bioLink.username})`;
        }
      } else {
        loginWrap.classList.add("hidden");
      }
    }
  }

  function applyCustomVisuals(profile) {
    const headerEl = document.getElementById("appHeader");
    const heroEl = document.getElementById("heroBannerCard");
    const reportEl = document.getElementById("reportPaperBox");
    const previewBox = document.getElementById("customImagesPreview");

    if (headerEl) {
      headerEl.style.backgroundImage = profile.headerBg
        ? `linear-gradient(rgba(10, 42, 22, 0.72), rgba(10, 42, 22, 0.72)), url("${profile.headerBg}")`
        : "";
    }

    if (profile.appBg) {
      document.body.style.backgroundImage = `linear-gradient(rgba(243, 246, 244, 0.82), rgba(243, 246, 244, 0.82)), url("${profile.appBg}")`;
    } else {
      document.body.style.backgroundImage = "";
    }

    if (heroEl) {
      heroEl.style.backgroundImage = profile.heroBg
        ? `linear-gradient(135deg, rgba(20, 83, 45, 0.84) 0%, rgba(22, 101, 52, 0.84) 100%), url("${profile.heroBg}")`
        : "";
    }

    if (reportEl) {
      reportEl.style.backgroundImage = profile.reportBg
        ? `linear-gradient(rgba(255, 255, 255, 0.88), rgba(255, 255, 255, 0.88)), url("${profile.reportBg}")`
        : "";
    }

    if (previewBox) {
      const cards = [
        { label: "صورة الترويسة", src: profile.headerBg },
        { label: "خلفية التطبيق", src: profile.appBg },
        { label: "خلفية التقارير", src: profile.reportBg },
        { label: "بطاقة الترحيب", src: profile.heroBg }
      ];
      previewBox.innerHTML = cards
        .map((c) => c.src
          ? `<div class="bio-panel"><div style="font-size:0.8rem; font-weight:800;">${escapeHtml(c.label)}</div><img src="${c.src}" class="thumb-preview" alt="${escapeHtml(c.label)}" /></div>`
          : `<div class="bio-panel"><div style="font-size:0.8rem; font-weight:800;">${escapeHtml(c.label)}</div><div class="sec-note">الافتراضي (بدون صورة مخصصة)</div></div>`)
        .join("");
    }
  }

  function showToast(msg, ok = true) {
    const el = document.getElementById("globalToast");
    el.textContent = msg;
    el.className = "toast " + (ok ? "ok" : "err");
    setTimeout(() => el.classList.add("hidden"), 3400);
  }

  function showLoginAlert(msg) {
    const el = document.getElementById("loginAlert");
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function clearLoginAlert() {
    document.getElementById("loginAlert").classList.add("hidden");
  }

  function showSetupAlert(msg) {
    const el = document.getElementById("setupAlert");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function clearSetupAlert() {
    const el = document.getElementById("setupAlert");
    if (el) el.classList.add("hidden");
  }

  function setTheme(dark) {
    document.body.classList.toggle("dark-mode", Boolean(dark));
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
    const btn = document.getElementById("themeToggleBtn");
    if (btn) btn.textContent = dark ? "☀️" : "🌙";
  }

  function switchView(viewName) {
    const views = [
      "dashboard", "centers", "center_managers", "circles", "teachers", "students",
      "memorization", "plans_targets", "exams", "visits_guidance", "attendance", "tasks",
      "announcements", "reports_print", "calc_604", "smart_analytics", "parent_portal",
      "digital_library", "accounts_mgmt", "trash_bin", "backup_sync", "activity_log", "settings"
    ];
    for (const v of views) {
      const sec = document.getElementById("view-" + v);
      if (sec) sec.classList.toggle("hidden", v !== viewName);
    }
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === viewName);
    });
    document.getElementById("floatingHomeBtn").classList.toggle("hidden", viewName === "dashboard");
    closeDrawer();
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openDrawer() {
    document.getElementById("sideDrawer").classList.remove("hidden");
    document.getElementById("drawerBackdrop").classList.remove("hidden");
  }

  function closeDrawer() {
    document.getElementById("sideDrawer").classList.add("hidden");
    document.getElementById("drawerBackdrop").classList.add("hidden");
  }

  function updateCalc604() {
    const start = Math.max(1, Math.min(604, parseInt(document.getElementById("calcStartPage").value, 10) || 1));
    const end = Math.max(1, Math.min(604, parseInt(document.getElementById("calcEndPage").value, 10) || 1));
    const totalPages = Math.abs(end - start) + 1;
    const juzApprox = (totalPages / 20).toFixed(2);
    const remainingFrom604 = Math.max(0, 604 - Math.max(start, end));
    document.getElementById("calcResultText").textContent =
      `عدد الصفحات المحتسبة: ${totalPages} صفحة (ما يعادل ${juzApprox} جزء تقريباً) • المتبقي حتى نهاية المصحف (604): ${remainingFrom604} صفحة.`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function summarizeItem(collection, item) {
    if (!item) return "عنصر";
    switch (collection) {
      case "centers": return `${item.name} (${item.location})`;
      case "managers": return `${item.name} — ${item.centerName}`;
      case "circles": return `${item.name} (${item.centerName})`;
      case "teachers": return `${item.name} — ${item.circleName}`;
      case "students": return `${item.name} — ${item.circleName}`;
      case "memorization": return `${item.studentName}: حفظ(${item.hifz || "—"}) / مراجعة(${item.murajaah || "—"}) / تثبيت(${item.tathbeetSard || "—"})`;
      case "plans": return `${item.targetName}: ${item.goal} (${item.progress}%)`;
      case "exams": return `${item.student}: ${item.subject} (${item.score}/100)`;
      case "visits": return `زيارة ${item.target} بواسطة ${item.visitor}`;
      case "attendance": return `${item.personName} (${item.status} - ${item.date})`;
      case "tasks": return `${item.title} (${item.owner})`;
      case "announcements": return `${item.title} (${item.audience})`;
      case "library": return `${item.title} (${item.category})`;
      case "accounts": return `حساب: ${item.displayName} (${item.username} - ${item.role})`;
      default: return item.name || item.title || "عنصر";
    }
  }

  function buildParentMessage(data, studentName, tone) {
    const studentRecs = data.memorization.filter((m) => m.studentName === studentName);
    const latest = studentRecs[0] || {};
    const totalPages = studentRecs.reduce((sum, r) => sum + (Number(r.pages) || 0), 0);

    if (tone === "إشادة وتميز") {
      return `السلام عليكم ورحمة الله وبركاته، ولي أمر الطالب المتميز (${studentName}) المحترم، نفخر بتميزه والتزامه في الحلقة وإجمالي إنجازه (${totalPages} صفحة) ضمن منظومة رفيق الحافظ - 3. بارك الله في جهودكم.`;
    }
    if (tone === "تنبيه ومتابعة") {
      return `السلام عليكم ورحمة الله وبركاته، ولي أمر الطالب (${studentName}) المحترم، نأمل منكم متابعة الطالب في البيت لزيادة التثبيت والسرد والمراجعة اليومية. آخر تثبيت مسجل: (${latest.tathbeetSard || "لم يُسجل بعد"}).`;
    }
    return `السلام عليكم ورحمة الله وبركاته، تقرير متابعة الطالب (${studentName}) في منظومة رفيق الحافظ - 3:
• خانة الحفظ: ${latest.hifz || "—"}
• خانة المراجعة: ${latest.murajaah || "—"}
• خانة التثبيت (السرد): ${latest.tathbeetSard || "—"}
• إجمالي الصفحات المنجزة: ${totalPages} صفحة.`;
  }

  function renderAll() {
    const data = loadData();
    applyCustomVisuals(data.profile);

    const sess = getCurrentSession();
    const activeAcc = sess
      ? data.accounts.find((a) => a.username.toLowerCase() === String(sess.username).toLowerCase()) || sess
      : null;

    const currentName = activeAcc ? activeAcc.displayName : data.profile.name;
    const currentRole = activeAcc ? activeAcc.role : data.profile.role;

    document.getElementById("drawerUserName").textContent = currentName;
    document.getElementById("heroWelcome").textContent = `أهلاً بك، ${currentName}`;
    document.getElementById("heroMeta").textContent = `رفيق الحافظ - 3 • ${data.profile.org} • الصفة: ${currentRole}`;

    const trashCount = data.trash.length;
    document.getElementById("trashBadge").textContent = String(trashCount);
    document.getElementById("topTrashCount").textContent = String(trashCount);

    const avatarEl = document.getElementById("heroAvatar");
    if (data.profile.avatar) {
      avatarEl.src = data.profile.avatar;
      avatarEl.classList.remove("hidden");
    } else {
      avatarEl.classList.add("hidden");
    }

    document.getElementById("countCenters").textContent = String(data.centers.length);
    document.getElementById("countCircles").textContent = String(data.circles.length);
    document.getElementById("countTeachers").textContent = String(data.teachers.length);
    document.getElementById("countStudents").textContent = String(data.students.length);

    const centerOpts = data.centers.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join("");
    document.getElementById("managerCenter").innerHTML = centerOpts;
    document.getElementById("circleCenter").innerHTML = centerOpts;

    const circleOpts = data.circles.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join("");
    document.getElementById("teacherCircle").innerHTML = circleOpts;
    document.getElementById("studentCircle").innerHTML = circleOpts;

    const studentOpts = data.students.map((s) => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join("");
    document.getElementById("memStudent").innerHTML = studentOpts;
    document.getElementById("examStudent").innerHTML = studentOpts;
    document.getElementById("parentStudentSelect").innerHTML = studentOpts;

    document.getElementById("centersTbody").innerHTML = data.centers
      .map((c, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.location)}</td><td><button type="button" class="btn btn-danger" data-del="centers:${c.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("managersTbody").innerHTML = data.managers
      .map((m, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(m.name)}</td><td>${escapeHtml(m.centerName)}</td><td>${escapeHtml(m.phone || "—")}</td><td><button type="button" class="btn btn-danger" data-del="managers:${m.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("circlesTbody").innerHTML = data.circles
      .map((c, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.centerName)}</td><td><button type="button" class="btn btn-danger" data-del="circles:${c.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("teachersTbody").innerHTML = data.teachers
      .map((t, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(t.name)}</td><td>${escapeHtml(t.circleName)}</td><td><button type="button" class="btn btn-danger" data-del="teachers:${t.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("studentsTbody").innerHTML = data.students
      .map((s, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.circleName)}</td><td><button type="button" class="btn btn-danger" data-del="students:${s.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("memTbody").innerHTML = data.memorization
      .map((m, i) => `<tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(m.studentName)}</td>
        <td>${escapeHtml(m.hifz || "—")}</td>
        <td>${escapeHtml(m.murajaah || "—")}</td>
        <td>${escapeHtml(m.tathbeetSard || "—")}</td>
        <td>${escapeHtml(String(m.pages))}</td>
        <td>${escapeHtml(m.date)}</td>
        <td><button type="button" class="btn btn-danger" data-del="memorization:${m.id}">حذف</button></td>
      </tr>`)
      .join("");

    document.getElementById("plansTbody").innerHTML = data.plans
      .map((pl, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(pl.targetName)}</td><td>${escapeHtml(pl.goal)}</td><td>${escapeHtml(String(pl.progress))}%</td><td>${escapeHtml(pl.deadline || "—")}</td><td><button type="button" class="btn btn-danger" data-del="plans:${pl.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("examsTbody").innerHTML = data.exams
      .map((ex, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(ex.student)}</td><td>${escapeHtml(ex.subject)}</td><td>${escapeHtml(String(ex.score))}</td><td>${escapeHtml(ex.notes || "—")}</td><td><button type="button" class="btn btn-danger" data-del="exams:${ex.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("visitsTbody").innerHTML = data.visits
      .map((v, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(v.target)}</td><td>${escapeHtml(v.visitor)}</td><td>${escapeHtml(v.notes)}</td><td>${escapeHtml(v.date)}</td><td><button type="button" class="btn btn-danger" data-del="visits:${v.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("attendanceTbody").innerHTML = data.attendance
      .map((a, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(a.personName)}</td><td>${escapeHtml(a.status)}</td><td>${escapeHtml(a.date)}</td><td><button type="button" class="btn btn-danger" data-del="attendance:${a.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("tasksTbody").innerHTML = data.tasks
      .map((t, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(t.title)}</td><td>${escapeHtml(t.owner)}</td><td>${t.done ? "مكتمل" : "قيد التنفيذ"}</td><td><button type="button" class="btn btn-outline" data-toggle-task="${t.id}">تبديل</button> <button type="button" class="btn btn-danger" data-del="tasks:${t.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("annTbody").innerHTML = data.announcements
      .map((an, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(an.title)}</td><td>${escapeHtml(an.audience)}</td><td>${escapeHtml(an.body)}</td><td>${escapeHtml(an.date)}</td><td><button type="button" class="btn btn-danger" data-del="announcements:${an.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("libraryTbody").innerHTML = data.library
      .map((item, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.category)}</td><td>${escapeHtml(item.info)}</td><td><button type="button" class="btn btn-danger" data-del="library:${item.id}">حذف</button></td></tr>`)
      .join("");

    document.getElementById("usersTbody").innerHTML = data.accounts
      .map((acc, i) => {
        const isActive = acc.active !== false;
        const statusLabel = isActive ? "✅ مفعل" : "⛔ موقوف";
        const controls = acc.isOwner
          ? `<span style="color:var(--muted); font-size:0.78rem;">المدير الأساسي</span>`
          : `<button type="button" class="btn btn-outline" data-toggle-acc="${escapeHtml(acc.id)}">${isActive ? "إيقاف" : "تفعيل"}</button> <button type="button" class="btn btn-danger" data-del-acc="${escapeHtml(acc.id)}">حذف للسلة</button>`;
        return `<tr><td>${i + 1}</td><td>${escapeHtml(acc.displayName)}</td><td><code>${escapeHtml(acc.username)}</code></td><td><code>•••••••• (مشفرة)</code></td><td>${escapeHtml(acc.role)}</td><td>${escapeHtml(acc.scope || "—")}</td><td>${statusLabel}</td><td>${controls}</td></tr>`;
      })
      .join("");

    document.getElementById("trashTbody").innerHTML = data.trash.length
      ? data.trash
          .map((tr, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(tr.sectionLabel)}</td><td>${escapeHtml(tr.summary)}</td><td>${escapeHtml(tr.deletedAt)}</td><td><button type="button" class="btn btn-green" style="padding:5px 10px; font-size:0.78rem;" data-restore-trash="${escapeHtml(tr.trashId)}">♻️ استرجاع</button> <button type="button" class="btn btn-danger" data-purge-trash="${escapeHtml(tr.trashId)}">حذف نهائي</button></td></tr>`)
          .join("")
      : `<tr><td colspan="5" style="text-align:center; color:var(--muted);">سلة المهملات فارغة حالياً.</td></tr>`;

    document.getElementById("activityTbody").innerHTML = data.activityLog.length
      ? data.activityLog
          .map((act, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(act.action)}</td><td>${escapeHtml(act.actor)}</td><td>${escapeHtml(act.time)}</td></tr>`)
          .join("")
      : `<tr><td colspan="4" style="text-align:center; color:var(--muted);">لا توجد عمليات مسجلة بعد.</td></tr>`;

    const totalMemPages = data.memorization.reduce((acc, item) => acc + (Number(item.pages) || 0), 0);
    document.getElementById("reportsSummaryBox").innerHTML = `
      <div class="stat-card" style="margin-bottom:0; cursor:default;"><div class="stat-left"><span class="stat-icon">✍️</span><div><div class="stat-label">صفحات الحفظ والمراجعة والتثبيت</div><div class="stat-value">${totalMemPages}</div></div></div></div>
      <div class="stat-card" style="margin-bottom:0; cursor:default;"><div class="stat-left"><span class="stat-icon">🎯</span><div><div class="stat-label">خطط الحفظ النشطة</div><div class="stat-value">${data.plans.length}</div></div></div></div>
      <div class="stat-card" style="margin-bottom:0; cursor:default;"><div class="stat-left"><span class="stat-icon">🏆</span><div><div class="stat-label">عدد الاختبارات</div><div class="stat-value">${data.exams.length}</div></div></div></div>
      <div class="stat-card" style="margin-bottom:0; cursor:default;"><div class="stat-left"><span class="stat-icon">🔐</span><div><div class="stat-label">الحسابات المعتمدة</div><div class="stat-value">${data.accounts.length}</div></div></div></div>
    `;

    const hifzCount = data.memorization.filter((m) => (m.hifz || "").trim().length > 0).length;
    const murajaahCount = data.memorization.filter((m) => (m.murajaah || "").trim().length > 0).length;
    const sardCount = data.memorization.filter((m) => (m.tathbeetSard || "").trim().length > 0).length;
    const avgPagesPerStudent = data.students.length ? (totalMemPages / data.students.length).toFixed(1) : "0.0";

    document.getElementById("analyticsCardsBox").innerHTML = `
      <div class="stat-card" style="margin-bottom:0; cursor:default;"><div class="stat-left"><span class="stat-icon">📖</span><div><div class="stat-label">مرات تسجيل الحفظ الجديد</div><div class="stat-value">${hifzCount}</div></div></div></div>
      <div class="stat-card" style="margin-bottom:0; cursor:default;"><div class="stat-left"><span class="stat-icon">🔄</span><div><div class="stat-label">مرات تسجيل المراجعة</div><div class="stat-value">${murajaahCount}</div></div></div></div>
      <div class="stat-card" style="margin-bottom:0; cursor:default;"><div class="stat-left"><span class="stat-icon">🎯</span><div><div class="stat-label">مرات تسجيل التثبيت (السرد)</div><div class="stat-value">${sardCount}</div></div></div></div>
      <div class="stat-card" style="margin-bottom:0; cursor:default;"><div class="stat-left"><span class="stat-icon">📈</span><div><div class="stat-label">متوسط الصفحات لكل طالب</div><div class="stat-value">${avgPagesPerStudent}</div></div></div></div>
    `;

    document.getElementById("analyticsTbody").innerHTML = data.students
      .map((st, idx) => {
        const recs = data.memorization.filter((m) => m.studentName === st.name);
        const pSum = recs.reduce((a, b) => a + (Number(b.pages) || 0), 0);
        let verdict = "بحاجة لمتابعة";
        if (pSum >= 20) verdict = "ممتاز ومتقن";
        else if (pSum >= 5) verdict = "جيد ومستمر";
        return `<tr><td>${idx + 1}</td><td>${escapeHtml(st.name)}</td><td>${escapeHtml(st.circleName)}</td><td>${recs.length}</td><td>${pSum}</td><td>${escapeHtml(verdict)}</td></tr>`;
      })
      .join("");

    const selectedStudent = document.getElementById("parentStudentSelect").value || (data.students[0] && data.students[0].name) || "أحمد محمد";
    const selectedTone = document.getElementById("parentToneSelect").value || "تقرير يومي شامل";
    document.getElementById("parentMsgPreview").value = buildParentMessage(data, selectedStudent, selectedTone);

    document.getElementById("profileNameInput").value = currentName;
    document.getElementById("profileRoleInput").value = currentRole;
    document.getElementById("myNewUsernameInput").value = activeAcc ? activeAcc.username : "";
    updateCalc604();
    refreshBiometricUI();
  }

  function enterApp() {
    document.getElementById("loginScreen").classList.add("hidden");
    document.getElementById("appScreen").classList.remove("hidden");
    switchView("dashboard");
  }

  function enterAuthGate() {
    document.getElementById("appScreen").classList.add("hidden");
    document.getElementById("loginScreen").classList.remove("hidden");
    document.getElementById("loginPassword").value = "";
    refreshBiometricUI();
  }

  // استيراد بطاقة الدخول المشفرة (.rafiqkey أو .json)
  function handleKeyImportFile(fileInput, isFromSetup) {
    fileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(String(reader.result || "{}"));
          if (!imported || !Array.isArray(imported.accounts) || !imported.accounts.length) {
            throw new Error("invalid_key");
          }
          const data = loadData();
          data.initialized = true;
          const nonOwnerImported = imported.accounts.filter((a) => !a.isOwner && a.username.toLowerCase() !== MASTER_OWNER_ACCOUNT.username.toLowerCase());
          const currentOwner = data.accounts.find((a) => a.isOwner || a.id === MASTER_OWNER_ACCOUNT.id) || { ...MASTER_OWNER_ACCOUNT };
          data.accounts = [currentOwner, ...nonOwnerImported];
          if (imported.profile) {
            data.profile = { ...data.profile, ...imported.profile };
          }
          if (Array.isArray(imported.centers)) data.centers = imported.centers;
          if (Array.isArray(imported.circles)) data.circles = imported.circles;
          if (Array.isArray(imported.teachers)) data.teachers = imported.teachers;
          if (Array.isArray(imported.students)) data.students = imported.students;
          saveData(data);
          enterAuthGate();
          showLoginAlert("تم استيراد بطاقة التفعيل بنجاح. أدخل الآن اسم المستخدم وكلمة المرور الممنوحة لك من المدير.");
          const alertEl = document.getElementById("loginAlert");
          alertEl.className = "toast ok";
        } catch (_err) {
          if (isFromSetup) {
            showSetupAlert("ملف التفعيل غير صالح أو تالف.");
          } else {
            showLoginAlert("ملف التفعيل غير صالح أو تالف.");
          }
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });
  }

  handleKeyImportFile(document.getElementById("loginImportKeyFile"), false);

  // تسجيل الدخول باسم المستخدم وكلمة المرور المشفرة
  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const now = Date.now();
    if (now < lockUntil) {
      const secLeft = Math.ceil((lockUntil - now) / 1000);
      showLoginAlert(`تم إيقاف المحاولات مؤقتاً لمدة ${secLeft} ثانية بسبب محاولات خاطئة متكررة.`);
      return;
    }

    const usernameInput = document.getElementById("loginUsername").value.trim().toLowerCase();
    const passwordInput = document.getElementById("loginPassword").value;

    if (!usernameInput || !passwordInput) {
      showLoginAlert("يرجى إدخال اسم المستخدم وكلمة المرور.");
      return;
    }

    const data = loadData();
    const candidateHash = await hashSecret(usernameInput, passwordInput);
    const matched = data.accounts.find(
      (a) => a.username.trim().toLowerCase() === usernameInput && a.passHash === candidateHash
    );

    if (!matched) {
      failedAttempts += 1;
      const alertEl = document.getElementById("loginAlert");
      alertEl.className = "toast err";
      if (failedAttempts >= 4) {
        lockUntil = Date.now() + 30000;
        failedAttempts = 0;
        showLoginAlert("بيانات الدخول غير صحيحة. تم الإيقاف المؤقت 30 ثانية.");
      } else {
        showLoginAlert("اسم المستخدم أو كلمة المرور غير صحيحة؛ الدخول مقتصر على الحسابات المعتمدة فقط.");
      }
      return;
    }

    if (matched.active === false) {
      const alertEl = document.getElementById("loginAlert");
      alertEl.className = "toast err";
      showLoginAlert("هذا الحساب موقوف حالياً من قبل الإدارة.");
      return;
    }

    failedAttempts = 0;
    lockUntil = 0;
    clearLoginAlert();
    setCurrentSession(matched);
    logAction(data, `تسجيل دخول (${matched.username})`);
    saveData(data);
    enterApp();
    showToast(`مرحباً بك، ${matched.displayName}`);
  });

  // تفعيل / ربط بصمة الأصبع (WebAuthn)
  document.getElementById("bindBiometricBtn").addEventListener("click", async () => {
    const supported = await isPlatformBiometricAvailable();
    if (!supported) {
      showToast("جهازك أو المتصفح لا يدعم مستشعر البصمة عبر الويب.", false);
      return;
    }
    const sess = getCurrentSession();
    if (!sess) return;

    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const userId = new TextEncoder().encode(sess.id || sess.username);

      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: "رفيق الحافظ - 3" },
          user: {
            id: userId,
            name: sess.username,
            displayName: sess.displayName
          },
          pubKeyCredParams: [
            { type: "public-key", alg: -7 },
            { type: "public-key", alg: -257 }
          ],
          authenticatorSelection: {
            authenticatorAttachment: "platform",
            userVerification: "required"
          },
          timeout: 60000
        }
      });

      if (cred && cred.rawId) {
        setBiometricLink({
          credentialId: bufToBase64Url(cred.rawId),
          username: sess.username,
          displayName: sess.displayName
        });
        const data = loadData();
        logAction(data, `ربط بصمة الأصبع بالحساب (${sess.username})`);
        saveData(data);
        refreshBiometricUI();
        showToast("تم ربط بصمة الأصبع بحسابك على هذا الجهاز بنجاح.");
      }
    } catch (_err) {
      showToast("تعذر إتمام ربط البصمة أو تم إلغاء العملية.", false);
    }
  });

  document.getElementById("unbindBiometricBtn").addEventListener("click", () => {
    setBiometricLink(null);
    refreshBiometricUI();
    showToast("تم إلغاء ربط بصمة الأصبع من هذا الجهاز.");
  });

  document.getElementById("biometricLoginBtn").addEventListener("click", async () => {
    const bioLink = getBiometricLink();
    if (!bioLink) {
      showLoginAlert("لا توجد بصمة مربوطة على هذا الجهاز.");
      return;
    }

    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);

      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [
            {
              type: "public-key",
              id: base64UrlToBuf(bioLink.credentialId)
            }
          ],
          userVerification: "required",
          timeout: 60000
        }
      });

      if (assertion) {
        const data = loadData();
        const matched = data.accounts.find(
          (a) => a.username.trim().toLowerCase() === String(bioLink.username).trim().toLowerCase()
        );
        if (!matched || matched.active === false) {
          showLoginAlert("الحساب المرتبط بالبصمة غير موجود أو موقوف.");
          return;
        }
        clearLoginAlert();
        setCurrentSession(matched);
        logAction(data, `دخول ببصمة الأصبع (${matched.username})`);
        saveData(data);
        enterApp();
        showToast(`تم التحقق بالبصمة — أهلاً بك، ${matched.displayName}`);
      }
    } catch (_err) {
      showLoginAlert("لم يتم التحقق من بصمة الأصبع. يمكنك الدخول باسم المستخدم وكلمة المرور.");
    }
  });

  // رفع وحفظ صور الترويسة وخلفية التطبيق والتقارير وبطاقة الترحيب من المعرض
  function bindImageField(inputId, fieldKey, labelText) {
    document.getElementById(inputId).addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const data = loadData();
        data.profile[fieldKey] = String(reader.result || "");
        logAction(data, `تغيير ${labelText}`);
        saveData(data);
        renderAll();
        showToast(`تم تحديث ${labelText} بنجاح.`);
      };
      reader.readAsDataURL(file);
      e.target.value = "";
    });
  }

  function bindClearImageField(btnId, fieldKey, labelText) {
    document.getElementById(btnId).addEventListener("click", () => {
      const data = loadData();
      data.profile[fieldKey] = "";
      logAction(data, `إزالة ${labelText}`);
      saveData(data);
      renderAll();
      showToast(`تمت إزالة ${labelText}.`);
    });
  }

  bindImageField("headerBgImageFile", "headerBg", "صورة الترويسة");
  bindImageField("appBgImageFile", "appBg", "خلفية التطبيق");
  bindImageField("reportBgImageFile", "reportBg", "خلفية التقارير");
  bindImageField("heroBgImageFile", "heroBg", "صورة بطاقة الترحيب");

  bindClearImageField("clearHeaderBgBtn", "headerBg", "صورة الترويسة");
  bindClearImageField("clearAppBgBtn", "appBg", "خلفية التطبيق");
  bindClearImageField("clearReportBgBtn", "reportBg", "خلفية التقارير");
  bindClearImageField("clearHeroBgBtn", "heroBg", "صورة بطاقة الترحيب");

  // إنشاء حساب جديد بكلمة مرور مشفرة
  document.getElementById("addUserForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const displayName = document.getElementById("grantDisplayName").value.trim();
    const username = document.getElementById("grantUsername").value.trim();
    const password = document.getElementById("grantPassword").value.trim();
    const role = document.getElementById("grantRole").value;
    const scope = document.getElementById("grantScope").value.trim() || "جميع المراكز";

    if (!displayName || !username || !password) return;
    if (password.length < 4) {
      showToast("اجعل كلمة المرور 4 أحرف أو أرقام فأكثر.", false);
      return;
    }

    const data = loadData();
    const exists = data.accounts.some(
      (a) => a.username.toLowerCase() === username.toLowerCase()
    );
    if (exists) {
      showToast("اسم المستخدم هذا مستخدم بالفعل؛ اختر اسماً آخر.", false);
      return;
    }

    const passHash = await hashSecret(username, password);
    data.accounts.push({
      id: "u-" + Date.now(),
      displayName,
      username,
      passHash,
      role,
      scope,
      active: true,
      isOwner: false
    });
    logAction(data, `منح حساب جديد: ${displayName} (${username} - ${role})`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast(`تم إنشاء الحساب لـ (${displayName}) باسم مستخدم (${username}). صدّر بطاقة الدخول لإرسالها له.`);
  });

  // تصدير بطاقة دخول مشفرة للمستخدمين المدعوين
  document.getElementById("exportAccessCardBtn").addEventListener("click", () => {
    const data = loadData();
    const keyPayload = {
      type: "rafiq_access_card_v18",
      exportedAt: new Date().toISOString(),
      profile: { org: data.profile.org },
      accounts: data.accounts,
      centers: data.centers,
      circles: data.circles,
      teachers: data.teachers,
      students: data.students
    };
    const blob = new Blob([JSON.stringify(keyPayload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rafiq-access-key-${new Date().toISOString().slice(0, 10)}.rafiqkey`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("تم تصدير بطاقة الدخول المشفرة. أرسلها لمن منحتهم حساباً ليستوردوها في أجهزتهم.");
  });

  document.getElementById("logoutBtn").addEventListener("click", () => {
    setCurrentSession(null);
    enterAuthGate();
  });

  document.getElementById("topHomeBtn").addEventListener("click", () => switchView("dashboard"));
  document.getElementById("floatingHomeBtn").addEventListener("click", () => switchView("dashboard"));
  document.getElementById("openDrawerBtn").addEventListener("click", openDrawer);
  document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
  document.getElementById("drawerBackdrop").addEventListener("click", closeDrawer);

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.getAttribute("data-view")));
  });

  document.querySelectorAll(".back-dash-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView("dashboard"));
  });

  document.querySelectorAll(".stat-card[data-jump]").forEach((card) => {
    card.addEventListener("click", () => {
      const target = card.getAttribute("data-jump");
      if (target) switchView(target);
    });
  });

  document.getElementById("heroAddStudentBtn").addEventListener("click", () => {
    switchView("students");
    document.getElementById("studentName").focus();
  });
  document.getElementById("heroAddMemBtn").addEventListener("click", () => {
    switchView("memorization");
    document.getElementById("memHifz").focus();
  });
  document.getElementById("heroAccountsBtn").addEventListener("click", () => switchView("accounts_mgmt"));
  document.getElementById("heroTrashBtn").addEventListener("click", () => switchView("trash_bin"));
  document.getElementById("heroBioBtn").addEventListener("click", () => switchView("settings"));
  document.getElementById("quickTrashBtn").addEventListener("click", () => switchView("trash_bin"));
  document.getElementById("quickSettingsBtn").addEventListener("click", () => switchView("settings"));
  document.getElementById("printReportBtn").addEventListener("click", () => window.print());

  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    setTheme(!document.body.classList.contains("dark-mode"));
  });

  // تنصيب التطبيق على أي هاتف
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  async function triggerMobileInstall(targetMode) {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (choice && choice.outcome === "accepted") {
        showToast("تم تثبيت «رفيق الحافظ - 3» على شاشة الجوال بنجاح.");
      }
      return;
    }

    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const ua = navigator.userAgent || "";
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    let htmlGuide = "";

    if (isStandalone) {
      htmlGuide = "<strong>التطبيق مثبت ويعمل حالياً كتطبيق مستقل على جوالك.</strong>";
    } else if (isIOS) {
      htmlGuide = `
        <strong>على هواتف آيفون وآيباد (Safari):</strong><br/>
        1. اضغط على زر المشاركة <strong>(مربع وبداخله سهم للأعلى ⬆️)</strong> أسفل المتصفح.<br/>
        2. مرّر للأسفل واختر <strong>«إضافة إلى الصفحة الرئيسية» (Add to Home Screen)</strong>.<br/>
        3. اضغط <strong>«إضافة»</strong> ليظهر التطبيق بأيقونته المستقلة على جوالك ويعمل بدون إنترنت.
      `;
    } else {
      htmlGuide = `
        <strong>على هواتف أندرويد وهواوي (Chrome / Edge / Samsung Internet):</strong><br/>
        1. افتح الرابط عبر متصفح <strong>Chrome</strong> واضغط على قائمة الخيارات <strong>(⋮ الثلاث نقاط أعلى الشاشة)</strong>.<br/>
        2. اختر <strong>«تثبيت التطبيق» (Install App)</strong> أو <strong>«الإضافة إلى الشاشة الرئيسية»</strong>.<br/>
        3. أكّد التثبيت ليتم تنصيب <strong>«رفيق الحافظ - 3»</strong> كتطبيق جوال مستقل ويعمل حتى بدون إنترنت.
      `;
    }

    if (targetMode === "setup") {
      const box = document.getElementById("setupInstallGuideBox");
      const txt = document.getElementById("setupInstallGuideText");
      if (box && txt) {
        txt.innerHTML = htmlGuide;
        box.classList.remove("hidden");
      }
    } else if (targetMode === "login") {
      const box = document.getElementById("loginInstallGuideBox");
      const txt = document.getElementById("loginInstallGuideText");
      if (box && txt) {
        txt.innerHTML = htmlGuide;
        box.classList.remove("hidden");
      }
    } else {
      const guideBox = document.getElementById("installGuideBox");
      const guideContent = document.getElementById("installGuideContent");
      if (guideBox && guideContent) {
        guideContent.innerHTML = htmlGuide;
        guideBox.classList.remove("hidden");
        guideBox.scrollIntoView({ behavior: "smooth" });
      }
    }
  }

  function updateOnlineStatusPill() {
    const pill = document.getElementById("connStatusPill");
    if (!pill) return;
    if (navigator.onLine) {
      pill.textContent = "متصل";
      pill.style.background = "#dcfce7";
      pill.style.color = "#166534";
    } else {
      pill.textContent = "يعمل دون إنترنت";
      pill.style.background = "#fef9c3";
      pill.style.color = "#854d0e";
    }
  }

  window.addEventListener("online", updateOnlineStatusPill);
  window.addEventListener("offline", updateOnlineStatusPill);
  updateOnlineStatusPill();

  const setupInstallBtn = document.getElementById("setupInstallAppBtn");
  if (setupInstallBtn) setupInstallBtn.addEventListener("click", () => triggerMobileInstall("setup"));
  const closeSetupInstallBtn = document.getElementById("closeSetupInstallGuideBtn");
  if (closeSetupInstallBtn) closeSetupInstallBtn.addEventListener("click", () => document.getElementById("setupInstallGuideBox").classList.add("hidden"));

  const loginInstallBtn = document.getElementById("loginInstallAppBtn");
  if (loginInstallBtn) loginInstallBtn.addEventListener("click", () => triggerMobileInstall("login"));
  const closeLoginInstallBtn = document.getElementById("closeLoginInstallGuideBtn");
  if (closeLoginInstallBtn) closeLoginInstallBtn.addEventListener("click", () => document.getElementById("loginInstallGuideBox").classList.add("hidden"));

  document.getElementById("installAppBtn").addEventListener("click", () => triggerMobileInstall("app"));
  document.getElementById("closeInstallGuideBtn").addEventListener("click", () => {
    document.getElementById("installGuideBox").classList.add("hidden");
  });

  // نماذج الإضافة
  document.getElementById("addCenterForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("centerName").value.trim();
    const location = document.getElementById("centerLocation").value.trim();
    if (!name || !location) return;
    const data = loadData();
    data.centers.push({ id: Date.now(), name, location });
    logAction(data, `إضافة مركز: ${name}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تمت إضافة المركز.");
  });

  document.getElementById("addManagerForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("managerName").value.trim();
    const centerName = document.getElementById("managerCenter").value || "المركز الرئيسي";
    const phone = document.getElementById("managerPhone").value.trim();
    if (!name) return;
    const data = loadData();
    data.managers.push({ id: Date.now(), name, centerName, phone });
    logAction(data, `إضافة مدير مركز: ${name}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تمت إضافة مدير المركز.");
  });

  document.getElementById("addCircleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("circleName").value.trim();
    const centerName = document.getElementById("circleCenter").value || "المركز الرئيسي";
    if (!name) return;
    const data = loadData();
    data.circles.push({ id: Date.now(), name, centerName });
    logAction(data, `إضافة حلقة: ${name}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تمت إضافة الحلقة.");
  });

  document.getElementById("addTeacherForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("teacherName").value.trim();
    const circleName = document.getElementById("teacherCircle").value || "حلقة الفرقان";
    if (!name) return;
    const data = loadData();
    data.teachers.push({ id: Date.now(), name, circleName });
    logAction(data, `إضافة معلم: ${name}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تمت إضافة المعلم.");
  });

  document.getElementById("addStudentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("studentName").value.trim();
    const circleName = document.getElementById("studentCircle").value || "حلقة الفرقان";
    if (!name) return;
    const data = loadData();
    data.students.push({ id: Date.now(), name, circleName });
    logAction(data, `إضافة طالب: ${name}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تمت إضافة الطالب.");
  });

  document.getElementById("addMemForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const studentName = document.getElementById("memStudent").value || "أحمد محمد";
    const hifz = document.getElementById("memHifz").value.trim();
    const murajaah = document.getElementById("memMurajaah").value.trim();
    const tathbeetSard = document.getElementById("memTathbeetlSard").value.trim();
    const pages = parseInt(document.getElementById("memPages").value, 10) || 0;

    if (!hifz && !murajaah && !tathbeetSard) {
      showToast("يرجى إدخال بيانات في خانة الحفظ أو المراجعة أو التثبيت (السرد).", false);
      return;
    }

    const data = loadData();
    data.memorization.unshift({
      id: Date.now(),
      studentName,
      hifz,
      murajaah,
      tathbeetSard,
      pages,
      date: new Date().toLocaleDateString("ar-EG")
    });
    logAction(data, `تسجيل متابعة للطالب ${studentName} (${pages} صفحات)`);
    saveData(data);
    e.target.reset();
    document.getElementById("memPages").value = "3";
    renderAll();
    showToast("تم تسجيل الحفظ والمراجعة والتثبيت (السرد) بنجاح.");
  });

  document.getElementById("addPlanForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const targetName = document.getElementById("planTargetName").value.trim();
    const goal = document.getElementById("planGoal").value.trim();
    const progress = Math.max(0, Math.min(100, parseInt(document.getElementById("planProgress").value, 10) || 0));
    const deadline = document.getElementById("planDeadline").value || "—";
    if (!targetName || !goal) return;
    const data = loadData();
    data.plans.unshift({ id: Date.now(), targetName, goal, progress, deadline });
    logAction(data, `إضافة خطة حفظ: ${targetName}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تمت إضافة خطة الحفظ.");
  });

  document.getElementById("addExamForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const student = document.getElementById("examStudent").value || "أحمد محمد";
    const subject = document.getElementById("examSubject").value.trim();
    const score = parseInt(document.getElementById("examScore").value, 10);
    const notes = document.getElementById("examNotes").value.trim();
    if (!subject || Number.isNaN(score)) return;
    const data = loadData();
    data.exams.unshift({ id: Date.now(), student, subject, score, notes });
    logAction(data, `تسجيل اختبار ${subject} للطالب ${student}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تم تسجيل الاختبار.");
  });

  document.getElementById("addVisitForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const target = document.getElementById("visitTarget").value.trim();
    const visitor = document.getElementById("visitVisitor").value.trim();
    const notes = document.getElementById("visitNotes").value.trim();
    if (!target || !visitor || !notes) return;
    const data = loadData();
    data.visits.unshift({
      id: Date.now(),
      target,
      visitor,
      notes,
      date: new Date().toLocaleDateString("ar-EG")
    });
    logAction(data, `تسجيل زيارة توجيهية إلى ${target}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تم تسجيل الزيارة والتوجيه.");
  });

  document.getElementById("addAttendanceForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const personName = document.getElementById("attPersonName").value.trim();
    const status = document.getElementById("attStatus").value;
    if (!personName) return;
    const data = loadData();
    data.attendance.unshift({
      id: Date.now(),
      personName,
      status,
      date: new Date().toLocaleDateString("ar-EG")
    });
    logAction(data, `تسجيل حضور (${status}): ${personName}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تم تسجيل الحضور والغياب.");
  });

  document.getElementById("addTaskForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("taskTitle").value.trim();
    const owner = document.getElementById("taskOwner").value.trim();
    if (!title || !owner) return;
    const data = loadData();
    data.tasks.unshift({ id: Date.now(), title, owner, done: false });
    logAction(data, `إضافة مهمة: ${title}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تمت إضافة المهمة / الإنجاز.");
  });

  document.getElementById("addAnnForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("annTitle").value.trim();
    const audience = document.getElementById("annAudience").value.trim();
    const body = document.getElementById("annBody").value.trim();
    if (!title || !audience || !body) return;
    const data = loadData();
    data.announcements.unshift({
      id: Date.now(),
      title,
      audience,
      body,
      date: new Date().toLocaleDateString("ar-EG")
    });
    logAction(data, `نشر تعميم: ${title}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تم نشر التعميم / الإعلان.");
  });

  document.getElementById("addResourceForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("resTitle").value.trim();
    const category = document.getElementById("resCategory").value;
    const info = document.getElementById("resUrlOrNote").value.trim();
    if (!title || !info) return;
    const data = loadData();
    data.library.unshift({ id: Date.now(), title, category, info });
    logAction(data, `إضافة مادة للمكتبة الرقمية: ${title}`);
    saveData(data);
    e.target.reset();
    renderAll();
    showToast("تمت إضافة المادة إلى المكتبة الرقمية.");
  });

  document.getElementById("generateParentMsgBtn").addEventListener("click", () => {
    const data = loadData();
    const stName = document.getElementById("parentStudentSelect").value || "أحمد محمد";
    const tone = document.getElementById("parentToneSelect").value;
    document.getElementById("parentMsgPreview").value = buildParentMessage(data, stName, tone);
    showToast("تم توليد رسالة ولي الأمر من سجلات الطالب.");
  });

  document.getElementById("parentStudentSelect").addEventListener("change", () => {
    const data = loadData();
    const stName = document.getElementById("parentStudentSelect").value;
    const tone = document.getElementById("parentToneSelect").value;
    document.getElementById("parentMsgPreview").value = buildParentMessage(data, stName, tone);
  });

  document.getElementById("parentToneSelect").addEventListener("change", () => {
    const data = loadData();
    const stName = document.getElementById("parentStudentSelect").value;
    const tone = document.getElementById("parentToneSelect").value;
    document.getElementById("parentMsgPreview").value = buildParentMessage(data, stName, tone);
  });

  document.getElementById("copyParentMsgBtn").addEventListener("click", async () => {
    const text = document.getElementById("parentMsgPreview").value;
    try {
      await navigator.clipboard.writeText(text);
      showToast("تم نسخ الرسالة إلى الحافظة.");
    } catch (_e) {
      showToast("حدد النص وانسخه مباشرة.", false);
    }
  });

  document.getElementById("restoreAllTrashBtn").addEventListener("click", () => {
    const data = loadData();
    if (!data.trash.length) {
      showToast("سلة المهملات فارغة.", false);
      return;
    }
    for (const tr of data.trash) {
      if (Array.isArray(data[tr.collection])) {
        data[tr.collection].push(tr.item);
      }
    }
    const restoredCount = data.trash.length;
    data.trash = [];
    logAction(data, `استرجاع جميع العناصر من سلة المهملات (${restoredCount})`);
    saveData(data);
    renderAll();
    showToast(`تم استرجاع (${restoredCount}) عنصر من سلة المهملات.`);
  });

  document.getElementById("emptyTrashBtn").addEventListener("click", () => {
    const data = loadData();
    if (!data.trash.length) {
      showToast("سلة المهملات فارغة بالفعل.", false);
      return;
    }
    data.trash = [];
    logAction(data, "إفراغ سلة المهملات نهائياً");
    saveData(data);
    renderAll();
    showToast("تم إفراغ سلة المهملات نهائياً.");
  });

  document.getElementById("exportBackupBtn").addEventListener("click", () => {
    const data = loadData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rafiq-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("تم تصدير النسخة الاحتياطية بنجاح.");
  });

  document.getElementById("importBackupFile").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result || "{}"));
        if (!imported || typeof imported !== "object") throw new Error("invalid");
        localStorage.setItem(DATA_KEY, JSON.stringify(imported));
        renderAll();
        showToast("تمت استعادة النسخة الاحتياطية بنجاح.");
      } catch (_err) {
        showToast("ملف النسخة الاحتياطية غير صالح.", false);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  document.getElementById("calcStartPage").addEventListener("input", updateCalc604);
  document.getElementById("calcEndPage").addEventListener("input", updateCalc604);

  document.addEventListener("click", (e) => {
    const restoreId = e.target.getAttribute("data-restore-trash");
    if (restoreId) {
      const data = loadData();
      const idx = data.trash.findIndex((t) => String(t.trashId) === restoreId);
      if (idx !== -1) {
        const entry = data.trash[idx];
        if (Array.isArray(data[entry.collection])) {
          data[entry.collection].push(entry.item);
        }
        data.trash.splice(idx, 1);
        logAction(data, `استرجاع من السلة: ${entry.summary}`);
        saveData(data);
        renderAll();
        showToast("تم استرجاع العنصر بنجاح إلى مكانه الأصلي.");
      }
      return;
    }

    const purgeId = e.target.getAttribute("data-purge-trash");
    if (purgeId) {
      const data = loadData();
      data.trash = data.trash.filter((t) => String(t.trashId) !== purgeId);
      saveData(data);
      renderAll();
      showToast("تم حذف العنصر نهائياً من السلة.");
      return;
    }

    const toggleAccId = e.target.getAttribute("data-toggle-acc");
    if (toggleAccId) {
      const data = loadData();
      const target = data.accounts.find((a) => a.id === toggleAccId);
      if (target && !target.isOwner) {
        data.accounts = data.accounts.map((a) =>
          a.id === toggleAccId ? { ...a, active: a.active === false } : a
        );
        logAction(data, `تغيير حالة تفعيل حساب (${target.username})`);
        saveData(data);
        renderAll();
        showToast("تم تحديث حالة الحساب.");
      }
      return;
    }

    const delAccId = e.target.getAttribute("data-del-acc");
    if (delAccId) {
      const data = loadData();
      const targetAcc = data.accounts.find((a) => a.id === delAccId);
      if (targetAcc && !targetAcc.isOwner) {
        data.accounts = data.accounts.filter((a) => a.id !== delAccId);
        data.trash.unshift({
          trashId: "tr-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
          collection: "accounts",
          sectionLabel: COLLECTION_LABELS.accounts,
          summary: summarizeItem("accounts", targetAcc),
          item: targetAcc,
          deletedAt: new Date().toLocaleString("ar-EG")
        });
        logAction(data, `نقل حساب إلى سلة المهملات: ${targetAcc.username}`);
        saveData(data);
        renderAll();
        showToast("تم نقل الحساب إلى سلة المهملات (يمكنك استرجاعه في أي وقت).");
      }
      return;
    }

    const toggleTaskId = e.target.getAttribute("data-toggle-task");
    if (toggleTaskId) {
      const data = loadData();
      data.tasks = data.tasks.map((t) =>
        String(t.id) === toggleTaskId ? { ...t, done: !t.done } : t
      );
      saveData(data);
      renderAll();
      showToast("تم تحديث حالة المهمة.");
      return;
    }

    const delAttr = e.target.getAttribute("data-del");
    if (!delAttr || !delAttr.includes(":")) return;
    const [collection, idStr] = delAttr.split(":");
    const allowedCols = [
      "centers", "managers", "circles", "teachers", "students",
      "memorization", "plans", "exams", "visits", "attendance", "tasks", "announcements", "library"
    ];
    if (!allowedCols.includes(collection)) return;
    const data = loadData();
    const targetItem = data[collection].find((item) => String(item.id) === idStr);
    if (!targetItem) return;

    data[collection] = data[collection].filter((item) => String(item.id) !== idStr);
    const summary = summarizeItem(collection, targetItem);
    data.trash.unshift({
      trashId: "tr-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      collection,
      sectionLabel: COLLECTION_LABELS[collection] || collection,
      summary,
      item: targetItem,
      deletedAt: new Date().toLocaleString("ar-EG")
    });
    logAction(data, `حذف إلى السلة (${COLLECTION_LABELS[collection]}): ${summary}`);
    saveData(data);
    renderAll();
    showToast("تم نقل العنصر إلى سلة المهملات (يمكنك استرجاعه من السلة).");
  });

  document.getElementById("saveProfileBtn").addEventListener("click", async () => {
    const data = loadData();
    const sess = getCurrentSession();
    const newName = document.getElementById("profileNameInput").value.trim();
    const newRole = document.getElementById("profileRoleInput").value.trim();
    const newUser = document.getElementById("myNewUsernameInput").value.trim();
    const newPass = document.getElementById("myNewPasswordInput").value;

    if (newName) data.profile.name = newName;
    if (newRole) data.profile.role = newRole;

    if (sess) {
      const idx = data.accounts.findIndex(
        (a) => a.username.toLowerCase() === String(sess.username).toLowerCase()
      );
      if (idx !== -1) {
        if (newName) data.accounts[idx].displayName = newName;
        if (newRole) data.accounts[idx].role = newRole;
        const effectiveUsername = newUser || data.accounts[idx].username;
        if (newUser && !newPass) {
          showToast("عند تغيير اسم المستخدم يرجى كتابة كلمة المرور الجديدة لتحديث التشفير.", false);
          return;
        }
        if (newUser) data.accounts[idx].username = newUser;
        if (newPass) {
          if (newPass.length < 4) {
            showToast("كلمة المرور يجب أن تكون 4 أحرف أو أرقام فأكثر.", false);
            return;
          }
          data.accounts[idx].passHash = await hashSecret(effectiveUsername, newPass);
          document.getElementById("myNewPasswordInput").value = "";
        }
        setCurrentSession(data.accounts[idx]);
      }
    }

    const file = document.getElementById("profileAvatarFile").files && document.getElementById("profileAvatarFile").files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        data.profile.avatar = String(reader.result || "");
        logAction(data, "تحديث البيانات الشخصية");
        saveData(data);
        renderAll();
        showToast("تم حفظ التعديلات.");
      };
      reader.readAsDataURL(file);
    } else {
      logAction(data, "تحديث البيانات الشخصية");
      saveData(data);
      renderAll();
      showToast("تم حفظ التعديلات.");
    }
  });

  document.getElementById("resetDemoDataBtn").addEventListener("click", () => {
    const cur = loadData();
    localStorage.removeItem(DATA_KEY);
    const fresh = loadData();
    fresh.initialized = cur.initialized;
    fresh.accounts = cur.accounts;
    fresh.profile = { ...fresh.profile, ...cur.profile };
    saveData(fresh);
    renderAll();
    showToast("تمت إعادة ضبط البيانات مع الحفاظ على الحسابات المشفرة والصور المخصصة.");
  });

  setTheme(localStorage.getItem(THEME_KEY) === "dark");

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  if (getCurrentSession() && loadData().initialized) {
    enterApp();
  } else {
    setCurrentSession(null);
    enterAuthGate();
  }
})();
