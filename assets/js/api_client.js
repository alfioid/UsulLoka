const BASE_PATH = window.location.pathname.includes('/views/') ? '..' : '.';

function showAlert(type, message) {
  const box = document.getElementById('alertBox');
  if (!box) return;
  box.className = `alert ${type}`;
  box.textContent = message;
  box.classList.remove('hidden');
}

function hideAlert() {
  const box = document.getElementById('alertBox');
  if (!box) return;
  box.textContent = '';
  box.classList.add('hidden');
}

function setFieldError(field, message) {
  clearFieldError(field);
  const error = document.createElement('small');
  error.className = 'field-error';
  error.id = `${field.id || 'form-field'}-error`;
  error.setAttribute('aria-live', 'polite');
  if (document.getElementById(error.id)) error.id = `${error.id}-${Date.now()}`;
  error.textContent = message;
  field.dataset.validationErrorId = error.id;
  field.dataset.previousDescribedBy = field.getAttribute('aria-describedby') || '';
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', [field.dataset.previousDescribedBy, error.id].filter(Boolean).join(' '));
  field.classList.add('field-invalid');
  field.insertAdjacentElement('afterend', error);
}

function clearFieldError(field) {
  const errorId = field.dataset.validationErrorId;
  if (errorId) {
    const error = document.getElementById(errorId);
    if (error) error.remove();
    delete field.dataset.validationErrorId;
    const previousDescribedBy = field.dataset.previousDescribedBy;
    if (previousDescribedBy) {
      field.setAttribute('aria-describedby', previousDescribedBy);
    } else {
      field.removeAttribute('aria-describedby');
    }
    delete field.dataset.previousDescribedBy;
  }
  field.classList.remove('field-invalid');
  field.removeAttribute('aria-invalid');
}

function bindFieldValidationFeedback(container) {
  ['input', 'change'].forEach((eventName) => {
    container.addEventListener(eventName, (event) => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return;
      if (!field.classList.contains('field-invalid')) return;
      const isEmpty = field.type === 'file'
        ? !field.files || field.files.length === 0
        : field.value.trim() === '';
      if (!isEmpty) clearFieldError(field);
    });
  });
}

function validateRequiredFields(form) {
  let firstInvalidField = null;
  form.querySelectorAll('[required]').forEach((field) => {
    if (field.disabled) {
      clearFieldError(field);
      return;
    }
    const isEmpty = field.type === 'file'
      ? !field.files || field.files.length === 0
      : field.value.trim() === '';
    if (!isEmpty) {
      clearFieldError(field);
      return;
    }

    const label = form.querySelector(`label[for="${field.id}"]`);
    const fieldName = label ? label.textContent.trim().replace(/[.:]$/, '').toLowerCase() : 'kolom ini';
    const message = field.type === 'file'
      ? `Pilih ${fieldName} sebelum mengirim.`
      : `${fieldName} wajib diisi.`;
    setFieldError(field, message);
    if (!firstInvalidField) firstInvalidField = field;
  });

  if (firstInvalidField) {
    hideAlert();
    firstInvalidField.scrollIntoView({ behavior: 'smooth', block: 'center' });
    firstInvalidField.focus();
    return false;
  }
  return true;
}

async function apiRequest(endpoint, options = {}) {
  const res = await fetch(`${BASE_PATH}/api/${endpoint}`, options);
  const data = await res.json();
  if (!res.ok || data.status === 'error') {
    if (data.must_change_password) {
      window.location.href = `${BASE_PATH}/views/account_settings.html`;
    }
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

function redirectByRole(role, mustChangePassword = false) {
  if (mustChangePassword) {
    window.location.href = `${BASE_PATH}/views/account_settings.html`;
    return;
  }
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