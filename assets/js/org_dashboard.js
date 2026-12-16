document.addEventListener('DOMContentLoaded', async () => {
  bindLogout();
  attachPdfCheck('file_proposal');
  attachPdfCheck('file_lpj');

  const proposalForm = document.getElementById('proposalForm');
  const lpjForm = document.getElementById('lpjForm');
  const statusTableBody = document.getElementById('statusTableBody');
  const selectLpj = document.getElementById('selectKegiatanDisetujui');
  const lpjSubmitBtn = document.getElementById('lpjSubmitBtn');
  bindFieldValidationFeedback(proposalForm);
  bindFieldValidationFeedback(lpjForm);

  function updateLpjSubmitLabel() {
    const selectedOption = selectLpj.selectedOptions[0];
    lpjSubmitBtn.textContent = selectedOption && selectedOption.dataset.revision === 'true'
      ? 'Kirim revisi LPJ'
      : 'Kirim LPJ';
  }

  function renderTemplates(templates) {
    const element = document.getElementById('templateList');
    element.innerHTML = templates.length
      ? templates.map((template) => `
          <div class="document-card">
            <span class="document-icon">PDF</span>
            <div class="document-meta">
              <strong>${escapeHtml(template.judul_template)}</strong>
              <small>${escapeHtml(template.jenis_dokumen)} · Diperbarui ${escapeHtml(formatDate(template.updated_at))}</small>
            </div>
            <a class="document-action" href="../storage/templates/${encodeURIComponent(template.file_path)}" target="_blank" rel="noopener noreferrer">Unduh</a>
          </div>`).join('')
      : '<p class="empty-state">Belum ada template yang dipublikasikan.</p>';
  }

  function renderSummary(items) {
    const total = items.length;
    const inProgress = items.filter((item) =>
      item.status_pengajuan === 'Menunggu Pembina' || item.status_pengajuan === 'Ditinjau Kemahasiswaan'
    ).length;
    const revisions = items.filter((item) =>
      item.status_pengajuan === 'Perlu Revisi' || item.status_lpj === 'Perlu Revisi'
    ).length;
    const approved = items.filter((item) => item.status_pengajuan === 'Disetujui').length;
    const summary = [
      ['Total pengajuan', total, 'Kegiatan organisasi', '▤'],
      ['Dalam proses', inProgress, 'Menunggu peninjauan', '◷'],
      ['Perlu revisi', revisions, 'Perlu ditindaklanjuti', '↻'],
      ['Disetujui', approved, 'Proposal dapat dilanjutkan', '✓']
    ];
    document.getElementById('orgSummary').innerHTML = summary.map(([label, count, note, icon]) => `
      <article class="summary-card">
        <div class="summary-top"><span>${label}</span><span class="summary-icon">${icon}</span></div>
        <strong class="summary-number">${count}</strong><small class="summary-note">${note}</small>
      </article>`).join('');
  }

  function reviewNotes(reviews, label) {
    if (!reviews || !reviews.length) return '';
    const latest = reviews[0];
    if (!latest.catatan_revisi) return '';
    return `<div class="note-box"><strong>${escapeHtml(label)} · ${escapeHtml(latest.tahap_review)}:</strong> ${escapeHtml(latest.catatan_revisi)}</div>`;
  }

  function renderStatus(items) {
    statusTableBody.innerHTML = items.length ? items.map((item) => {
      const proposalNotes = reviewNotes(item.riwayat_review, 'Proposal');
      const lpjNotes = reviewNotes(item.riwayat_review_lpj, 'LPJ');
      const proposalAction = item.status_pengajuan === 'Perlu Revisi'
        ? `<button type="button" class="btn-outline" data-action="revise" data-id="${escapeHtml(item.id_pengajuan)}" data-name="${escapeHtml(item.nama_kegiatan)}" data-date="${escapeHtml(item.tanggal_kegiatan)}" data-category="${escapeHtml(item.kategori_kegiatan)}" data-location="${escapeHtml(item.lokasi_kegiatan)}" data-description="${escapeHtml(item.deskripsi)}">Kirim revisi proposal</button>`
        : `<a href="../storage/proposals/${encodeURIComponent(item.file_proposal_pdf)}" target="_blank" rel="noopener noreferrer">Lihat proposal</a>`;
      const lpjStatus = item.status_lpj
        ? `<div class="section-spacer"><span class="subtle">LPJ</span><br><span class="badge ${statusBadgeClass(item.status_lpj)}">${escapeHtml(item.status_lpj)}</span>${lpjNotes}${item.status_lpj === 'Perlu Revisi' ? `<div class="inline-actions"><button type="button" class="btn-outline" data-action="revise-lpj" data-id="${escapeHtml(item.id_pengajuan)}">Kirim revisi LPJ</button></div>` : ''}</div>`
        : '';
      return `<tr>
        <td data-label="Kegiatan"><strong>${escapeHtml(item.nama_kegiatan)}</strong><small>${escapeHtml(item.kategori_kegiatan || 'Kegiatan')} · ${escapeHtml(item.lokasi_kegiatan || 'Lokasi belum diisi')}</small></td>
        <td data-label="Tanggal">${escapeHtml(formatDate(item.tanggal_kegiatan))}</td>
        <td data-label="Status"><span class="badge ${statusBadgeClass(item.status_pengajuan)}">${escapeHtml(item.status_pengajuan)}</span>${lpjStatus}</td>
        <td data-label="Catatan & aksi">${proposalNotes}<div class="inline-actions">${proposalAction}</div></td>
      </tr>`;
    }).join('') : '<tr><td colspan="4"><div class="empty-state">Belum ada pengajuan kegiatan.</div></td></tr>';
  }

  function renderLpjOptions(items) {
    const eligible = items.filter((item) =>
      item.status_pengajuan === 'Disetujui' &&
      (!item.file_lpj_pdf || item.status_lpj === 'Perlu Revisi')
    );
    selectLpj.innerHTML = eligible.length
      ? `<option value="">Pilih kegiatan</option>${eligible.map((item) => `
          <option value="${escapeHtml(item.id_pengajuan)}" data-revision="${item.status_lpj === 'Perlu Revisi' ? 'true' : 'false'}">
            ${escapeHtml(item.nama_kegiatan)}${item.status_lpj === 'Perlu Revisi' ? ' · Revisi LPJ' : ''}
          </option>`).join('')}`
      : '<option value="">Belum ada kegiatan yang dapat diunggah LPJ</option>';
    selectLpj.disabled = eligible.length === 0;
    lpjSubmitBtn.disabled = eligible.length === 0;
    updateLpjSubmitLabel();
  }

  function renderArchive(items) {
    const archived = items.filter((item) => item.file_lpj_pdf && item.status_lpj === 'Disetujui');
    document.getElementById('historyArchiveList').innerHTML = archived.length
      ? archived.map((item) => `
          <div class="document-card">
            <span class="document-icon">LPJ</span>
            <div class="document-meta">
              <strong>${escapeHtml(item.nama_kegiatan)}</strong>
              <small>${escapeHtml(item.nama_organisasi || '')} · ${escapeHtml(formatDate(item.tgl_lpj))} · ${escapeHtml(item.status_lpj || 'Menunggu Pembina')}</small>
              <small>${escapeHtml(item.ringkasan_hasil || '')}</small>
            </div>
            <a class="document-action" href="../storage/lpj/${encodeURIComponent(item.file_lpj_pdf)}" target="_blank" rel="noopener noreferrer">Buka LPJ</a>
          </div>`).join('')
      : '<p class="empty-state">Belum ada arsip LPJ.</p>';
  }

  async function loadDashboard() {
    try {
      const response = await apiRequest('status_list.php');
      if (response.user.role !== 'organisasi') return redirectByRole(response.user.role);
      document.getElementById('userInfo').textContent = response.user.nama;
      document.getElementById('organizationName').textContent = response.user.nama_organisasi || 'Organisasi Mahasiswa';
      renderTemplates(response.templates);
      renderSummary(response.pengajuan);
      renderStatus(response.pengajuan);
      renderLpjOptions(response.pengajuan);
      renderArchive(response.pengajuan);
    } catch (error) {
      if (error.status === 401) return window.location.assign('../index.html');
      showAlert('error', error.message);
    }
  }

  function resetProposalMode() {
    proposalForm.reset();
    document.getElementById('id_pengajuan_revisi').value = '0';
    document.getElementById('formProposalTitle').textContent = 'Ajukan kegiatan';
    document.getElementById('proposalSubmitBtn').textContent = 'Kirim pengajuan';
    document.getElementById('cancelRevisiBtn').classList.add('hidden');
  }

  statusTableBody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="revise"]');
    if (!button) return;
    document.getElementById('id_pengajuan_revisi').value = button.dataset.id;
    document.getElementById('nama_kegiatan').value = button.dataset.name;
    document.getElementById('tanggal_kegiatan').value = button.dataset.date;
    document.getElementById('kategori_kegiatan').value = button.dataset.category;
    document.getElementById('lokasi_kegiatan').value = button.dataset.location;
    document.getElementById('deskripsi').value = button.dataset.description;
    document.getElementById('formProposalTitle').textContent = 'Kirim ulang revisi proposal';
    document.getElementById('proposalSubmitBtn').textContent = 'Kirim revisi proposal';
    document.getElementById('cancelRevisiBtn').classList.remove('hidden');
    document.getElementById('proposal').scrollIntoView({ behavior: 'smooth' });
  });

  statusTableBody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="revise-lpj"]');
    if (!button) return;
    selectLpj.value = button.dataset.id;
    updateLpjSubmitLabel();
    document.getElementById('lpj').scrollIntoView({ behavior: 'smooth' });
  });

  selectLpj.addEventListener('change', updateLpjSubmitLabel);
  document.getElementById('cancelRevisiBtn').addEventListener('click', resetProposalMode);

  proposalForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validateRequiredFields(proposalForm)) return;
    try {
      const response = await apiRequest('pengajuan_create.php', {
        method: 'POST',
        body: new FormData(proposalForm)
      });
      showAlert('success', response.message);
      resetProposalMode();
      await loadDashboard();
    } catch (error) {
      showAlert('error', error.message);
    }
  });

  lpjForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validateRequiredFields(lpjForm)) return;
    try {
      const response = await apiRequest('lpj_upload.php', {
        method: 'POST',
        body: new FormData(lpjForm)
      });
      showAlert('success', response.message);
      lpjForm.reset();
      updateLpjSubmitLabel();
      await loadDashboard();
    } catch (error) {
      showAlert('error', error.message);
    }
  });

  await loadDashboard();
});
