(function () {
  const STORAGE_KEY = "aykut_cekici_eft_bank_v1";
  const DEFAULT_BANK = {
    bankName: "Kendi Bankanız (Örn: Türkiye İş Bankası)",
    holderName: "Ad Soyad veya Şirket Unvanınız",
    iban: "TR00 0000 0000 0000 0000 0000 00"
  };

  function injectModalHtml() {
    if (document.getElementById("aykutSuperAdminBankModal")) return;

    const modalHtml = `
      <div id="aykutSuperAdminBankModal" style="display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.65);backdrop-filter:blur(4px);align-items:center;justify-content:center;padding:16px;">
        <div style="width:100%;max-width:480px;background:#ffffff;color:#0f172a;border-radius:16px;padding:20px;box-shadow:0 20px 45px rgba(0,0,0,0.25);font-family:inherit;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
            <div>
              <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#2563eb;text-transform:uppercase;">Genel Yönetici Ayarları</div>
              <h3 style="margin:2px 0 0;font-size:18px;font-weight:700;color:#0f172a;">EFT / Havale Hesap Bilgileri</h3>
            </div>
            <button type="button" onclick="closeBankSettingsModal()" style="border:none;background:#f1f5f9;color:#334155;width:32px;height:32px;border-radius:8px;cursor:pointer;font-weight:700;">✕</button>
          </div>

          <div style="display:grid;gap:12px;">
            <label style="display:grid;gap:6px;font-size:13px;font-weight:600;color:#1e293b;">
              Banka Adı
              <input id="aykutAdminBankName" type="text" placeholder="Örn: Türkiye İş Bankası" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;color:#0f172a;" />
            </label>

            <label style="display:grid;gap:6px;font-size:13px;font-weight:600;color:#1e293b;">
              Alıcı Ad Soyad / Unvan
              <input id="aykutAdminBankHolder" type="text" placeholder="Örn: Aykut Oto Tamir Bakım Çekici" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;color:#0f172a;" />
            </label>

            <label style="display:grid;gap:6px;font-size:13px;font-weight:600;color:#1e293b;">
              IBAN
              <input id="aykutAdminBankIban" type="text" placeholder="TR00 0000 0000 0000 0000 0000 00" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;color:#0f172a;text-transform:uppercase;" />
            </label>

            <div id="aykutBankSettingsMsg" style="min-height:18px;font-size:13px;font-weight:500;color:#0369a1;"></div>

            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
              <button type="button" onclick="closeBankSettingsModal()" style="padding:10px 14px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-weight:600;cursor:pointer;">Kapat</button>
              <button type="button" onclick="saveAykutBankSettings()" style="padding:10px 16px;border-radius:10px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">Kaydet ve Güncelle</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML("beforeend", modalHtml);
  }

  function resolveDbBaseUrl() {
    if (typeof window.DB_URL === "string" && window.DB_URL.trim()) {
      return window.DB_URL.trim().replace(/\/+$/, "");
    }
    if (typeof window.FIREBASE_DB_URL === "string" && window.FIREBASE_DB_URL.trim()) {
      return window.FIREBASE_DB_URL.trim().replace(/\/+$/, "");
    }
    return "https://aykut-oto-cekici-default-rtdb.firebaseio.com";
  }

  function resolveAuthToken() {
    if (typeof window.getAuthToken === "function") {
      try { return window.getAuthToken() || ""; } catch (_) {}
    }
    if (typeof window.currentIdToken === "string" && window.currentIdToken) {
      return window.currentIdToken;
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("firebase:authUser:")) {
          const parsed = JSON.parse(localStorage.getItem(k) || "{}");
          if (parsed?.stsTokenManager?.accessToken) {
            return parsed.stsTokenManager.accessToken;
          }
        }
      }
    } catch (_) {}
    return "";
  }

  function getBankEndpoint() {
    const base = resolveDbBaseUrl();
    const token = resolveAuthToken();
    const path = `${base}/aykut_cekici_system_settings_v1/bankTransfer.json`;
    return token ? `${path}?auth=${encodeURIComponent(token)}` : path;
  }

  function sanitizeSettings(raw) {
    return {
      bankName: String(raw?.bankName || DEFAULT_BANK.bankName).trim(),
      holderName: String(raw?.holderName || DEFAULT_BANK.holderName).trim(),
      iban: String(raw?.iban || DEFAULT_BANK.iban).trim().toUpperCase()
    };
  }

  function applySettingsToDom(raw) {
    const data = sanitizeSettings(raw);

    const bankInput = document.getElementById("aykutAdminBankName");
    const holderInput = document.getElementById("aykutAdminBankHolder");
    const ibanInput = document.getElementById("aykutAdminBankIban");
    if (bankInput && document.activeElement !== bankInput) bankInput.value = data.bankName;
    if (holderInput && document.activeElement !== holderInput) holderInput.value = data.holderName;
    if (ibanInput && document.activeElement !== ibanInput) ibanInput.value = data.iban;

    const candidates = Array.from(document.querySelectorAll("div, p, li, tr, section"))
      .filter((el) => {
        if (!el.textContent || el.children.length > 6) return false;
        const t = el.textContent;
        return (
          (t.includes("Banka:") || t.includes("Alıcı Ad Soyad / Unvan:") || t.includes("IBAN:")) &&
          !el.closest("#aykutSuperAdminBankModal")
        );
      });

    candidates.forEach((el) => {
      if (el.textContent.includes("Banka:")) {
        el.innerHTML = el.innerHTML.replace(/(Banka:\s*(?:<\/[^>]+>\s*)?)([^<\n]+)/i, (_, prefix) => `${prefix}${data.bankName}`);
      }
      if (el.textContent.includes("Alıcı Ad Soyad / Unvan:")) {
        el.innerHTML = el.innerHTML.replace(/(Alıcı Ad Soyad \/ Unvan:\s*(?:<\/[^>]+>\s*)?)([^<\n]+)/i, (_, prefix) => `${prefix}${data.holderName}`);
      }
      if (el.textContent.includes("IBAN:")) {
        el.innerHTML = el.innerHTML.replace(/(IBAN:\s*(?:<\/[^>]+>\s*)?)([^<\n]+)/i, (_, prefix) => `${prefix}${data.iban}`);
      }
    });
  }

  function injectAdminTriggerButton() {
    if (document.getElementById("aykutOpenBankSettingsBtn")) return;

    const pageText = (document.body?.innerText || "").toLowerCase();
    const isAdminContext =
      pageText.includes("genel yönetici") ||
      pageText.includes("süper admin") ||
      pageText.includes("super admin") ||
      pageText.includes("eft / havale ile ödeme");

    if (!isAdminContext) return;

    const btn = document.createElement("button");
    btn.id = "aykutOpenBankSettingsBtn";
    btn.type = "button";
    btn.textContent = "IBAN / Havale Ayarla";
    btn.style.cssText =
      "position:fixed;bottom:18px;right:18px;z-index:9990;padding:10px 14px;border-radius:12px;border:none;background:#0f172a;color:#ffffff;font-weight:700;font-size:13px;box-shadow:0 10px 25px rgba(15,23,42,0.25);cursor:pointer;";
    btn.onclick = window.openBankSettingsModal;
    document.body.appendChild(btn);
  }

  window.openBankSettingsModal = function () {
    injectModalHtml();
    const modal = document.getElementById("aykutSuperAdminBankModal");
    if (!modal) return;
    try {
      const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      applySettingsToDom(cached || DEFAULT_BANK);
    } catch (_) {
      applySettingsToDom(DEFAULT_BANK);
    }
    const msg = document.getElementById("aykutBankSettingsMsg");
    if (msg) msg.textContent = "";
    modal.style.display = "flex";
  };

  window.closeBankSettingsModal = function () {
    const modal = document.getElementById("aykutSuperAdminBankModal");
    if (modal) modal.style.display = "none";
  };

  window.saveAykutBankSettings = async function () {
    const msgEl = document.getElementById("aykutBankSettingsMsg");
    const payload = {
      bankName: (document.getElementById("aykutAdminBankName")?.value || "").trim(),
      holderName: (document.getElementById("aykutAdminBankHolder")?.value || "").trim(),
      iban: (document.getElementById("aykutAdminBankIban")?.value || "").trim().toUpperCase(),
      updatedAt: Date.now()
    };

    if (!payload.bankName || !payload.holderName || !payload.iban) {
      if (msgEl) {
        msgEl.style.color = "#dc2626";
        msgEl.textContent = "Banka adı, alıcı adı ve IBAN zorunludur.";
      }
      return;
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    applySettingsToDom(payload);

    try {
      const res = await fetch(getBankEndpoint(), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (msgEl) {
        if (res.ok) {
          msgEl.style.color = "#15803d";
          msgEl.textContent = "Kaydedildi ve veritabanıyla eşitlendi.";
        } else {
          msgEl.style.color = "#b45309";
          msgEl.textContent = "Yerelde kaydedildi; RTDB yazma izni (superAdmin) kontrol edilmeli.";
        }
      }
    } catch (_) {
      if (msgEl) {
        msgEl.style.color = "#b45309";
        msgEl.textContent = "Yerelde kaydedildi; ağ bağlantısı doğrulanmalı.";
      }
    }
  };

  async function initBankSettings() {
    injectModalHtml();
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      applySettingsToDom(cached ? JSON.parse(cached) : DEFAULT_BANK);
    } catch (_) {
      applySettingsToDom(DEFAULT_BANK);
    }

    injectAdminTriggerButton();

    try {
      const res = await fetch(getBankEndpoint());
      if (res.ok) {
        const remote = await res.json();
        if (remote && typeof remote === "object") {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remote));
          applySettingsToDom(remote);
        }
      }
    } catch (_) {}
  }

  const observer = new MutationObserver(() => {
    injectModalHtml();
    injectAdminTriggerButton();
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) applySettingsToDom(JSON.parse(cached));
    } catch (_) {}
  });

  function start() {
    initBankSettings();
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
