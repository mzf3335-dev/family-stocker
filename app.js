"use strict";
/* Family Stocker frontend. Static, no build step. Talks to the Worker API
   whose base URL is set in config.js (window.FAMILY_STOCKER_API). */

const API = (window.FAMILY_STOCKER_API || "").replace(/\/$/, "");

/* ---------- Unified language dictionary: every UI string lives here. ---------- */
const STRINGS = {
  zh: {
    appTitle: "家居存貨", tagline: "一家人共用", langToggle: "English",
    setupTitle: "設定家庭密碼", setupHint: "第一次使用，請設定一個家人共用嘅密碼。之後唔可以喺 app 入面更改。",
    unlockTitle: "輸入家庭密碼", passcode: "家庭密碼", confirmPasscode: "再輸入一次",
    setupBtn: "設定並進入", unlockBtn: "進入",
    passcodeMismatch: "兩次密碼唔一致", passcodeTooShort: "密碼最少4個字元", wrongPasscode: "密碼唔啱",
    inventory: "存貨", addItem: "新增物品", editItem: "修改物品",
    searchPh: "搜尋物品…", filter: "篩選", all: "全部", nonFinished: "未完成", finished: "已完成",
    finishedBtn: "已完成", restoreBtn: "還原", editBtn: "修改", deleteBtn: "刪除",
    deleteConfirm: "確定刪除呢件物品？",
    nameZh: "中文名稱", nameEn: "英文名稱", expiry: "到期日", quantity: "數量", dateType: "日期類型", dateHint: "只打數字，自動加「-」：例如打 20271101 → 2027-11-01", expiryType: "過期日", bestBeforeType: "最佳日期 (Best Before)", expired: "已過期", pastBest: "已過最佳日期", soonExpiry: "即將過期", soonBest: "即將到最佳日期",
    saveBtn: "儲存", cancelBtn: "取消", backBtn: "返回",
    photoLabel: "影相或上傳圖片（1–2張）", takePhotoBtn: "📷 影相", uploadPhotoBtn: "🖼 上傳圖片",
    recognizeBtn: "識別", recognizing: "識別緊…",
    recognizeFail: "識別唔到，請人手入名稱同到期日。",
    recognizePartial: "識別到部分資料，請檢查同補返。",
    manualHint: "亦可以直接人手入下面資料。",
    nameRequired: "請入中文或英文名稱", expiryInvalid: "到期日要用 yyyy-MM-dd 格式",
    emptyList: "冇物品", loading: "載入緊…", loadFail: "載入失敗，請檢查網絡再試。",
    expired: "已過期", expiresToday: "今日到期", daysLeft: (n) => `仲有${n}日`,
    admin: "管理員", reminders: "提醒中心", settings: "設定", exitAdmin: "返回存貨",
    reminderWindows: "到期前幾多日提醒", aiUsage: (n) => `AI 識別：今日已用 ${n} 次（免費額度每日 10,000 neurons，香港時間朝早 8 點重置；每次識別約用幾百 neurons）`, dailyTime: "每日提醒時間",
    windowLabel: (d) => (d === 0 ? "到期當日" : `到期前${d}日`),
    noReminders: "冇即將到期嘅物品", saved: "已儲存",
    saving: "儲存緊…請等一等，唔好重複㩒", saveFail: "儲存失敗，請檢查網絡再試一次。資料仲喺度，冇唔見。",
    deleting: "刪除緊…", updating: "更新緊…",
    passcodeNote: "家庭密碼由管理員預設，唔可以喺 app 入面更改。",
  },
  en: {
    appTitle: "Family Stocker", tagline: "Shared by the whole family", langToggle: "繁體中文",
    setupTitle: "Set the family passcode", setupHint: "First time here: set a passcode the whole family shares. It cannot be changed inside the app later.",
    unlockTitle: "Enter the family passcode", passcode: "Family passcode", confirmPasscode: "Enter it again",
    setupBtn: "Set and enter", unlockBtn: "Enter",
    passcodeMismatch: "The two passcodes do not match", passcodeTooShort: "Passcode must be at least 4 characters", wrongPasscode: "Wrong passcode",
    inventory: "Inventory", addItem: "Add item", editItem: "Edit item",
    searchPh: "Search items…", filter: "Filter", all: "All", nonFinished: "Non-finished", finished: "Finished",
    finishedBtn: "Finished", restoreBtn: "Restore", editBtn: "Edit", deleteBtn: "Delete",
    deleteConfirm: "Delete this item?",
    nameZh: "Chinese name", nameEn: "English name", expiry: "Expiry date", quantity: "Quantity", dateType: "Date type", dateHint: "Type digits only, hyphens added automatically: 20271101 → 2027-11-01", expiryType: "Expiry", bestBeforeType: "Best Before", expired: "Expired", pastBest: "Past best before", soonExpiry: "Expiring soon", soonBest: "Best before soon",
    saveBtn: "Save", cancelBtn: "Cancel", backBtn: "Back",
    photoLabel: "Take or upload photos (1–2)", takePhotoBtn: "📷 Take photo", uploadPhotoBtn: "🖼 Upload image",
    recognizeBtn: "Recognize", recognizing: "Recognizing…",
    recognizeFail: "Could not recognize. Please type the name and expiry date.",
    recognizePartial: "Partly recognized. Please check and fill in the rest.",
    manualHint: "Or just type the details below.",
    nameRequired: "Enter a Chinese or English name", expiryInvalid: "Expiry date must be yyyy-MM-dd",
    emptyList: "No items", loading: "Loading…", loadFail: "Failed to load. Check your connection and retry.",
    expired: "Expired", expiresToday: "Expires today", daysLeft: (n) => `${n} days left`,
    admin: "Admin", reminders: "Reminders", settings: "Settings", exitAdmin: "Back to inventory",
    reminderWindows: "Remind me before expiry", aiUsage: (n) => `AI recognition: ${n} uses today (free quota 10,000 neurons/day, resets 08:00 HKT; each use is a few hundred neurons)`, dailyTime: "Daily reminder time",
    windowLabel: (d) => (d === 0 ? "On expiry day" : `${d} days before`),
    noReminders: "Nothing expiring soon", saved: "Saved",
    saving: "Saving… please wait, do not tap again", saveFail: "Save failed. Check your connection and try again. Your entries are still here.",
    deleting: "Deleting…", updating: "Updating…",
    passcodeNote: "The family passcode is preset by the admin and cannot be changed inside the app.",
  },
};

let lang = localStorage.getItem("fs_lang") || "zh";
const t = () => STRINGS[lang];
let token = localStorage.getItem("fs_token") || "";
let view = "inventory"; // inventory | form | admin
let items = [];
let todayStr = new Date().toISOString().slice(0, 10);
let filterMode = "nonFinished";
let filtersOpen = false;
let searchText = "";
let editing = null; // item being edited, or null for add
let photoDataUrls = [];
let formDateType = "expiry";
let formMsg = "";
let settings = null;
let reminderGroups = null;

const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Loading overlay: immediate feedback for every slow action,
   and it blocks taps so a slow save cannot be submitted twice. ---------- */
let loadingCount = 0;
function showLoading(text) {
  loadingCount += 1;
  let el = document.getElementById("loadingOverlay");
  if (!el) {
    el = document.createElement("div");
    el.id = "loadingOverlay";
    el.className = "loading-overlay";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = `<div class="loading-card"><div class="spinner"></div><div class="loading-text"></div></div>`;
    document.body.appendChild(el);
  }
  el.querySelector(".loading-text").textContent = text || t().loading;
}
function hideLoading() {
  loadingCount = Math.max(0, loadingCount - 1);
  if (loadingCount === 0) document.getElementById("loadingOverlay")?.remove();
}

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "/api/unlock") {
    token = ""; localStorage.removeItem("fs_token"); renderLock();
  }
  return { ok: res.ok, status: res.status, data };
}

function setLang(next) {
  lang = next;
  localStorage.setItem("fs_lang", lang);
  document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
  document.title = t().appTitle;
  render();
}
function langButton() {
  return `<button class="small" id="langBtn">${esc(t().langToggle)}</button>`;
}
function bindLang() {
  const b = document.getElementById("langBtn");
  if (b) b.onclick = () => setLang(lang === "zh" ? "en" : "zh");
}

function daysLeft(expiry) {
  return Math.round((Date.parse(expiry + "T00:00:00Z") - Date.parse(todayStr + "T00:00:00Z")) / 86400000);
}
function expiryBadge(item) {
  const days = daysLeft(item.expiry);
  const bb = item.date_type === "best_before";
  if (days < 0) return `<span class="badge over">${esc(bb ? t().pastBest : t().expired)}</span>`;
  if (days <= 7) return `<span class="badge soon">${esc(bb ? t().soonBest : t().soonExpiry)}</span>`;
  return bb ? `<span class="badge">Best Before</span>` : "";
}
function itemNames(item) {
  const primary = lang === "zh" ? (item.name_zh || item.name_en) : (item.name_en || item.name_zh);
  const secondary = lang === "zh" ? item.name_en : item.name_zh;
  return { primary, secondary: secondary && secondary !== primary ? secondary : "" };
}
function itemCard(item, withActions) {
  const { primary, secondary } = itemNames(item);
  const thumb = item.photos && item.photos[0]
    ? `<img class="thumb" data-thumb="${item.id}" src="${item.photos[0]}" alt="">` : "";
  return `<div class="card item${item.finished ? " finished" : ""}" data-card="${item.id}">
    <div class="item-main">
      <div class="name">${esc(primary)}</div>
      ${secondary ? `<div class="sub">${esc(secondary)}</div>` : ""}
      <div class="sub">${esc(item.expiry)} ${expiryBadge(item)} <span class="badge qty">× ${item.quantity || 1}</span></div>
      ${withActions ? `<div class="row item-actions">
        <button class="mid-btn btn-edit" data-edit="${item.id}">${esc(t().editBtn)}</button>
        <button class="mid-btn btn-del" data-del="${item.id}">${esc(t().deleteBtn)}</button>
      </div>` : ""}
    </div>
    ${thumb}
    ${withActions ? `<button class="fin-btn${item.finished ? " restore" : ""}" data-fin="${item.id}">${esc(item.finished ? t().restoreBtn : t().finishedBtn)}</button>` : ""}
  </div>`;
}

function openLightbox(images, title) {
  const old = document.getElementById("lightbox");
  if (old) old.remove();
  const box = document.createElement("div");
  box.id = "lightbox";
  box.className = "lightbox";
  box.innerHTML = `<div class="lightbox-inner">
    ${title ? `<div class="lightbox-title">${esc(title)}</div>` : ""}
    ${images.map((u) => `<img src="${u}" alt="">`).join("")}
    <button class="primary" id="lightboxClose">✕</button>
  </div>`;
  box.onclick = (e) => { if (e.target === box || e.target.id === "lightboxClose") box.remove(); };
  document.body.appendChild(box);
}

/* ---------- Lock / setup ---------- */
async function renderLock() {
  const { data } = await api("/api/status").catch(() => ({ data: {} }));
  const isSetup = !data.setup;
  $app.innerHTML = `<div class="lock">
    <div class="lang">${langButton()}</div>
    <h1>${esc(t().appTitle)}</h1>
    <p>${esc(t().tagline)}</p>
    <h2>${esc(isSetup ? t().setupTitle : t().unlockTitle)}</h2>
    ${isSetup ? `<p>${esc(t().setupHint)}</p>` : ""}
    <label>${esc(t().passcode)}</label>
    <input id="pass1" type="password" autocomplete="current-password">
    ${isSetup ? `<label>${esc(t().confirmPasscode)}</label>
    <input id="pass2" type="password" autocomplete="new-password">` : ""}
    <div class="msg error" id="lockMsg"></div>
    <button class="primary" id="lockBtn" style="width:100%">${esc(isSetup ? t().setupBtn : t().unlockBtn)}</button>
  </div>`;
  bindLang();
  document.getElementById("lockBtn").onclick = async () => {
    const msg = document.getElementById("lockMsg");
    const p1 = document.getElementById("pass1").value;
    if (p1.length < 4) { msg.textContent = t().passcodeTooShort; return; }
    if (isSetup && p1 !== document.getElementById("pass2").value) {
      msg.textContent = t().passcodeMismatch; return;
    }
    showLoading(t().loading);
    try {
      const { ok, data: d } = await api(isSetup ? "/api/setup" : "/api/unlock", {
        method: "POST", body: JSON.stringify({ passcode: p1 }),
      });
      if (!ok || !d.token) { msg.textContent = t().wrongPasscode; return; }
      token = d.token; localStorage.setItem("fs_token", token);
      view = "inventory"; await loadItems();
    } catch {
      msg.textContent = t().loadFail;
    } finally {
      hideLoading();
    }
  };
}

/* ---------- Inventory (family view) ---------- */
async function loadItems() {
  showLoading(t().loading);
  try {
    const { ok, data } = await api("/api/items");
    if (!ok) { $app.innerHTML = `<div class="empty">${esc(t().loadFail)}</div>`; return; }
    items = data.items; todayStr = data.today || todayStr;
    render();
  } catch {
    $app.innerHTML = `<div class="empty">${esc(t().loadFail)}</div>`;
  } finally {
    hideLoading();
  }
}
function visibleItems() {
  return items.filter((i) => {
    if (filterMode === "nonFinished" && i.finished) return false;
    if (filterMode === "finished" && !i.finished) return false;
    if (searchText) {
      const hay = (i.name_zh + " " + i.name_en).toLowerCase();
      if (!hay.includes(searchText.toLowerCase())) return false;
    }
    return true;
  });
}
function renderInventory() {
  const list = visibleItems();
  $app.innerHTML = `
    <header class="top"><h1>${esc(t().appTitle)}</h1>${langButton()}</header>
    <input class="search" id="search" placeholder="${esc(t().searchPh)}" value="${esc(searchText)}">
    <div class="row" style="margin-top:10px">
      <button class="small" id="filterToggle">${esc(t().filter)}</button>
    </div>
    <div class="filters${filtersOpen ? " open" : ""}">
      ${["all", "nonFinished", "finished"].map((m) =>
        `<button class="small${filterMode === m ? " active" : ""}" data-filter="${m}">${esc(t()[m])}</button>`).join("")}
    </div>
    ${list.length ? list.map((i) => itemCard(i, true)).join("") : `<div class="empty">${esc(t().emptyList)}</div>`}
    <button class="admin-entry" id="adminEntry">${esc(t().admin)}</button>
    <nav class="bottom"><div class="inner">
      <button class="btn-add" id="addBtn">${esc(t().addItem)}</button>
    </div></nav>`;
  bindLang();
  document.getElementById("search").oninput = (e) => {
    searchText = e.target.value;
    const pos = e.target.selectionStart;
    renderInventory();
    const s = document.getElementById("search");
    s.focus(); s.setSelectionRange(pos, pos);
  };
  document.getElementById("filterToggle").onclick = () => { filtersOpen = !filtersOpen; renderInventory(); };
  document.querySelectorAll("[data-filter]").forEach((b) => {
    b.onclick = () => { filterMode = b.dataset.filter; renderInventory(); };
  });
  document.querySelectorAll("[data-fin]").forEach((b) => {
    b.onclick = async () => {
      const item = items.find((i) => i.id === Number(b.dataset.fin));
      showLoading(t().updating);
      try {
        const { ok } = await api(`/api/items/${item.id}/finished`, {
          method: "POST", body: JSON.stringify({ finished: !item.finished }),
        });
        if (!ok) throw new Error("update failed");
        item.finished = !item.finished;
        renderInventory();
      } catch {
        alert(t().saveFail);
      } finally {
        hideLoading();
      }
    };
  });
  document.querySelectorAll("[data-edit]").forEach((b) => {
    b.onclick = () => { editing = items.find((i) => i.id === Number(b.dataset.edit)); photoDataUrls = [...(editing.photos || [])]; formMsg = ""; view = "form"; render(); };
  });
  document.querySelectorAll("[data-del]").forEach((b) => {
    b.onclick = async () => {
      if (!confirm(t().deleteConfirm)) return;
      showLoading(t().deleting);
      try {
        const { ok } = await api(`/api/items/${b.dataset.del}`, { method: "DELETE" });
        if (!ok) throw new Error("delete failed");
        items = items.filter((i) => i.id !== Number(b.dataset.del));
        renderInventory();
      } catch {
        alert(t().saveFail);
      } finally {
        hideLoading();
      }
    };
  });
  document.querySelectorAll("[data-card]").forEach((c) => {
    c.onclick = (e) => {
      if (e.target.closest("button")) return;
      const item = items.find((i) => i.id === Number(c.dataset.card));
      if (item && item.photos && item.photos.length) {
        const { primary } = itemNames(item);
        openLightbox(item.photos, `${primary} · ${item.expiry}`);
      }
    };
  });
  document.getElementById("addBtn").onclick = () => {
    editing = null; photoDataUrls = []; formMsg = ""; view = "form"; render();
  };
  document.getElementById("adminEntry").onclick = async () => { view = "admin"; await loadAdmin(); };
}

/* ---------- In-page camera: shoot up to 2 photos without leaving ---------- */
async function openCamera() {
  if (photoDataUrls.length >= 2) return;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" }, audio: false,
    });
  } catch {
    document.getElementById("cameraInput")?.click();
    return;
  }
  const box = document.createElement("div");
  box.className = "camera-box";
  box.innerHTML = `
    <video autoplay playsinline muted></video>
    <div class="camera-thumbs"></div>
    <div class="camera-bar">
      <button id="camClose" type="button">✕</button>
      <button id="camShoot" class="primary" type="button">📷 ${photoDataUrls.length}/2</button>
      <button id="camDone" type="button">✓</button>
    </div>`;
  document.body.appendChild(box);
  const video = box.querySelector("video");
  video.srcObject = stream;
  const thumbs = box.querySelector(".camera-thumbs");
  const shootBtn = box.querySelector("#camShoot");
  const refresh = () => {
    thumbs.innerHTML = photoDataUrls.map((u) => `<img src="${u}" alt="">`).join("");
    shootBtn.textContent = `📷 ${photoDataUrls.length}/2`;
    shootBtn.disabled = photoDataUrls.length >= 2;
  };
  refresh();
  const close = () => {
    stream.getTracks().forEach((tr) => tr.stop());
    box.remove();
    keepFormValues(); renderForm();
  };
  box.querySelector("#camClose").onclick = close;
  box.querySelector("#camDone").onclick = close;
  shootBtn.onclick = () => {
    if (photoDataUrls.length >= 2 || !video.videoWidth) return;
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    photoDataUrls.push(canvas.toDataURL("image/jpeg", 0.8));
    refresh();
    if (photoDataUrls.length >= 2) setTimeout(close, 600);
  };
}

/* ---------- Add / edit form with photo recognition ---------- */
function renderForm() {
  const v = editing || { name_zh: "", name_en: "", expiry: "", quantity: 1, date_type: "expiry" };
  $app.innerHTML = `
    <header class="top"><h1>${esc(editing ? t().editItem : t().addItem)}</h1>${langButton()}</header>
    <label>${esc(t().photoLabel)}</label>
    <div class="row">
      <button id="takePhotoBtn" class="big-btn btn-camera" type="button">${esc(t().takePhotoBtn)}</button>
      <button id="uploadPhotoBtn" class="big-btn btn-upload" type="button">${esc(t().uploadPhotoBtn)}</button>
    </div>
    <input id="cameraInput" type="file" accept="image/*" capture="environment" hidden>
    <input id="uploadInput" type="file" accept="image/*" multiple hidden>
    <div class="previews">${photoDataUrls.map((u, idx) => `<img src="${u}" alt="" data-preview="${idx}">`).join("")}</div>
    <div class="row" style="margin-top:10px">
      <button id="recognizeBtn" class="big-btn btn-recognize" ${photoDataUrls.length ? "" : "disabled"}>${esc(t().recognizeBtn)}</button>
    </div>
    <p class="msg">${esc(t().manualHint)}</p>
    <label>${esc(t().nameZh)}</label><input id="fZh" value="${esc(v.name_zh)}">
    <label>${esc(t().nameEn)}</label><input id="fEn" value="${esc(v.name_en)}">
    <label>${esc(t().quantity)}</label><input id="fQty" type="number" min="1" max="9999" step="1" value="${esc(v.quantity || 1)}">
    <label>${esc(t().dateType)}</label>
    <div class="row">
      <button type="button" class="mid-btn dtype${v.date_type !== "best_before" ? " active" : ""}" data-dtype="expiry">${esc(t().expiryType)}</button>
      <button type="button" class="mid-btn dtype${v.date_type === "best_before" ? " active" : ""}" data-dtype="best_before">${esc(t().bestBeforeType)}</button>
    </div>
    <label>${esc(t().expiry)} (yyyy-MM-dd)</label><input id="fExpiry" type="text" inputmode="numeric" placeholder="yyyy-MM-dd" value="${esc(v.expiry)}">
    <div class="msg hint">${esc(t().dateHint)}</div>
    <div class="msg error" id="formMsg">${esc(formMsg)}</div>
    <div class="row">
      <button class="big-btn btn-save" id="saveBtn">${esc(t().saveBtn)}</button>
      <button class="big-btn btn-cancel" id="cancelBtn">${esc(t().cancelBtn)}</button>
    </div>`;
  bindLang();
  const addPhotos = async (e, fromCamera) => {
    const files = [...e.target.files].slice(0, 2 - photoDataUrls.length);
    for (const f of files) photoDataUrls.push(await shrinkImage(f));
    photoDataUrls = photoDataUrls.filter(Boolean).slice(0, 2);
    keepFormValues(); renderForm();
  };
  formDateType = v.date_type === "best_before" ? "best_before" : "expiry";
  document.querySelectorAll("[data-dtype]").forEach((b) => b.onclick = () => {
    formDateType = b.dataset.dtype;
    document.querySelectorAll("[data-dtype]").forEach((x) => x.classList.toggle("active", x === b));
  });
  const expiryInput = document.getElementById("fExpiry");
  expiryInput.oninput = () => {
    const digits = expiryInput.value.replace(/\D/g, "").slice(0, 8);
    expiryInput.value = digits.length > 6 ? `${digits.slice(0,4)}-${digits.slice(4,6)}-${digits.slice(6)}`
      : digits.length > 4 ? `${digits.slice(0,4)}-${digits.slice(4)}` : digits;
  };
  document.getElementById("takePhotoBtn").onclick = () => openCamera();
  document.getElementById("uploadPhotoBtn").onclick = () => document.getElementById("uploadInput").click();
  document.getElementById("cameraInput").onchange = (e) => addPhotos(e, true);
  document.getElementById("uploadInput").onchange = (e) => addPhotos(e, false);
  document.querySelectorAll("[data-preview]").forEach((img) => {
    img.onclick = () => openLightbox([photoDataUrls[Number(img.dataset.preview)]]);
  });
  document.getElementById("recognizeBtn").onclick = async () => {
    const btn = document.getElementById("recognizeBtn");
    btn.disabled = true; btn.textContent = t().recognizing;
    showLoading(t().recognizing);
    let ok = false, data = {};
    try {
      ({ ok, data } = await api("/api/recognize", {
        method: "POST", body: JSON.stringify({ images: photoDataUrls }),
      }));
    } catch { /* handled below as recognizeFail */ }
    hideLoading();
    keepFormValues();
    if (!ok || (!data.name_zh && !data.name_en && !data.expiry)) {
      formMsg = t().recognizeFail;
    } else {
      if (data.name_zh) editing = { ...(editing || {}), name_zh: data.name_zh };
      if (data.name_en) editing = { ...(editing || {}), name_en: data.name_en };
      if (data.expiry) editing = { ...(editing || {}), expiry: data.expiry, date_type: data.date_type || "expiry" };
      formMsg = (data.name_zh || data.name_en) && data.expiry ? "" : t().recognizePartial;
    }
    renderForm();
  };
  document.getElementById("saveBtn").onclick = async () => {
    const fields = {
      name_zh: document.getElementById("fZh").value.trim(),
      name_en: document.getElementById("fEn").value.trim(),
      expiry: document.getElementById("fExpiry").value.trim(),
      quantity: parseInt(document.getElementById("fQty").value, 10) || 1,
      date_type: formDateType,
    };
    if (!fields.name_zh && !fields.name_en) { formMsg = t().nameRequired; keepFormValues(fields); renderForm(); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.expiry)) { formMsg = t().expiryInvalid; keepFormValues(fields); renderForm(); return; }
    // Feedback first, before any slow photo processing or network call.
    const saveBtn = document.getElementById("saveBtn");
    saveBtn.disabled = true;
    saveBtn.innerHTML = `<span class="spinner-inline"></span>${esc(t().saving)}`;
    document.getElementById("cancelBtn").disabled = true;
    showLoading(t().saving);
    try {
      const payload = { ...fields, photos: await Promise.all(photoDataUrls.map(toStoragePhoto)) };
      const editingId = editing && editing.id ? editing.id : null;
      const { ok, data } = editingId
        ? await api(`/api/items/${editingId}`, { method: "PUT", body: JSON.stringify(payload) })
        : await api("/api/items", { method: "POST", body: JSON.stringify(payload) });
      if (!ok) throw new Error("save failed");
      // Update the list locally instead of re-downloading every item + photo.
      const savedItem = { ...fields, id: editingId || data.id, finished: editing ? !!editing.finished : false, photos: payload.photos };
      items = editingId
        ? items.map((i) => (i.id === editingId ? { ...i, ...savedItem } : i))
        : [...items, savedItem];
      items.sort((a, b) => a.expiry.localeCompare(b.expiry) || a.id - b.id);
      view = "inventory"; editing = null; formMsg = "";
      renderInventory();
    } catch {
      formMsg = t().saveFail;
      keepFormValues(fields);
      renderForm();
    } finally {
      hideLoading();
    }
  };
  document.getElementById("cancelBtn").onclick = () => { view = "inventory"; editing = null; render(); };
}
function keepFormValues(payload) {
  const zh = document.getElementById("fZh");
  if (!zh && !payload) return;
  editing = {
    ...(editing || {}),
    name_zh: payload ? payload.name_zh : zh.value,
    name_en: payload ? payload.name_en : document.getElementById("fEn").value,
    expiry: payload ? payload.expiry : document.getElementById("fExpiry").value,
    quantity: payload ? payload.quantity : (document.getElementById("fQty")?.value || 1),
    date_type: payload ? payload.date_type : formDateType,
  };
}
// Stored copy: max 900px, quality 0.75 (~40-55KB) — clear enlarged, light on data.
// Recognition uses the 1280px copy so expiry text stays readable.
function toStoragePhoto(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      if (scale >= 1 && dataUrl.length < 90000) return resolve(dataUrl);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.75));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
function shrinkImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => resolve("");
    img.src = URL.createObjectURL(file);
  });
}

/* ---------- Admin: reminders + settings (no extra password) ---------- */
async function loadAdmin() {
  showLoading(t().loading);
  try {
    const [s, r] = await Promise.all([api("/api/settings"), api("/api/reminders")]);
    if (s.ok) settings = s.data;
    if (r.ok) { reminderGroups = r.data.groups; todayStr = r.data.today || todayStr; }
    render();
  } catch {
    render();
  } finally {
    hideLoading();
  }
}
function renderAdmin() {
  const groups = reminderGroups || { expired: [], byWindow: {} };
  const windows = (settings && settings.windows) || [21, 14, 7, 3, 1, 0];
  const selected = (settings && settings.reminder_days) || [7, 3, 1, 0];
  let groupsHtml = "";
  if (groups.expired && groups.expired.length) {
    groupsHtml += `<h2>${esc(t().expired)}</h2>` + groups.expired.map((i) => itemCard(i, false)).join("");
  }
  for (const w of windows) {
    const list = groups.byWindow[w];
    if (list && list.length) {
      groupsHtml += `<h2>${esc(t().windowLabel(w))}</h2>` + list.map((i) => itemCard(i, false)).join("");
    }
  }
  if (!groupsHtml) groupsHtml = `<div class="empty">${esc(t().noReminders)}</div>`;
  $app.innerHTML = `
    <header class="top"><h1>${esc(t().admin)}</h1>${langButton()}</header>
    <h2>${esc(t().reminders)}</h2>
    ${groupsHtml}
    <h2>${esc(t().settings)}</h2>
    <div class="card">
      <label>${esc(t().reminderWindows)}</label>
      <div class="checks">
        ${windows.map((w) => `<label><input type="checkbox" data-win="${w}" ${selected.includes(w) ? "checked" : ""}> ${esc(t().windowLabel(w))}</label>`).join("")}
      </div>
      <label>${esc(t().dailyTime)}</label>
      <input id="dailyTime" type="time" value="${esc((settings && settings.daily_time) || "09:00")}">
      <div class="msg" id="setMsg"></div>
      <button class="primary" id="saveSettings">${esc(t().saveBtn)}</button>
      <p class="msg">${esc(t().passcodeNote)}</p>
      <p class="msg">${settings && settings.ai_usage ? esc(t().aiUsage(settings.ai_usage.recognitions_today)) : ""}</p>
    </div>
    <nav class="bottom"><div class="inner">
      <button id="exitAdmin">${esc(t().exitAdmin)}</button>
    </div></nav>`;
  bindLang();
  document.getElementById("exitAdmin").onclick = async () => { view = "inventory"; await loadItems(); };
  document.getElementById("saveSettings").onclick = async () => {
    const days = [...document.querySelectorAll("[data-win]:checked")].map((c) => Number(c.dataset.win));
    showLoading(t().saving);
    try {
      const { ok, data } = await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify({ reminder_days: days, daily_time: document.getElementById("dailyTime").value }),
      });
      if (!ok) throw new Error("settings save failed");
      settings = data; await loadAdmin(); document.getElementById("setMsg").textContent = t().saved;
    } catch {
      document.getElementById("setMsg").textContent = t().saveFail;
    } finally {
      hideLoading();
    }
  };
}

function render() {
  if (!token) { renderLock(); return; }
  if (view === "form") renderForm();
  else if (view === "admin") renderAdmin();
  else renderInventory();
}

document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
document.title = t().appTitle;
if (token) loadItems(); else renderLock();
