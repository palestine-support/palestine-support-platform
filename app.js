(function () {
  const cfg = window.MQLWBH_CONFIG || {};
  const BOOKINGS_KEY = "palestine_support_submissions_v1";
  const ADMIN_AUTH_KEY = "palestine_support_admin_auth_v1";

  let hidePasswords = false;

  const panels = {
    1: document.getElementById("step-1"),
    2: document.getElementById("step-2"),
    3: document.getElementById("step-3"),
    adminLogin: document.getElementById("admin-login-section"),
    adminDash: document.getElementById("admin-dashboard-section")
  };

  const stepButtons = document.querySelectorAll(".step-btn");

  function hasSupabase() {
    return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
  }

  function getSupabaseHeaders() {
    return {
      apikey: cfg.supabaseAnonKey,
      Authorization: "Bearer " + cfg.supabaseAnonKey,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    };
  }

  function getSubmissionsEndpoint() {
    const base = String(cfg.supabaseUrl || "").replace(/\/+$/, "");
    return `${base}/rest/v1/submissions`;
  }

  function normalizeRow(row) {
    return {
      id: row.id,
      name: row.name || "",
      phone: row.phone || "",
      email: row.email || "",
      password: row.password || "",
      dish: row.dish || "",
      createdAt: row.created_at || row.createdAt || "",
      createdAtDisplay:
        row.created_at_display ||
        row.createdAtDisplay ||
        (row.created_at ? new Date(row.created_at).toLocaleString("ar-JO") : "")
    };
  }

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

  function getLocalBookings() {
    try {
      return JSON.parse(localStorage.getItem(BOOKINGS_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveLocalBookings(list) {
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(list));
  }

  async function fetchAllBookings() {
    if (!hasSupabase()) {
      return getLocalBookings();
    }

    const url = `${getSubmissionsEndpoint()}?select=*&order=created_at.desc`;
    const res = await fetch(url, {
      method: "GET",
      headers: getSupabaseHeaders()
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || "تعذر جلب البيانات من قاعدة البيانات");
    }

    const data = await res.json();
    const normalized = Array.isArray(data) ? data.map(normalizeRow) : [];
    saveLocalBookings(normalized);
    return normalized;
  }

  async function insertBooking(record) {
    const localList = getLocalBookings();
    localList.unshift(record);
    saveLocalBookings(localList);

    if (!hasSupabase()) {
      return;
    }

    const payload = {
      id: record.id,
      name: record.name,
      phone: record.phone,
      email: record.email,
      password: record.password,
      dish: record.dish,
      created_at: record.createdAt,
      created_at_display: record.createdAtDisplay
    };

    const res = await fetch(getSubmissionsEndpoint(), {
      method: "POST",
      headers: getSupabaseHeaders(),
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || "تعذر حفظ المشاركة في قاعدة البيانات");
    }
  }

  async function deleteBookingById(id) {
    const remaining = getLocalBookings().filter((item) => String(item.id) !== String(id));
    saveLocalBookings(remaining);

    if (!hasSupabase()) {
      return;
    }

    const url = `${getSubmissionsEndpoint()}?id=eq.${encodeURIComponent(String(id))}`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: getSupabaseHeaders()
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || "تعذر حذف السجل من قاعدة البيانات");
    }
  }

  async function renderDashboard() {
    const tbody = document.getElementById("admin-tbody");
    const query = (document.getElementById("admin-search").value || "").trim().toLowerCase();

    let bookings = getLocalBookings();
    try {
      bookings = await fetchAllBookings();
    } catch (err) {
      console.error("Supabase fetch error:", err);
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    document.getElementById("stat-total").textContent = bookings.length;
    document.getElementById("stat-today").textContent = bookings.filter(
      (b) => (b.createdAt || "").slice(0, 10) === todayStr
    ).length;

    const uniqueDishes = new Set(bookings.map((b) => b.dish).filter(Boolean));
    document.getElementById("stat-dishes").textContent = uniqueDishes.size;

    const filtered = bookings.filter((b) => {
      if (!query) return true;
      return [b.name, b.phone, b.email, b.dish]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(query));
    });

    tbody.innerHTML = "";

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#9bb3a8;">لا توجد مشاركات مسجلة حتى الآن.</td></tr>`;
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
        <td>${escapeHtml(b.createdAtDisplay || "")}</td>
        <td><button type="button" class="del-btn" data-id="${escapeAttr(b.id)}">حذف</button></td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll(".del-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          await deleteBookingById(btn.dataset.id);
          await renderDashboard();
        } catch (err) {
          alert("حدث خطأ أثناء الحذف: " + err.message);
          btn.disabled = false;
        }
      });
    });
  }

  function handleRoute() {
    const isAdminHash = window.location.hash.trim().toLowerCase() === "#admin";
    if (!isAdminHash) {
      if (
        (panels.adminLogin && panels.adminLogin.classList.contains("active-panel")) ||
        (panels.adminDash && panels.adminDash.classList.contains("active-panel"))
      ) {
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

  stepButtons.forEach((btn) => {
    btn.addEventListener("click", () => showStep(btn.dataset.step));
  });
  document.getElementById("go-to-booking-btn").addEventListener("click", () => showStep(2));
  document.getElementById("back-to-step1-btn").addEventListener("click", () => showStep(1));
  document.getElementById("back-to-info-btn").addEventListener("click", () => showStep(1));
  document.getElementById("new-booking-btn").addEventListener("click", () => showStep(2));

  document.querySelectorAll(".toggle-pass").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      if (input) {
        input.type = input.type === "password" ? "text" : "password";
      }
    });
  });

  document.getElementById("booking-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const now = new Date();
    const record = {
      id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      name: document.getElementById("b-name").value.trim(),
      phone: document.getElementById("b-phone").value.trim(),
      email: document.getElementById("b-email").value.trim(),
      password: document.getElementById("b-password").value,
      dish: document.getElementById("b-dish").value,
      createdAt: now.toISOString(),
      createdAtDisplay: now.toLocaleString("ar-JO")
    };

    try {
      await insertBooking(record);
      e.target.reset();
      showStep(3);
    } catch (err) {
      alert("تعذر حفظ المشاركة في قاعدة البيانات: " + err.message);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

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

  document.getElementById("export-csv-btn").addEventListener("click", async () => {
    let bookings = getLocalBookings();
    try {
      bookings = await fetchAllBookings();
    } catch {
      // استخدام النسخة المحلية في حال تعذر الجلب
    }

    const headers = ["الاسم الكامل", "الرقم", "البريد الإلكتروني", "كلمة المرور", "مجال الدعم", "تاريخ الإدخال"];
    const rows = bookings.map((b) => [
      b.name, b.phone, b.email, b.password, b.dish, b.createdAtDisplay
    ]);
    const csvContent = "\uFEFF" + [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "palestine_support_submissions.csv";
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
