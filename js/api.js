// ============================================
// طبقة الاتصال بالـ API (تُستخدم في كل صفحات اللوحة)
// ============================================

// يحاول استخراج رسالة خطأ مفهومة من رد السيرفر
async function extractErrorMessage(response) {
  try {
    const data = await response.clone().json();
    if (typeof data === 'string') return data;
    if (data && data.message) return data.message;
    if (data && data.title) return data.title;
    if (data && data.errors) {
      const firstKey = Object.keys(data.errors)[0];
      if (firstKey) return Array.isArray(data.errors[firstKey]) ? data.errors[firstKey][0] : String(data.errors[firstKey]);
    }
  } catch (e) { /* مش JSON */ }
  try {
    const text = await response.clone().text();
    if (text) return text;
  } catch (e) { /* تجاهل */ }
  return 'حدث خطأ غير متوقع، حاول مرة أخرى.';
}

/**
 * طلب عام للـ API مع إرفاق التوكن تلقائيًا
 * @param {string} path - المسار بعد /api مثلاً '/groups'
 * @param {object} options - { method, body }
 */
async function apiRequest(path, options = {}) {
  const { method = 'GET', body } = options;
  const headers = { 'Accept': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (networkErr) {
    throw new Error('تعذر الاتصال بالسيرفر، تحقق من الإنترنت وحاول مرة أخرى.');
  }

  if (response.status === 401) {
    clearSession();
    window.location.href = 'index.html';
    throw new Error('انتهت صلاحية الجلسة، يرجى تسجيل الدخول من جديد.');
  }

  if (!response.ok) {
    const msg = await extractErrorMessage(response);
    throw new Error(msg);
  }

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }
  return response.text();
}

/**
 * تحميل ملف (اكسل) من نقطة نهاية محمية بتوكن، وحفظه مباشرة على جهاز المستخدم
 * @param {string} path - المسار بعد /api
 * @param {string} fallbackName - اسم الملف الافتراضي لو السيرفر ما رجعش اسم
 */
async function apiDownloadFile(path, fallbackName) {
  const headers = { 'Accept': '*/*' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { method: 'GET', headers });
  } catch (e) {
    throw new Error('تعذر الاتصال بالسيرفر أثناء تجهيز الملف.');
  }

  if (response.status === 401) {
    clearSession();
    window.location.href = 'index.html';
    throw new Error('انتهت صلاحية الجلسة، يرجى تسجيل الدخول من جديد.');
  }

  if (!response.ok) {
    const msg = await extractErrorMessage(response);
    throw new Error(msg);
  }

  const blob = await response.blob();
  let filename = fallbackName;
  const disposition = response.headers.get('content-disposition');
  if (disposition) {
    const utfMatch = disposition.match(/filename\*=UTF-8''([^;]+)/);
    const plainMatch = disposition.match(/filename="?([^";]+)"?/);
    if (utfMatch && utfMatch[1]) filename = decodeURIComponent(utfMatch[1]);
    else if (plainMatch && plainMatch[1]) filename = plainMatch[1];
  }

  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

// يحاول استخراج مصفوفة العناصر من أشكال ردود مختلفة للـ API
function extractArray(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  const candidates = ['items', 'data', 'students', 'groups', 'results', 'value'];
  for (const key of candidates) {
    if (Array.isArray(data[key])) return data[key];
  }
  return [];
}

function extractTotalCount(data, fallbackLength) {
  if (data && typeof data === 'object') {
    const candidates = ['totalCount', 'total', 'count', 'totalItems'];
    for (const key of candidates) {
      if (typeof data[key] === 'number') return data[key];
    }
  }
  return fallbackLength;
}
