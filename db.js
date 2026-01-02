"use strict";

let db = null;

window.dbReady = new Promise((resolve, reject) => {
  const request = indexedDB.open("mediaDB", 1);

  request.onupgradeneeded = (e) => {
    const _db = e.target.result;
    if (!_db.objectStoreNames.contains("data")) {
      _db.createObjectStore("data", { keyPath: "id", autoIncrement: true });
    }
  };

  request.onsuccess = (e) => {
    db = e.target.result;
    resolve(db);
  };

  request.onerror = () => reject(request.error || new Error("DB open failed"));
});
