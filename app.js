(function () {
  const cfg = window.MQLWBH_CONFIG || {};
  const BOOKINGS_KEY = "mqlwbh_nshama_bookings_v1";
  const ADMIN_AUTH_KEY = "mqlwbh_nshama_admin_auth_v1";

  let hidePasswords = false;

  const panels = {
    1: document.getElementById("step-1"),
    2: document.getElementById("step-2"),
    3: document.getElementById("step-3"),
    adminLogin: document.getElementById("admin-login-section"),
    adminDash: document.getElementById("admin-dashboard-section")
  };

  const stepButtons = document.querySelectorAll(".step-btn");

  function hideAllPanels() {
    Object.values(panels).forEach((el) => el && el.classList.remove("active-panel"));
    stepButtons.forEach((b) => b.classList.remove("active"));
  }

  function showStep(stepNum) {
    if (window.location.hash.toLowerCase() === "#admin") {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    hideAllPanels();
    if (panels[stepNum]) {
      panels[stepNum].classList.add("active-panel");
    }
    stepButtons.forEach((b) => {
      if (Number(b.dataset.step) === Number(stepNum)) {
        b.classList.add("active");
      }
    });
  }

  function getBookings() {
    try {
      return JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveBookings(list) {
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(list));
  }

  function renderDashboard() {
    const query = (document.getElementById("admin-search").value || "").trim().toLowerCase();
    const bookings = getBookings();
    const todayStr = new Date().toISOString().slice(0, 10);

    document.getElementById("stat-total").textContent = bookings.length;
    document.getElementById("stat-today").textContent = bookings.filter(
      (b) => (b.createdAt || "").slice(0, 10) === todayStr || b.date === todayStr
    ).length;

    const uniqueDishes = new Set(bookings.map((b) => b.dish).filter(Boolean));
    document.getElementById("stat-dishes").textContent = uniqueDishes.size;

    const filtered = bookings.filter((b) => {
      if (!query) return true;
      return [b.name, b.phone, b.email, b.dish, b.date, b.slot]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(query));
    });

    const tbody = document.getElementById("admin-tbody");
    tbody.innerHTML = "";

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#9bb3a8;">لا توجد حجوزات مسجلة حتى الآن.</td></tr>`;
      return;
    }

    filtered.forEach((b, index) => {
      const tr = document.createElement("tr");
      const passDisplay = hidePasswords ? "••••••••" : (b.password || "");
      tr.innerHTML = `
        <td>${index + 1}</td>
        <td>${escapeHtml(b.name)}</td>
        <td>${escapeHtml(b.phone)}</td>
        <td>${escapeHtml(b.email)}</td>
        <td>${escapeHtml(passDisplay)}</td>
        <td>${escapeHtml(b.dish)}</td>
        <td>${escapeHtml(b.date)} (${escapeHtml(b.slot)})</td>
        <td>${escapeHtml(b.createdAtDisplay || "")}</td>
        <td><button type="button" class="del-btn" data-id="${escapeAttr(b.id)}">حذف</button></td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll(".del-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const updated = getBookings().filter((item) => String(item.id) !== String(btn.dataset.id));
        saveBookings(updated);
        renderDashboard();
      });
    });
  }

  function handleRoute() {
    const isAdminHash = window.location.hash.trim().toLowerCase() === "#admin";
    if (!isAdminHash) {
      if (panels.adminLogin && panels.adminLogin.classList.contains("active-panel")) {
        showStep(1);
      } else if (panels.adminDash && panels.adminDash.classList.contains("active-panel")) {
        showStep(1);
      }
      return;
    }

    hideAllPanels();
    if (sessionStorage.getItem(ADMIN_AUTH_KEY) === "true") {
      panels.adminDash.classList.add("active-panel");
      renderDashboard();
    } else {
      panels.adminLogin.classList.add("active-panel");
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return String(str || "").replace(/"/g, "&quot;");
  }

  // أزرار التنقل بين الخطوات
  stepButtons.forEach((btn) => {
    btn.addEventListener("click", () => showStep(btn.dataset.step));
  });
  document.getElementById("go-to-booking-btn").addEventListener("click", () => showStep(2));
  document.getElementById("back-to-step1-btn").addEventListener("click", () => showStep(1));
  document.getElementById("back-to-info-btn").addEventListener("click", () => showStep(1));
  document.getElementById("new-booking-btn").addEventListener("click", () => showStep(2));

  // إظهار وإخفاء كلمة المرور
  document.querySelectorAll(".toggle-pass").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      if (input) {
        input.type = input.type === "password" ? "text" : "password";
      }
    });
  });

  // إرسال نموذج الحجز
  document.getElementById("booking-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const now = new Date();
    const record = {
      id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      name: document.getElementById("b-name").value.trim(),
      phone: document.getElementById("b-phone").value.trim(),
      email: document.getElementById("b-email").value.trim(),
      password: document.getElementById("b-password").value,
      dish: document.getElementById("b-dish").value,
      slot: document.getElementById("b-slot").value,
      date: document.getElementById("b-date").value,
      createdAt: now.toISOString(),
      createdAtDisplay: now.toLocaleString("ar-JO")
    };

    const list = getBookings();
    list.unshift(record);
    saveBookings(list);
    e.target.reset();
    showStep(3);
  });

  // تسجيل دخول المدير بالاسم والرقم والإيميل وكلمة المرور
  document.getElementById("admin-login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const creds = cfg.adminCredentials || {};
    const nameVal = document.getElementById("adm-name").value.trim();
    const phoneVal = document.getElementById("adm-phone").value.trim();
    const emailVal = document.getElementById("adm-email").value.trim().toLowerCase();
    const passVal = document.getElementById("adm-password").value;
    const errEl = document.getElementById("admin-error");

    const ok =
      nameVal === String(creds.name || "").trim() &&
      phoneVal === String(creds.phone || "").trim() &&
      emailVal === String(creds.email || "").trim().toLowerCase() &&
      passVal === String(creds.password || "");

    if (ok) {
      errEl.textContent = "";
      sessionStorage.setItem(ADMIN_AUTH_KEY, "true");
      e.target.reset();
      handleRoute();
    } else {
      errEl.textContent = "البيانات غير صحيحة. تأكد من الاسم والرقم والإيميل وكلمة المرور.";
    }
  });

  document.getElementById("cancel-admin-btn").addEventListener("click", () => {
    showStep(1);
  });

  document.getElementById("admin-logout-btn").addEventListener("click", () => {
    sessionStorage.removeItem(ADMIN_AUTH_KEY);
    handleRoute();
  });

  document.getElementById("toggle-passwords-btn").addEventListener("click", (e) => {
    hidePasswords = !hidePasswords;
    e.target.textContent = hidePasswords ? "👁 إظهار كلمات المرور" : "🙈 إخفاء كلمات المرور";
    renderDashboard();
  });

  document.getElementById("export-csv-btn").addEventListener("click", () => {
    const bookings = getBookings();
    const headers = ["الاسم الكامل", "الرقم", "البريد الإلكتروني", "كلمة المرور", "الصنف", "الفترة", "التاريخ", "تاريخ الإدخال"];
    const rows = bookings.map((b) => [
      b.name, b.phone, b.email, b.password, b.dish, b.slot, b.date, b.createdAtDisplay
    ]);
    const csvContent = "\uFEFF" + [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mqlwbh_nshama_bookings.csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("admin-search").addEventListener("input", renderDashboard);
  window.addEventListener("hashchange", handleRoute);
  window.addEventListener("DOMContentLoaded", () => {
    if (window.location.hash.trim().toLowerCase() === "#admin") {
      handleRoute();
    } else {
      showStep(1);
    }
  });
})();
