// ============================================
// منطق لوحة التحكم
// ============================================

requireAuth();

let allGroups = [];
let studentsPage = 1;
const studentsPageSize = 10;
let studentsTotalCount = 0;
let confirmCallback = null;

// ---------- عناصر عامة: تنبيهات ----------
function showToast(message, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove('show'), 3200);
}

function setBtnLoading(btn, loading, labelWhenIdle) {
  btn.disabled = loading;
  btn.innerHTML = loading ? '<span class="spinner"></span>' : labelWhenIdle;
}

// ---------- تنقل بين الأقسام ----------
document.querySelectorAll('.nav-item[data-section]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item[data-section]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById('section-' + btn.dataset.section).classList.add('active');
    closeSidebarMobile();
  });
});

document.getElementById('logoutBtn').addEventListener('click', logout);

// قائمة الجوال
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
document.getElementById('navToggle').addEventListener('click', () => {
  sidebar.classList.add('open');
  sidebarOverlay.classList.add('show');
});
sidebarOverlay.addEventListener('click', closeSidebarMobile);
function closeSidebarMobile() {
  sidebar.classList.remove('open');
  sidebarOverlay.classList.remove('show');
}

// ---------- مودالات عامة ----------
function openModal(id) { document.getElementById(id).classList.add('show'); }
function closeModal(id) { document.getElementById(id).classList.remove('show'); }
document.querySelectorAll('[data-close-modal]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
});
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('show'); });
});

function askConfirm(title, message, onConfirm) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  confirmCallback = onConfirm;
  openModal('confirmModal');
}
document.getElementById('confirmActionBtn').addEventListener('click', async () => {
  const btn = document.getElementById('confirmActionBtn');
  if (typeof confirmCallback === 'function') {
    setBtnLoading(btn, true, 'حذف');
    try {
      await confirmCallback();
      closeModal('confirmModal');
    } catch (err) {
      showToast(err.message, 'error');
    }
    setBtnLoading(btn, false, 'حذف');
  }
});

// ============================================================
// نظرة عامة: إحصائيات
// ============================================================
async function loadStats() {
  try {
    const stats = await apiRequest('/dashboard/stats');
    document.getElementById('statTotal').textContent = stats.totalStudents ?? 0;
    document.getElementById('statMale').textContent = stats.totalMale ?? 0;
    document.getElementById('statFemale').textContent = stats.totalFemale ?? 0;
    document.getElementById('statSeats').textContent = stats.remainingSeats ?? 0;
  } catch (err) {
    showToast(err.message, 'error');
  }
}
document.getElementById('refreshStatsBtn').addEventListener('click', loadStats);

document.getElementById('quickExportBtn').addEventListener('click', () => exportAllGroups(document.getElementById('quickExportBtn'), '⬇ تحميل ملف اكسل لكل المجموعات'));
document.getElementById('exportAllBtn').addEventListener('click', () => exportAllGroups(document.getElementById('exportAllBtn'), '⬇ تحميل ملف اكسل'));

async function exportAllGroups(btn, label) {
  setBtnLoading(btn, true, label);
  try {
    await apiDownloadFile('/export/groups', 'all-groups.xlsx');
    showToast('تم تحميل ملف كل المجموعات بنجاح', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
  setBtnLoading(btn, false, label);
}

document.getElementById('exportSingleBtn').addEventListener('click', async () => {
  const btn = document.getElementById('exportSingleBtn');
  const groupId = document.getElementById('exportGroupSelect').value;
  if (!groupId) { showToast('اختر مجموعة أولاً', 'error'); return; }
  const group = allGroups.find(g => String(g.id) === String(groupId));
  setBtnLoading(btn, true, '⬇ تحميل ملف هذه المجموعة');
  try {
    await apiDownloadFile(`/export/groups/${groupId}`, `${group ? group.name : 'group'}.xlsx`);
    showToast('تم تحميل ملف المجموعة بنجاح', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
  setBtnLoading(btn, false, '⬇ تحميل ملف هذه المجموعة');
});

// ============================================================
// المجموعات
// ============================================================
async function loadGroups() {
  const tbody = document.getElementById('groupsTableBody');
  tbody.innerHTML = '<tr class="empty-row"><td colspan="6">جارِ التحميل...</td></tr>';
  try {
    const data = await apiRequest('/groups');
    allGroups = extractArray(data);
    renderGroupsTable(allGroups);
    populateGroupDependantSelects();
  } catch (err) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="6">${err.message}</td></tr>`;
  }
}

function renderGroupsTable(groups) {
  const tbody = document.getElementById('groupsTableBody');
  if (!groups.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">لا توجد مجموعات مطابقة</td></tr>';
    return;
  }
  tbody.innerHTML = groups.map(g => {
    const malePct = g.maleCapacity > 0 ? Math.min(100, (g.maleCount / g.maleCapacity) * 100) : 0;
    const femalePct = g.femaleCapacity > 0 ? Math.min(100, (g.femaleCount / g.femaleCapacity) * 100) : 0;
    return `
      <tr>
        <td>
          <strong>${escapeHtml(g.name)}</strong><br>
          <span style="color:var(--text-muted);font-size:12px;">${escapeHtml(g.description || '')}</span>
        </td>
        <td>${escapeHtml(g.days)}<br><span style="color:var(--text-muted);font-size:12px;">${escapeHtml(g.time)}</span></td>
        <td style="min-width:110px;">
          ${g.maleCount}/${g.maleCapacity}
          <div class="capacity-bar"><span class="${malePct >= 100 ? 'full' : ''}" style="width:${malePct}%"></span></div>
        </td>
        <td style="min-width:110px;">
          ${g.femaleCount}/${g.femaleCapacity}
          <div class="capacity-bar"><span class="${femalePct >= 100 ? 'full' : ''}" style="width:${femalePct}%"></span></div>
        </td>
        <td>
          <button class="badge ${g.registrationEnabled ? 'badge-success' : 'badge-danger'}" style="border:none;" onclick="toggleGroupStatus(${g.id}, ${!g.registrationEnabled})">
            ${g.registrationEnabled ? 'مفعّل' : 'متوقف'}
          </button>
        </td>
        <td>
          <div class="row-actions">
            <button class="btn btn-outline btn-sm" onclick="openGroupModal(${g.id})">تعديل</button>
            <button class="btn btn-teal btn-sm" onclick="duplicateGroup(${g.id})">نسخ</button>
            <button class="btn btn-gold btn-sm" onclick="quickExportGroup(${g.id}, '${escapeHtml(g.name)}')">تصدير</button>
            <button class="btn btn-danger btn-sm" onclick="deleteGroup(${g.id}, '${escapeHtml(g.name)}')">حذف</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

document.getElementById('groupSearchInput').addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  const filtered = allGroups.filter(g => g.name.toLowerCase().includes(q));
  renderGroupsTable(filtered);
});

async function quickExportGroup(id, name) {
  try {
    await apiDownloadFile(`/export/groups/${id}`, `${name}.xlsx`);
    showToast('تم تحميل ملف المجموعة بنجاح', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function toggleGroupStatus(id, newStatus) {
  try {
    await apiRequest(`/groups/${id}/status`, { method: 'PATCH', body: { registrationEnabled: newStatus } });
    showToast('تم تحديث حالة المجموعة', 'success');
    loadGroups();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function duplicateGroup(id) {
  try {
    await apiRequest(`/groups/${id}/duplicate`, { method: 'POST' });
    showToast('تم نسخ المجموعة بنجاح', 'success');
    loadGroups();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function deleteGroup(id, name) {
  askConfirm('حذف المجموعة', `هل أنت متأكد من حذف مجموعة "${name}"؟ لا يمكن التراجع عن هذا الإجراء.`, async () => {
    await apiRequest(`/groups/${id}`, { method: 'DELETE' });
    showToast('تم حذف المجموعة بنجاح', 'success');
    loadGroups();
  });
}

// --- مودال إضافة/تعديل مجموعة ---
document.getElementById('addGroupBtn').addEventListener('click', () => openGroupModal(null));

async function openGroupModal(id) {
  const form = document.getElementById('groupForm');
  form.reset();
  document.getElementById('groupId').value = '';
  document.getElementById('groupFormMsg').classList.remove('show');
  document.getElementById('groupRegEnabled').checked = true;

  if (id) {
    document.getElementById('groupModalTitle').textContent = 'تعديل بيانات المجموعة';
    try {
      const g = await apiRequest(`/groups/${id}`);
      document.getElementById('groupId').value = g.id;
      document.getElementById('groupName').value = g.name;
      document.getElementById('groupDescription').value = g.description || '';
      document.getElementById('groupDays').value = g.days;
      document.getElementById('groupTime').value = g.time;
      document.getElementById('groupMaleCapacity').value = g.maleCapacity;
      document.getElementById('groupFemaleCapacity').value = g.femaleCapacity;
      document.getElementById('groupRegEnabled').checked = !!g.registrationEnabled;
    } catch (err) {
      showToast(err.message, 'error');
      return;
    }
  } else {
    document.getElementById('groupModalTitle').textContent = 'إضافة مجموعة جديدة';
  }
  openModal('groupModal');
}

document.getElementById('groupSaveBtn').addEventListener('click', async () => {
  const id = document.getElementById('groupId').value;
  const name = document.getElementById('groupName').value.trim();
  const days = document.getElementById('groupDays').value.trim();
  const time = document.getElementById('groupTime').value.trim();
  const maleCapacity = Number(document.getElementById('groupMaleCapacity').value);
  const femaleCapacity = Number(document.getElementById('groupFemaleCapacity').value);
  const msgBox = document.getElementById('groupFormMsg');

  if (!name || !days || !time || isNaN(maleCapacity) || isNaN(femaleCapacity)) {
    msgBox.textContent = 'من فضلك املأ كل الحقول المطلوبة.';
    msgBox.className = 'form-msg show error';
    return;
  }

  const payload = {
    name,
    description: document.getElementById('groupDescription').value.trim(),
    days,
    time,
    maleCapacity,
    femaleCapacity,
    registrationEnabled: document.getElementById('groupRegEnabled').checked
  };

  const btn = document.getElementById('groupSaveBtn');
  setBtnLoading(btn, true, 'حفظ');
  try {
    if (id) {
      await apiRequest(`/groups/${id}`, { method: 'PUT', body: payload });
    } else {
      await apiRequest('/groups', { method: 'POST', body: payload });
    }
    msgBox.textContent = 'تم الحفظ بنجاح';
    msgBox.className = 'form-msg show success';
    showToast('تم حفظ المجموعة بنجاح', 'success');
    loadGroups();
    setTimeout(() => closeModal('groupModal'), 700);
  } catch (err) {
    msgBox.textContent = err.message;
    msgBox.className = 'form-msg show error';
  }
  setBtnLoading(btn, false, 'حفظ');
});

// يملأ القوائم المنسدلة المعتمدة على المجموعات (فلتر الطلاب، التصدير، تعديل الطالب)
function populateGroupDependantSelects() {
  const options = allGroups.map(g => `<option value="${g.id}">${escapeHtml(g.name)}</option>`).join('');

  const studentFilterSelect = document.getElementById('studentGroupFilter');
  const currentFilterVal = studentFilterSelect.value;
  studentFilterSelect.innerHTML = '<option value="">كل المجموعات</option>' + options;
  studentFilterSelect.value = currentFilterVal;

  document.getElementById('exportGroupSelect').innerHTML = '<option value="">اختر مجموعة...</option>' + options;
  document.getElementById('studentGroupId').innerHTML = options;
}

// ============================================================
// الطلاب
// ============================================================
async function loadStudents() {
  const tbody = document.getElementById('studentsTableBody');
  tbody.innerHTML = '<tr class="empty-row"><td colspan="7">جارِ التحميل...</td></tr>';

  const params = new URLSearchParams();
  const groupId = document.getElementById('studentGroupFilter').value;
  const name = document.getElementById('studentNameFilter').value.trim();
  const phone = document.getElementById('studentPhoneFilter').value.trim();
  if (groupId) params.set('groupId', groupId);
  if (name) params.set('name', name);
  if (phone) params.set('phone', phone);
  params.set('page', studentsPage);
  params.set('pageSize', studentsPageSize);

  try {
    const data = await apiRequest(`/students?${params.toString()}`);
    const students = extractArray(data);
    studentsTotalCount = extractTotalCount(data, students.length);
    renderStudentsTable(students);
    document.getElementById('studentCountBadge').textContent = `${studentsTotalCount} طالب`;
    document.getElementById('pageIndicator').textContent = `صفحة ${studentsPage}`;
    document.getElementById('prevPageBtn').disabled = studentsPage <= 1;
    document.getElementById('nextPageBtn').disabled = students.length < studentsPageSize;
  } catch (err) {
    tbody.innerHTML = `<tr class="empty-row"><td colspan="7">${err.message}</td></tr>`;
  }
}

function renderStudentsTable(students) {
  const tbody = document.getElementById('studentsTableBody');
  if (!students.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">لا يوجد طلاب مطابقين</td></tr>';
    return;
  }
  tbody.innerHTML = students.map(s => `
    <tr>
      <td>${escapeHtml(s.fullName)}</td>
      <td>${escapeHtml(s.phone)}</td>
      <td>${escapeHtml(s.parentPhone)}</td>
      <td>${escapeHtml(s.email)}</td>
      <td>${s.gender === 'Male' ? 'ذكر' : (s.gender === 'Female' ? 'أنثى' : escapeHtml(s.gender || ''))}</td>
      <td>${escapeHtml(s.groupName || '')}</td>
      <td>
        <div class="row-actions">
          <button class="btn btn-outline btn-sm" onclick='openStudentModal(${s.id})'>تعديل</button>
          <button class="btn btn-danger btn-sm" onclick="deleteStudent(${s.id}, '${escapeHtml(s.fullName)}')">حذف</button>
        </div>
      </td>
    </tr>`).join('');
}

document.getElementById('studentSearchBtn').addEventListener('click', () => { studentsPage = 1; loadStudents(); });
document.getElementById('studentGroupFilter').addEventListener('change', () => { studentsPage = 1; loadStudents(); });
['studentNameFilter', 'studentPhoneFilter'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { studentsPage = 1; loadStudents(); }
  });
});
document.getElementById('prevPageBtn').addEventListener('click', () => { if (studentsPage > 1) { studentsPage--; loadStudents(); } });
document.getElementById('nextPageBtn').addEventListener('click', () => { studentsPage++; loadStudents(); });

function deleteStudent(id, name) {
  askConfirm('حذف الطالب', `هل أنت متأكد من حذف الطالب "${name}"؟`, async () => {
    await apiRequest(`/students/${id}`, { method: 'DELETE' });
    showToast('تم حذف الطالب بنجاح', 'success');
    loadStudents();
    loadStats();
  });
}

async function openStudentModal(id) {
  document.getElementById('studentFormMsg').classList.remove('show');
  try {
    // نجيب بيانات الطالب عن طريق البحث برقم الهاتف/الاسم مش متاح مباشرة بالـ id، فبنجيبها من القائمة الحالية
    const params = new URLSearchParams({ page: 1, pageSize: 500 });
    const groupId = document.getElementById('studentGroupFilter').value;
    if (groupId) params.set('groupId', groupId);
    const data = await apiRequest(`/students?${params.toString()}`);
    const students = extractArray(data);
    const student = students.find(s => String(s.id) === String(id));
    if (!student) { showToast('تعذر العثور على بيانات الطالب', 'error'); return; }

    document.getElementById('studentId').value = student.id;
    document.getElementById('studentFullName').value = student.fullName;
    document.getElementById('studentPhone').value = student.phone;
    document.getElementById('studentParentPhone').value = student.parentPhone;
    document.getElementById('studentEmail').value = student.email;
    document.getElementById('studentGroupId').value = student.groupId;
    openModal('studentModal');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

document.getElementById('studentSaveBtn').addEventListener('click', async () => {
  const id = document.getElementById('studentId').value;
  const msgBox = document.getElementById('studentFormMsg');
  const payload = {
    fullName: document.getElementById('studentFullName').value.trim(),
    phone: document.getElementById('studentPhone').value.trim(),
    parentPhone: document.getElementById('studentParentPhone').value.trim(),
    email: document.getElementById('studentEmail').value.trim(),
    groupId: Number(document.getElementById('studentGroupId').value)
  };

  if (!payload.fullName || !payload.phone || !payload.parentPhone || !payload.email || !payload.groupId) {
    msgBox.textContent = 'من فضلك املأ كل الحقول المطلوبة.';
    msgBox.className = 'form-msg show error';
    return;
  }

  const btn = document.getElementById('studentSaveBtn');
  setBtnLoading(btn, true, 'حفظ التعديل');
  try {
    await apiRequest(`/students/${id}`, { method: 'PUT', body: payload });
    msgBox.textContent = 'تم تعديل بيانات الطالب بنجاح';
    msgBox.className = 'form-msg show success';
    showToast('تم تعديل بيانات الطالب بنجاح', 'success');
    loadStudents();
    setTimeout(() => closeModal('studentModal'), 700);
  } catch (err) {
    msgBox.textContent = err.message;
    msgBox.className = 'form-msg show error';
  }
  setBtnLoading(btn, false, 'حفظ التعديل');
});

// ============================================================
// تحميل أولي
// ============================================================
(async function init() {
  await loadGroups();
  loadStats();
  loadStudents();
})();
