"use strict";

function toRows(records) {
  return records.map(r => ({
    "الاسم": r.name ?? "",
    "الوسيلة": r.vehicle ?? "",
    "الحمول": r.load ?? "",
    "الكمية": r.qty ?? "",
    "من": r.fromPlace ?? "",
    "إلى": r.toPlace ?? "",
    "التاريخ": r.date ?? ""
  }));
}

function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function exportCSV(records, filename = "إدارة_الوسائل.csv") {
  const rows = toRows(records);
  if (!rows.length) return alert("لا توجد بيانات للتصدير");

  const headers = Object.keys(rows[0]);

  const esc = (v) => {
    const s = String(v ?? "");
    if (s.includes('"') || s.includes(",") || s.includes("\n")) {
      return `"${s.replaceAll('"', '""')}"`;
    }
    return s;
  };

  const lines = [];
  lines.push(headers.map(esc).join(","));
  rows.forEach(row => lines.push(headers.map(h => esc(row[h])).join(",")));

  const csv = "\uFEFF" + lines.join("\n"); // BOM لدعم العربية
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), filename);
}

function exportXLSX(records, filename = "إدارة_الوسائل.xlsx") {
  if (typeof XLSX === "undefined") {
    alert("مكتبة XLSX غير موجودة. ضع xlsx.full.min.js بجانب الملفات ثم فعّل السطر في search.html");
    return;
  }
  const rows = toRows(records);
  if (!rows.length) return alert("لا توجد بيانات للتصدير");

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "كشف البيانات");
  XLSX.writeFile(wb, filename);
}

function exportCurrentFromApp(records) {
  if (typeof XLSX !== "undefined") exportXLSX(records);
  else exportCSV(records);
}

window.exportCurrentFromApp = exportCurrentFromApp;
