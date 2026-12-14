(function () {
  const STORAGE_KEY = "aykut_cekici_eft_bank_v1";
  const DEFAULT_BANK = {
    bankName: "GARANTİ BANKASI",
    holderName: "CÜNEYT ÜN",
    iban: "TR53 0006 2000 5950 0006 6773 76"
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
              <input id="aykutAdminBankName" type="text" placeholder="Örn: Garanti Bankası" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;color:#0f172a;" />
            </label>

            <label style="display:grid;gap:6px;font-size:13px;font-weight:600;color:#1e293b;">
              Alıcı Ad Soyad / Unvan
              <input id="aykutAdminBankHolder" type="text" placeholder="Örn: Cüneyt Ün" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;color:#0f172a;" />
            </label>

            <label style="display:grid;gap:6px;font-size:13px;font-weight:600;color:#1e293b;">
              IBAN
              <input id="aykutAdminBankIban" type="text" placeholder="TR53 0006 2000 5950 0006 6773 76" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;color:#0f172a;text-transform:uppercase;" />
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
    return "https://aykut-oto-cekici-default-rtdb.firebaseio.com";
  }

  function resolveAuthToken() {
    if (typeof window.getAuthToken === "function") {
      try { return window.getAuthToken() || ""; } catch (_) {}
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

  function replaceLabelValueInElement(el, labelPrefix, newValue) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const txt = node.nodeValue || "";
      if (txt.includes(labelPrefix)) {
        const parts = txt.split(labelPrefix);
        const after = parts.slice(1).join(labelPrefix).trim();

        // Değer aynı satırdaki metin düğümündeyse doğrudan değiştir
        if (after.length > 0) {
          node.nodeValue = `${parts[0]}${labelPrefix} ${newValue}`;
          return true;
        }

        // Değer bir sonraki kardeş/iç düğümdeyse güncelle
        const parent = node.parentElement;
        if (parent) {
          const nextEl = parent.nextElementSibling;
          if (nextEl) {
            nextEl.textContent = newValue;
            return true;
          }
          const nextText = node.nextSibling;
          if (nextText && nextText.nodeType === Node.TEXT_NODE) {
            nextText.nodeValue = ` ${newValue}`;
            return true;
          }
        }
      }
    }
    return false;
  }

  function applySettingsToDom(raw) {
    const data = sanitizeSettings(raw);

    const bankInput = document.getElementById("aykutAdminBankName");
    const holderInput = document.getElementById("aykutAdminBankHolder");
    const ibanInput = document.getElementById("aykutAdminBankIban");
    if (bankInput && document.activeElement !== bankInput) bankInput.value = data.bankName;
    if (holderInput && document.activeElement !== holderInput) holderInput.value = data.holderName;
    if (ibanInput && document.activeElement !== ibanInput) ibanInput.value = data.iban;

    const containers = Array.from(document.querySelectorAll("div, p, li, tr, section"))
      .filter((el) => {
        if (!el.textContent || el.closest("#aykutSuperAdminBankModal")) return false;
        const t = el.textContent;
        return t.includes("EFT / HAVALE İLE ÖDEME") || (t.includes("Banka:") && t.includes("IBAN:"));
      });

    // En dar (iç) kutuyu seç
    containers.sort((a, b) => a.textContent.length - b.textContent.length);
    const targetBox = containers[0];
    if (!targetBox) return;

    replaceLabelValueInElement(targetBox, "Banka:", data.bankName);
    replaceLabelValueInElement(targetBox, "Alıcı Ad Soyad / Unvan:", data.holder
