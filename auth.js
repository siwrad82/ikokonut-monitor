// auth.js - login Firebase untuk kasir dan pemantau
(function () {
  var API_KEY = "AIzaSyDdlkUtFGSzlTtpk6LHK4kk0624Rh4lkHQ";
  var DB_URL = "https://ikokonut-default-rtdb.asia-southeast1.firebasedatabase.app";
  var KUNCI_REFRESH = "ikokonut_refresh_token";

  var idToken = null;
  var idTokenBerakhir = 0;

  function sudahLogin() {
    return !!localStorage.getItem(KUNCI_REFRESH);
  }

  async function loginEmail(email, password) {
    var res = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + API_KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: password, returnSecureToken: true })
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
    var refresh = localStorage.getItem(KUNCI_REFRESH);
    if (!refresh) return null;
    var res = await fetch("https://securetoken.googleapis.com/v1/token?key=" + API_KEY, {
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

  function buatFormLogin() {
    var kotak = document.createElement("div");
    kotak.id = "login-cloud";
    kotak.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:999;";
    kotak.innerHTML =
      '<div style="background:white;border-radius:12px;padding:20px;width:85%;max-width:320px;font-family:Arial,sans-serif;text-align:center;">' +
        '<h3 style="color:#2e7d32;margin-top:0;">Login Cloud</h3>' +
        '<p style="font-size:13px;color:#555;">Masukkan email dan password akun pemilik. Cukup sekali di HP ini.</p>' +
        '<input id="lc-email" type="email" placeholder="Email" style="width:100%;padding:10px;margin:6px 0;box-sizing:border-box;font-size:15px;">' +
        '<input id="lc-password" type="password" placeholder="Password" style="width:100%;padding:10px;margin:6px 0;box-sizing:border-box;font-size:15px;">' +
        '<button id="lc-tombol" style="width:100%;padding:12px;font-size:16px;background:#1e88e5;color:white;border:none;border-radius:8px;">Masuk</button>' +
        '<p id="lc-pesan" style="color:#e53935;font-size:14px;min-height:20px;"></p>' +
      '</div>';
    document.body.appendChild(kotak);

    document.getElementById("lc-tombol").onclick = async function () {
      var email = document.getElementById("lc-email").value.trim();
      var password = document.getElementById("lc-password").value;
      var pesan = document.getElementById("lc-pesan");
      pesan.textContent = "Memproses...";
      try {
        await loginEmail(email, password);
        kotak.style.display = "none";
      } catch (e) {
        pesan.textContent = "Gagal login: " + e.message;
      }
    };
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!sudahLogin()) {
      setTimeout(buatFormLogin, 2500);
    }
  });

  window.getIdToken = getIdToken;
  window.sudahLogin = sudahLogin;

  // Mengirim satu transaksi ke cloud dengan token login
  window.kirimKeFirebase = async function (transaksi) {
    try {
      var token = await getIdToken();
      if (!token) return;
      await fetch(DB_URL + "/transaksi.json?auth=" + token, {
        method: "POST",
        body: JSON.stringify(transaksi)
      });
    } catch (e) {}
  };
})();
