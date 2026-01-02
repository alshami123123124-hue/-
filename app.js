"use strict";
// =================== ثيم نهار/ليل ===================
function getSavedTheme() {
  const t = localStorage.getItem("theme");
  return (t === "light" || t === "dark") ? t : "dark";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
  updateThemeButton();
}

function updateThemeButton() {
  const btn = document.getElementById("themeToggle");
  if (!btn) return;

  const theme = document.documentElement.getAttribute("data-theme") || "dark";
  btn.textContent = (theme === "dark") ? "☀️ نهار" : "🌙 ليل";
}

function initThemeToggle() {
  // طبّق الثيم فورًا عند فتح الصفحة
  applyTheme(getSavedTheme());

  const btn = document.getElementById("themeToggle");
  if (!btn) return;

  btn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(current === "dark" ? "light" : "dark");
  });
}


let results = [];
let page = 0;
const pageSize = 30;
const selectedIds = new Set();

function $(id){ return document.getElementById(id); }
function toast(msg){
  const t = $("toast");
  if (!t) { alert(msg); return; }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

function setDbStatus(text){
  const a = $("dbStatusAdd");
  const s = $("dbStatusSearch");
  if (a) a.textContent = text;
  if (s) s.textContent = text;
}

function escapeHtml(s){
  return String(s ?? "")
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

function isoToday(){
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0,10);
}

function applyAutoDate(force = false){
  const dateInput = $("date");
  if (!dateInput) return;

  const toggle = $("autoDate");
  const on = toggle ? toggle.checked : true;

  if (on){
    dateInput.value = isoToday();
    dateInput.disabled = true;
  } else {
    dateInput.disabled = false;
    if (force && !dateInput.value) dateInput.value = isoToday();
  }
}

function confirmModal(title, text){
  return new Promise((resolve) => {
    const overlay = $("modalOverlay");
    const yes = $("modalYes");
    const no  = $("modalNo");
    const tt  = $("modalTitle");
    const tx  = $("modalText");

    if (!overlay || !yes || !no || !tt || !tx){
      resolve(confirm(text));
      return;
    }

    tt.textContent = title;
    tx.textContent = text;
    overlay.classList.add("show");

    const cleanup = (val) => {
      overlay.classList.remove("show");
      yes.onclick = null; no.onclick = null;
      overlay.onclick = null;
      resolve(val);
    };

    yes.onclick = () => cleanup(true);
    no.onclick  = () => cleanup(false);
    overlay.onclick = (e) => { if (e.target === overlay) cleanup(false); };
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  initThemeToggle();
  setDbStatus("جاري التحضير…");

  // تاريخ تلقائي في صفحة الإضافة
  applyAutoDate(true);

  // تبديل التاريخ التلقائي
  document.addEventListener("change", (e) => {
    if (e.target && e.target.id === "autoDate") applyAutoDate(true);
  });

  // مهم للجوال عند الرجوع
  window.addEventListener("pageshow", () => applyAutoDate(true));

  try{
    await window.dbReady;
    setDbStatus("الوسائل ");
  }catch{
    setDbStatus("فشل فتح قاعدة البيانات");
  }

  updateSelectedUI();
});

// =================== إضافة ===================
async function saveData(){
  try{ await window.dbReady; }catch{ return toast("فشل فتح قاعدة البيانات"); }

  const nameEl = $("personName");
  const dateEl = $("date");

  nameEl?.classList.remove("invalid");
  dateEl?.classList.remove("invalid");

  const name = (nameEl?.value || "").trim();
  const fromPlace = ($("fromPlace")?.value || "").trim();
  const toPlace   = ($("toPlace")?.value || "").trim();
  const vehicle   = ($("vehicle")?.value || "").trim();
  const load      = $("load")?.value ?? "";
  const qty       = $("qty")?.value ?? "";

  if (!name){
    nameEl?.classList.add("invalid");
    return toast("الاسم مطلوب");
  }

  applyAutoDate(true);
  const finalDate = $("date")?.value ?? "";

  if (!finalDate){
    dateEl?.classList.add("invalid");
    return toast("التاريخ مطلوب");
  }

  const tx = db.transaction("data","readwrite");
  tx.objectStore("data").add({
    name,
    fromPlace,
    toPlace,
    vehicle,
    load,
    qty,
    date: finalDate
  });

  tx.oncomplete = () => {
    toast("تم الحفظ ✅");
    if ($("personName")) $("personName").value = "";
    if ($("fromPlace")) $("fromPlace").value = "";
    if ($("toPlace")) $("toPlace").value = "";
    if ($("vehicle")) $("vehicle").value = "";
    if ($("load")) $("load").value = "";
    if ($("qty")) $("qty").value = "";
    applyAutoDate(true);
  };

  tx.onerror = () => toast("حدث خطأ أثناء الحفظ");
}

// =================== استعلام ===================
async function runSearch(){
  try{ await window.dbReady; }catch{ return toast("فشل فتح قاعدة البيانات"); }

  results = [];
  page = 0;
  selectedIds.clear();
  updateSelectedUI();

  const from = $("fromDate")?.value || "0000-01-01";
  const to   = $("toDate")?.value   || "9999-12-31";

  const fromF = ($("fromPlaceFilter")?.value || "").trim().toLowerCase();
  const toF   = ($("toPlaceFilter")?.value || "").trim().toLowerCase();
    const nameF = ($("nameFilter")?.value || "").trim().toLowerCase();

  const tx = db.transaction("data","readonly");
  tx.objectStore("data").openCursor().onsuccess = (e) => {
    const cursor = e.target.result;
    if (!cursor) return renderPage(true);

    const r = cursor.value;
    const d = r.date || "";

    const rFrom = String(r.fromPlace ?? "").toLowerCase();
const rTo   = String(r.toPlace ?? "").toLowerCase();
const rName = String(r.name ?? "").toLowerCase();   // ✅ جديد

const matchFrom = !fromF || rFrom.includes(fromF);
const matchTo   = !toF || rTo.includes(toF);
const matchName = !nameF || rName.includes(nameF);  // ✅ جديد

if (d >= from && d <= to && matchFrom && matchTo && matchName) results.push(r);
    cursor.continue();
  };
}

// =================== عرض + تحديد ===================
function updateSelectedUI(){
  const countEl = $("selectedCount");
  if (countEl) countEl.textContent = String(selectedIds.size);

  const btn = $("deleteSelectedBtn");
  if (btn) btn.disabled = selectedIds.size === 0;
}

function toggleSelect(id, checked){
  const n = Number(id);
  if (checked) selectedIds.add(n);
  else selectedIds.delete(n);
  updateSelectedUI();
  renderPage(false);
}

function toggleRowByClick(id){
  const n = Number(id);
  if (selectedIds.has(n)) selectedIds.delete(n);
  else selectedIds.add(n);
  updateSelectedUI();
  renderPage(false);
}

function renderPage(scroll){
  const container = $("results");
  if (!container) return;

  if (!results.length){
    container.innerHTML = `<div class="empty">لا توجد نتائج</div>`;
    return;
  }

  const start = page * pageSize;
  const end = start + pageSize;
  const slice = results.slice(start, end);

  let table = `
    <table>
      <thead>
        <tr>
          <th style="width:70px">تحديد</th>
          <th>الاسم</th>
          <th>من</th>
          <th>إلى</th>
          <th>الوسيلة</th>
          <th>الحمولة</th>
          <th>الكمية</th>
          <th>التاريخ</th>
        </tr>
      </thead>
      <tbody>
  `;

  slice.forEach(r => {
    const id = Number(r.id);
    const isSel = selectedIds.has(id);

    table += `
      <tr class="${isSel ? "rowSelected" : ""}" onclick="toggleRowByClick(${id})">
        <td class="center" onclick="event.stopPropagation()">
          <input type="checkbox" ${isSel ? "checked" : ""} onchange="toggleSelect(${id}, this.checked)">
        </td>
        <td>${escapeHtml(r.name ?? "")}</td>
        <td>${escapeHtml(r.fromPlace ?? "")}</td>
        <td>${escapeHtml(r.toPlace ?? "")}</td>
        <td>${escapeHtml(r.vehicle ?? "")}</td>
        <td class="center">${escapeHtml(r.load ?? "")}</td>
        <td class="center">${escapeHtml(r.qty ?? "")}</td>
        <td class="center">${escapeHtml(r.date ?? "")}</td>
      </tr>
    `;
  });

  table += `</tbody></table>`;

  container.innerHTML = `
    <div class="tableWrap">
      <div class="tableScroll">${table}</div>
    </div>
  `;

  if (scroll) container.scrollIntoView({behavior:"smooth", block:"start"});
}

function nextPage(){
  if ((page + 1) * pageSize < results.length){
    page++;
    renderPage(true);
  }
}

function prevPage(){
  if (page > 0){
    page--;
    renderPage(true);
  }
}

// =================== حذف المحدد ===================
async function deleteSelected(){
  try{ await window.dbReady; }catch{ return toast("فشل فتح قاعدة البيانات"); }
  if (selectedIds.size === 0) return;

  const ok = await confirmModal("تأكيد الحذف", `هل تريد حذف (${selectedIds.size}) سطر/سطور؟`);
  if (!ok) return;

  const ids = Array.from(selectedIds);

  const tx = db.transaction("data","readwrite");
  const store = tx.objectStore("data");
  ids.forEach(id => store.delete(id));

  tx.oncomplete = () => {
    results = results.filter(r => !selectedIds.has(Number(r.id)));
    selectedIds.clear();
    updateSelectedUI();
    if (page > 0 && page * pageSize >= results.length) page--;
    renderPage(true);
    toast("تم الحذف ✅");
  };

  tx.onerror = () => toast("حدث خطأ أثناء الحذف");
}

// =================== تصدير ===================
function exportCurrent(){
  if (typeof window.exportCurrentFromApp === "function"){
    window.exportCurrentFromApp(results);
  } else {
    toast("export.js غير محمل");
  }
}
