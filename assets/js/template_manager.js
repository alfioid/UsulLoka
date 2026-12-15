function renderTemplates(containerId, templates, baseStorageUrl = '../storage/templates/') {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!templates || templates.length === 0) {
    container.innerHTML = '<p>Belum ada template format proposal atau LPJ yang dipublikasikan.</p>';
    return;
  }

  container.innerHTML = templates.map(tpl => `
    <div class="mini-card">
      <strong>[${tpl.jenis_dokumen}] ${tpl.judul_template}</strong><br>
      <small>Diperbarui: ${tpl.updated_at}</small><br><br>
      <a href="${baseStorageUrl}${tpl.file_path}" target="_blank">Unduh Template PDF</a>
    </div>
  `).join('');
}

function bindTemplateUploadForm(formId, onSuccessCallback) {
  const form = document.getElementById(formId);
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await apiRequest('template_upload.php', {
        method: 'POST',
        body: new FormData(form)
      });
      showAlert('success', data.message);
      form.reset();
      if (typeof onSuccessCallback === 'function') {
        await onSuccessCallback();
      }
    } catch (err) {
      showAlert('error', err.message);
    }
  });
}