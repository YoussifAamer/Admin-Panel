// ============================================
// إدارة الجلسة وتسجيل الدخول
// ============================================

const AUTH_TOKEN_KEY = 'lb_auth_token';
const AUTH_USER_KEY = 'lb_auth_username';
const AUTH_EXPIRY_KEY = 'lb_auth_expiry';

function saveSession(token, username, expiresAtUtc) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, username);
  localStorage.setItem(AUTH_EXPIRY_KEY, expiresAtUtc);
}

function getToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

function getUsername() {
  return localStorage.getItem(AUTH_USER_KEY) || '';
}

function isLoggedIn() {
  const token = getToken();
  const expiry = localStorage.getItem(AUTH_EXPIRY_KEY);
  if (!token) return false;
  if (expiry) {
    const expiryDate = new Date(expiry);
    if (!isNaN(expiryDate.getTime()) && expiryDate.getTime() <= Date.now()) {
      clearSession();
      return false;
    }
  }
  return true;
}

function clearSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  localStorage.removeItem(AUTH_EXPIRY_KEY);
}

function logout() {
  clearSession();
  window.location.href = 'index.html';
}

// يُستخدم في صفحة لوحة التحكم: يمنع الدخول بدون تسجيل دخول صالح
function requireAuth() {
  if (!isLoggedIn()) {
    window.location.href = 'index.html';
  }
}

// يُستخدم في صفحة الدخول: لو المستخدم مسجل دخول بالفعل يوديه على اللوحة
function redirectIfLoggedIn() {
  if (isLoggedIn()) {
    window.location.href = 'dashboard.html';
  }
}
