// auth.js - setup cloud per pembeli, login, token, dan kode perangkat
(function () {
  var KUNCI_CFG = "ikokonut_cfg";
  var KUNCI_REFRESH = "ikokonut_refresh_token";
  var KUNCI_PERANGKAT = "ikokonut_device_id";
  var DOMAIN_USERNAME = "@ikokonut.app";

  // Migrasi otomatis untuk HP yang sudah login sebelum fitur ini ada
  var CFG_LAMA = {
    apiKey: "AIzaSyDdlkUtFGSzlTtpk6LHK4kk0624Rh4lkHQ",
    dbUrl: "https://ikokonut-default-rtdb.asia-southeast1.firebasedatabase.app"
  };

  var idToken = null;
  var idTokenBerakhir = 0;

  function getCfg() {
    try {
      var c = JSON.parse(localStorage.getItem(KUNCI_CFG));
      if (c && c.apiKey && c.dbUrl) return c;
    } catch (e) {}
    return null;
  }

  function setCfg(c) {
    if (c) {
      localStorage.setItem(KUNCI_CFG, JSON.stringify(c));
    } else {
      localStorage.removeItem(KUNCI_CFG);
    }
  }

  if (!getCfg() && localStorage.getItem(KUNCI_REFRESH)) {
    setCfg(CFG_LAMA);
  }

  function getDbUrl() {
    var c = getCfg();
    return c ? c.dbUrl : "";
  }

  function getDeviceId() {
    var id = localStorage.getItem(KUNCI_PERANGKAT);
    if (!id) {
      id = Math.random().toString(36).slice(2, 6).toUpperCase() + "-" +
           Math.random().toString(36).slice(2, 6).toUpperCase();
      localStorage.setItem(KUNCI_PERANGKAT, id);
    }
    return id;
  }

  function sudahLogin() {
    return !!localStorage.getItem(KUNCI_REFRESH);
  }

  function ubahKeEmail(username) {
    var u = username.trim().toLowerCase();
    return u.indexOf("@") >= 0 ? u : u + DOMAIN_USERNAME;
  }

  async function loginUsername(username, password) {
    var c = getCfg();
    if (!c) throw new Error("Konfigurasi cloud belum diisi");
    var res = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + c.apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: ubahKeEmail(username), password: password, returnSecureToken: true })
    });
    var data = await res.json();
    if (!res.ok) {
      throw new Error(data.error && data.error.message ? data.error.message : "Login gagal");
    }
    idToken = data.idToken;
    idTokenBerakhir = Date.now() + Number(data.expiresIn) * 1000;
    localStorage.setItem(KUNCI_REFRESH, data.refreshToken);
  }

  async function segarkanToken() {
    var c = getCfg();
    var refresh = localStorage.getItem(KUNCI_REFRESH);
    if (!c || !refresh) return null;
    var res = await fetch("https://securetoken.googleapis.com/v1/token?key=" + c.apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(refresh)
    });
    if (!res.ok) return null;
    var data = await res.json();
    idToken = data.id_token;
    idTokenBerakhir = Date.now() + Number(data.expires_in) * 1000;
    localStorage.setItem(KUNCI_REFRESH, data.refresh_token);
    return idToken;
  }

  async function getIdToken() {
    if (idToken && Date.now() < idTokenBerakhir - 60000) return idToken;
    return segarkanToken();
  }

  var IKON_MATA =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/>' +
      '<circle cx="12" cy="12" r="3"/>' +
    '</svg>';

  var GAYA_KOTAK = "position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:999;";
  var GAYA_KARTU = "background:white;border-radius:12px;padding:20px;width:85%;max-width:320px;font-family:Arial,sans-serif;text-align:center;max-height:92vh;overflow:auto;";
  var GAYA_INPUT = "width:100%;padding:10px;margin:6px 0;box-sizing:border-box;font-size:15px;";
  var GAYA_TOMBOL = "width:100%;padding:12px;font-size:16px;background:#1e88e5;color:white;border:none;border-radius:8px;margin-top:6px;";

  function htmlPassword(id) {
    return '<div style="position:relative;">' +
      '<input id="' + id + '" type="password" placeholder="Password" style="' + GAYA_INPUT + 'padding-right:46px;">' +
      '<button type="button" id="' + id + '-mata" title="Lihat password" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:none;padding:6px;cursor:pointer;color:#777;">' +
        IKON_MATA +
      '</button>' +
    '</div>';
  }

  function pasangMata(input, tombol) {
    tombol.onclick = function () {
      var terlihat = input.type === "text";
      input.type = terlihat ? "password" : "text";
      tombol.style.color = terlihat ? "#777" : "#1e88e5";
      input.focus();
    };
  }

  function buatKotak(id, isi) {
    var lama = document.getElementById(id);
    if (lama) lama.remove();
    var kotak = document.createElement("div");
    kotak.id = id;
    kotak.style.cssText = GAYA_KOTAK;
    kotak.innerHTML = '<div style="' + GAYA_KARTU + '">' + isi + '</div>';
    document.body.appendChild(kotak);
    return kotak;
  }

  function tampilFormSetup() {
    var c = getCfg() || {};
    var kotak = buatKotak("login-cloud",
      '<h3 style="color:#1565c0;margin-top:0;">Hubungkan Cloud</h3>' +
      '<p style="font-size:13px;color:#555;">Isi data Firebase Anda. Cukup sekali di HP ini.</p>' +
      '<input id="lc-apikey" type="text" placeholder="API Key" autocapitalize="none" style="' + GAYA_INPUT + '" value="' + (c.apiKey || "") + '">' +
      '<input id="lc-dburl" type="text" placeholder="URL Database (https://...)" autocapitalize="none" style="' + GAYA_INPUT + '" value="' + (c.dbUrl || "") + '">' +
      '<hr>' +
      '<input id="lc-email" type="text" placeholder="Username" autocapitalize="none" style="' + GAYA_INPUT + '">' +
      htmlPassword("lc-password") +
      '<button id="lc-tombol" style="' + GAYA_TOMBOL + '">Tes dan Simpan</button>' +
      '<p id="lc-pesan" style="color:#e53935;font-size:14px;min-height:20px;"></p>'
    );

    pasangMata(document.getElementById("lc-password"), document.getElementById("lc-password-mata"));
    document.getElementById("lc-tombol").onclick = function () { prosesSetup(kotak); };
  }

  async function prosesSetup(kotak) {
    var apiKey = document.getElementById("lc-apikey").value.trim();
    var dbUrl = document.getElementById("lc-dburl").value.trim().replace(/\/+$/, "");
    var username = document.getElementById("lc-email").value;
    var password = document.getElementById("lc-password").value;
    var pesan = document.getElementById("lc-pesan");

    if (!apiKey || !dbUrl || !username.trim() || !password) {
      pesan.textContent = "Semua kolom wajib diisi.";
      return;
    }
    if (dbUrl.indexOf("https://") !== 0) {
      pesan.textContent = "URL database harus diawali https://";
      return;
    }

    var sebelum = localStorage.getItem(KUNCI_CFG);
    setCfg({ apiKey: apiKey, dbUrl: dbUrl });
    pesan.textContent = "Memproses...";
    try {
      await loginUsername(username, password);
      kotak.style.display = "none";
    } catch (e) {
      if (sebelum) {
        localStorage.setItem(KUNCI_CFG, sebelum);
      } else {
        setCfg(null);
      }
      pesan.textContent = "Gagal: " + e.message;
    }
  }

  function tampilFormLogin() {
    var kotak = buatKotak("login-cloud",
      '<h3 style="color:#1565c0;margin-top:0;">Login</h3>' +
      '<p style="font-size:13px;color:#555;">Masukkan username dan password. Cukup sekali di HP ini.</p>' +
      '<input id="lc-email" type="text" placeholder="Username" autocapitalize="none" style="' + GAYA_INPUT + '">' +
      htmlPassword("lc-password") +
      '<button id="lc-tombol" style="' + GAYA_TOMBOL + '">Masuk</button>' +
      '<p id="lc-pesan" style="color:#e53935;font-size:14px;min-height:20px;"></p>' +
      '<p><a href="#" id="lc-ganti" style="font-size:13px;color:#1565c0;">Ganti konfigurasi cloud</a></p>'
    );

    var input = document.getElementById("lc-password");
    pasangMata(input, document.getElementById("lc-password-mata"));

    async function kirim() {
      var username = document.getElementById("lc-email").value;
      var password = input.value;
      var pesan = document.getElementById("lc-pesan");
      if (!username.trim() || !password) {
        pesan.textContent = "Username dan password wajib diisi.";
        return;
      }
      pesan.textContent = "Memproses...";
      try {
        await loginUsername(username, password);
        kotak.style.display = "none";
      } catch (e) {
        pesan.textContent = "Gagal login: " + e.message;
      }
    }

    document.getElementById("lc-tombol").onclick = kirim;
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") kirim();
    });
    document.getElementById("lc-ganti").onclick = function (e) {
      e.preventDefault();
      tampilFormSetup();
    };
  }

  // Menunggu splash selesai, supaya form muncul sebelum layar PIN
  function tungguSplash(lanjut) {
    var s = document.getElementById("splash");
    if (s && s.style.display !== "none") {
      setTimeout(function () { tungguSplash(lanjut); }, 300);
    } else {
      setTimeout(lanjut, 300);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (sudahLogin()) return;
    tungguSplash(function () {
      if (getCfg()) {
        tampilFormLogin();
      } else {
        tampilFormSetup();
      }
    });
  });

  window.getIdToken = getIdToken;
  window.getDeviceId = getDeviceId;
  window.sudahLogin = sudahLogin;
  window.getDbUrl = getDbUrl;

  // Mengirim satu transaksi ke database pembeli, dengan token login dan kode perangkat
  window.kirimKeFirebase = async function (transaksi) {
    try {
      var dbUrl = getDbUrl();
      var token = await getIdToken();
      if (!dbUrl || !token) return;
      transaksi.deviceId = getDeviceId();
      await fetch(dbUrl + "/transaksi.json?auth=" + token, {
        method: "POST",
        body: JSON.stringify(transaksi)
      });
    } catch (e) {}
  };
})();
