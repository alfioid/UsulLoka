const BASE_PATH = window.location.pathname.includes('/views/') ? '..' : '.';

function showAlert(type, message) {
  const box = document.getElementById('alertBox');
  if (!box) return;
  box.className = `alert ${type}`;
  box.textContent = message;
  box.classList.remove('hidden');
}

async function apiRequest(endpoint, options = {}) {
  const res = await fetch(`${BASE_PATH}/api/${endpoint}`, options);
  const data = await res.json();
  if (!res.ok || data.status === 'error') {
    const error = new Error(data.message || 'Terjadi kesalahan pada server.');
    error.status = res.status;
    throw error;
  }
  return data;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

function statusBadgeClass(status) {
  if (status === 'Disetujui') return 'badge-ok';
  if (status === 'Perlu Revisi') return 'badge-rev';
  if (status && status.includes('Ditolak')) return 'badge-no';
  return 'badge-wait';
}

function redirectByRole(role) {
  const map = {
    organisasi: `${BASE_PATH}/views/dashboard_org.html`,
    pembina: `${BASE_PATH}/views/dashboard_pembina.html`,
    kemahasiswaan: `${BASE_PATH}/views/dashboard_kemahasiswaan.html`
  };
  if (map[role]) window.location.href = map[role];
}

function bindLogout() {
  const btn = document.getElementById('logoutBtn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    try {
      await apiRequest('logout.php', { method: 'POST' });
      window.location.href = `${BASE_PATH}/index.html`;
    } catch (error) {
      showAlert('error', error.message);
    }
  });
}