(function () {
  const loading = document.getElementById('loading');
  const errorEl = document.getElementById('error');
  const empty = document.getElementById('empty');
  const stats = document.getElementById('stats');
  const tableWrap = document.getElementById('tableWrap');
  const tableBody = document.getElementById('tableBody');
  const detailModal = document.getElementById('detailModal');
  const detailContent = document.getElementById('detailContent');

  const panelSubmissions = document.getElementById('panelSubmissions');
  const panelAccounts = document.getElementById('panelAccounts');
  const tabSubmissions = document.getElementById('tabSubmissions');
  const tabAccounts = document.getElementById('tabAccounts');

  const accountsLoading = document.getElementById('accountsLoading');
  const accountsError = document.getElementById('accountsError');
  const accountsEmpty = document.getElementById('accountsEmpty');
  const accountsTableWrap = document.getElementById('accountsTableWrap');
  const accountsTableBody = document.getElementById('accountsTableBody');
  const accountModal = document.getElementById('accountModal');
  const accountForm = document.getElementById('accountForm');
  const accountFormError = document.getElementById('accountFormError');
  const accountModalTitle = document.getElementById('accountModalTitle');
  const accountUsername = document.getElementById('accountUsername');
  const accountPassword = document.getElementById('accountPassword');
  const accountCurrentPassword = document.getElementById('accountCurrentPassword');
  const currentPasswordWrap = document.getElementById('currentPasswordWrap');
  const passwordLabel = document.getElementById('passwordLabel');
  const passwordHint = document.getElementById('passwordHint');

  let submissions = [];
  let accounts = [];
  let currentAdminId = null;
  let editingAccountId = null;
  let accountsLoaded = false;

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleString();
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  function redirectToLogin() {
    window.location.href = '/admin/login';
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, { credentials: 'same-origin', ...options });
    if (res.status === 401) {
      redirectToLogin();
      throw new Error('Authentication required.');
    }
    return res;
  }

  function showTab(name) {
    const isSubmissions = name === 'submissions';
    panelSubmissions.classList.toggle('hidden', !isSubmissions);
    panelAccounts.classList.toggle('hidden', isSubmissions);
    tabSubmissions.classList.toggle('admin-tab--active', isSubmissions);
    tabAccounts.classList.toggle('admin-tab--active', !isSubmissions);
    if (!isSubmissions && !accountsLoaded) {
      loadAccounts();
    }
  }

  function parseExtracurricular(json) {
    try {
      const arr = JSON.parse(json || '[]');
      return arr.length ? arr.join(', ') : 'None selected';
    } catch {
      return json || '—';
    }
  }

  function renderTable(rows) {
    tableBody.innerHTML = rows.map((r) => `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-mono text-slate-600">#${r.id}</td>
        <td class="px-4 py-3 font-medium">${escapeHtml(r.full_name)}</td>
        <td class="px-4 py-3">${escapeHtml(r.email)}</td>
        <td class="px-4 py-3"><span class="badge ${r.academic_status === 'Freshies' ? 'badge--freshies' : 'badge--transferee'}">${escapeHtml(r.academic_status)}</span></td>
        <td class="px-4 py-3">${r.gpa}%</td>
        <td class="px-4 py-3 text-slate-500 whitespace-nowrap">${formatDate(r.created_at)}</td>
        <td class="px-4 py-3">
          <button type="button" data-id="${r.id}" class="view-btn">View</button>
        </td>
      </tr>
    `).join('');

    tableBody.querySelectorAll('.view-btn').forEach((btn) => {
      btn.addEventListener('click', () => showDetail(parseInt(btn.dataset.id, 10)));
    });
  }

  function detailRow(label, value) {
    return `<div class="grid sm:grid-cols-3 gap-1 py-2 border-b border-slate-100">
      <dt class="font-medium text-slate-600">${label}</dt>
      <dd class="sm:col-span-2 text-slate-900">${value}</dd>
    </div>`;
  }

  function showDetail(id) {
    const r = submissions.find((s) => s.id === id);
    if (!r) return;

    const skills = [
      ['Critical Thinking', r.critical_thinking],
      ['Written Communication', r.written_communication],
      ['Mathematical Reasoning', r.mathematical_reasoning],
      ['Time Management', r.time_management],
      ['Research Skills', r.research_skills],
    ].map(([l, v]) => `${l}: ${escapeHtml(v)}`).join(' · ');

    const files = [
      ['CET Result', r.cet_result_path],
      ['SHS Certificate', r.shs_certificate_path],
      ['SHS Report Card', r.shs_report_card_path],
    ].map(([label, path]) => {
      const url = `/uploads/${encodeURIComponent(path)}`;
      return `<a href="${url}" target="_blank" rel="noopener" class="text-brand-600 hover:underline">${escapeHtml(label)}</a>`;
    }).join(' · ');

    detailContent.innerHTML = `
      <dl class="space-y-0">
        ${detailRow('Full Name', escapeHtml(r.full_name))}
        ${detailRow('Date of Birth', escapeHtml(r.date_of_birth))}
        ${detailRow('Gender', escapeHtml(r.gender))}
        ${detailRow('Civil Status', escapeHtml(r.civil_status))}
        ${detailRow('Address', escapeHtml(r.residential_address))}
        ${detailRow('Phone', escapeHtml(r.phone))}
        ${detailRow('Email', escapeHtml(r.email))}
        ${detailRow('Citizenship', escapeHtml(r.citizenship_status))}
        ${detailRow('Academic Status', escapeHtml(r.academic_status))}
        ${detailRow('GPA', `${r.gpa}%`)}
        ${detailRow('Extracurricular', escapeHtml(parseExtracurricular(r.extracurricular)))}
        ${detailRow('Skills', skills)}
        ${detailRow('Form Clarity', r.form_clarity_rating ? `${r.form_clarity_rating} / 5` : 'Not rated')}
        ${detailRow('Documents', files)}
        ${detailRow('Submitted', formatDate(r.created_at))}
      </dl>
      <div class="mt-4">
        <p class="font-medium text-slate-700 mb-2">Academic Goals Essay</p>
        <div class="detail-modal__essay p-4 rounded-lg text-slate-800 whitespace-pre-wrap">${escapeHtml(r.academic_goals_essay)}</div>
      </div>
    `;
    detailModal.classList.remove('hidden');
  }

  function renderAccountsTable(rows) {
    accountsTableBody.innerHTML = rows.map((a) => {
      const isSelf = a.id === currentAdminId;
      return `
        <tr class="hover:bg-slate-50">
          <td class="px-4 py-3 font-mono text-slate-600">#${a.id}</td>
          <td class="px-4 py-3 font-medium">
            ${escapeHtml(a.username)}
            ${isSelf ? '<span class="badge badge--freshies ml-2">You</span>' : ''}
          </td>
          <td class="px-4 py-3 text-slate-500 whitespace-nowrap">${formatDate(a.created_at)}</td>
          <td class="px-4 py-3 text-slate-500 whitespace-nowrap">${formatDate(a.updated_at)}</td>
          <td class="px-4 py-3 space-x-2">
            <button type="button" data-id="${a.id}" class="edit-account-btn view-btn">Edit</button>
            ${!isSelf ? `<button type="button" data-id="${a.id}" class="delete-account-btn text-red-600 hover:underline text-sm font-medium">Delete</button>` : ''}
          </td>
        </tr>
      `;
    }).join('');

    accountsTableBody.querySelectorAll('.edit-account-btn').forEach((btn) => {
      btn.addEventListener('click', () => openAccountModal(parseInt(btn.dataset.id, 10)));
    });

    accountsTableBody.querySelectorAll('.delete-account-btn').forEach((btn) => {
      btn.addEventListener('click', () => deleteAccount(parseInt(btn.dataset.id, 10)));
    });
  }

  function openAccountModal(id = null) {
    editingAccountId = id;
    accountForm.reset();
    accountFormError.classList.add('hidden');

    if (id) {
      const account = accounts.find((a) => a.id === id);
      if (!account) return;
      accountModalTitle.textContent = 'Edit Admin Account';
      accountUsername.value = account.username;
      accountPassword.required = false;
      passwordLabel.textContent = 'New Password';
      passwordHint.textContent = 'Leave blank to keep the current password. Minimum 6 characters if changing.';
      currentPasswordWrap.classList.toggle('hidden', account.id !== currentAdminId);
    } else {
      accountModalTitle.textContent = 'Add Admin Account';
      accountPassword.required = true;
      passwordLabel.textContent = 'Password';
      passwordHint.textContent = 'Minimum 6 characters.';
      currentPasswordWrap.classList.add('hidden');
    }

    accountModal.classList.remove('hidden');
    accountUsername.focus();
  }

  function closeAccountModal() {
    accountModal.classList.add('hidden');
    editingAccountId = null;
    accountForm.reset();
    accountFormError.classList.add('hidden');
  }

  async function loadAccounts() {
    accountsLoading.classList.remove('hidden');
    accountsError.classList.add('hidden');
    accountsEmpty.classList.add('hidden');
    accountsTableWrap.classList.add('hidden');

    try {
      const res = await apiFetch('/api/admin/accounts');
      if (!res.ok) throw new Error('Failed to load admin accounts.');
      accounts = await res.json();
      accountsLoaded = true;
      accountsLoading.classList.add('hidden');

      if (!accounts.length) {
        accountsEmpty.classList.remove('hidden');
        return;
      }

      accountsTableWrap.classList.remove('hidden');
      renderAccountsTable(accounts);
    } catch (err) {
      accountsLoading.classList.add('hidden');
      accountsError.textContent = err.message;
      accountsError.classList.remove('hidden');
    }
  }

  async function deleteAccount(id) {
    const account = accounts.find((a) => a.id === id);
    if (!account) return;
    if (!window.confirm(`Delete admin account "${account.username}"?`)) return;

    try {
      const res = await apiFetch(`/api/admin/accounts/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete account.');
      await loadAccounts();
    } catch (err) {
      accountsError.textContent = err.message;
      accountsError.classList.remove('hidden');
    }
  }

  async function loadSession() {
    const res = await fetch('/api/admin/session', { credentials: 'same-origin' });
    if (!res.ok) return;
    const data = await res.json();
    currentAdminId = data.adminId;
  }

  async function loadSubmissions() {
    try {
      const res = await apiFetch('/api/submissions');
      if (!res.ok) throw new Error('Failed to load submissions.');
      submissions = await res.json();
      loading.classList.add('hidden');

      if (!submissions.length) {
        empty.classList.remove('hidden');
        return;
      }

      document.getElementById('statTotal').textContent = submissions.length;
      document.getElementById('statFreshies').textContent = submissions.filter((s) => s.academic_status === 'Freshies').length;
      document.getElementById('statTransferee').textContent = submissions.filter((s) => s.academic_status === 'Transferee').length;

      stats.classList.remove('hidden');
      tableWrap.classList.remove('hidden');
      renderTable(submissions);
    } catch (err) {
      loading.classList.add('hidden');
      errorEl.textContent = err.message;
      errorEl.classList.remove('hidden');
    }
  }

  document.getElementById('closeModal').addEventListener('click', () => {
    detailModal.classList.add('hidden');
  });
  detailModal.addEventListener('click', (e) => {
    if (e.target === detailModal) detailModal.classList.add('hidden');
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
    redirectToLogin();
  });

  tabSubmissions.addEventListener('click', () => showTab('submissions'));
  tabAccounts.addEventListener('click', () => showTab('accounts'));
  document.getElementById('addAccountBtn').addEventListener('click', () => openAccountModal());
  document.getElementById('closeAccountModal').addEventListener('click', closeAccountModal);
  document.getElementById('cancelAccountBtn').addEventListener('click', closeAccountModal);
  accountModal.addEventListener('click', (e) => {
    if (e.target === accountModal) closeAccountModal();
  });

  accountForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    accountFormError.classList.add('hidden');

    const username = accountUsername.value.trim();
    const password = accountPassword.value;
    const currentPassword = accountCurrentPassword.value;
    const payload = { username };

    if (password) payload.password = password;
    if (editingAccountId && currentPassword) payload.currentPassword = currentPassword;

    if (!editingAccountId && !password) {
      accountFormError.textContent = 'Password is required for new accounts.';
      accountFormError.classList.remove('hidden');
      return;
    }

    try {
      const url = editingAccountId
        ? `/api/admin/accounts/${editingAccountId}`
        : '/api/admin/accounts';
      const method = editingAccountId ? 'PUT' : 'POST';

      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save account.');

      closeAccountModal();
      await loadAccounts();
    } catch (err) {
      accountFormError.textContent = err.message;
      accountFormError.classList.remove('hidden');
    }
  });

  loadSession().then(loadSubmissions);
})();
