document.addEventListener('DOMContentLoaded', async () => {
  bindLogout();
  const pageRole = document.body.dataset.role;
  const reviewTableBody = document.getElementById('reviewTableBody');
  const registrationList = document.getElementById('organizationRegistrationList');
  bindFieldValidationFeedback(reviewTableBody);
  if (pageRole === 'kemahasiswaan') attachPdfCheck('file_template');

  function getDocuments(items) {
    return items.flatMap((item) => {
      const documents = [{
        ...item,
        jenis_dokumen: 'Proposal',
        status_dokumen: item.status_pengajuan,
        file_dokumen: item.file_proposal_pdf,
        tanggal_dokumen: item.created_at,
        riwayat_dokumen: item.riwayat_review || []
      }];
      if (item.file_lpj_pdf) {
        documents.push({
          ...item,
          jenis_dokumen: 'LPJ',
          status_dokumen: item.status_lpj || 'Menunggu Pembina',
          file_dokumen: item.file_lpj_pdf,
          tanggal_dokumen: item.tgl_lpj,
          riwayat_dokumen: item.riwayat_review_lpj || []
        });
      }
      return documents;
    });
  }

  function renderSummary(documents, queue) {
    const revisions = documents.filter((document) => document.status_dokumen === 'Perlu Revisi').length;
    const approved = documents.filter((document) => document.status_dokumen === 'Disetujui').length;
    const rejected = documents.filter((document) => document.status_dokumen.includes('Ditolak')).length;
    const cards = [
      ['Menunggu tinjauan', queue.length, pageRole === 'pembina' ? 'Proposal dan LPJ baru' : 'Berkas disetujui Pembina', '◷'],
      ['Perlu revisi', revisions, 'Menunggu pembaruan', '↻'],
      ['Disetujui', approved, 'Keputusan akhir', '✓'],
      ['Ditolak', rejected, 'Keputusan akhir', '×']
    ];
    const markup = cards.map(([label, count, note, icon]) => `
      <article class="summary-card"><div class="summary-top"><span>${label}</span><span class="summary-icon">${icon}</span></div>
      <strong class="summary-number">${count}</strong><small class="summary-note">${note}</small></article>`).join('');
    const summary = document.getElementById('rekapSummary');
    if (summary) summary.innerHTML = markup;
    const decisionSummary = document.getElementById('decisionSummary');
    if (decisionSummary) {
      decisionSummary.innerHTML = [
        ['Disetujui', approved, 'Keputusan akhir'],
        ['Ditolak', rejected, 'Keputusan akhir']
      ].map(([label, count, note]) => `
        <article class="summary-card"><div class="summary-top"><span>${label}</span></div>
        <strong class="summary-number">${count}</strong><small class="summary-note">${note}</small></article>`).join('');
    }
  }

  function renderTemplates(templates) {
    const element = document.getElementById('templateList');
    if (!element) return;
    element.innerHTML = templates.length
      ? templates.map((template) => `
          <div class="document-card">
            <span class="document-icon">PDF</span>
            <div class="document-meta"><strong>${escapeHtml(template.judul_template)}</strong>
            <small>${escapeHtml(template.jenis_dokumen)} · ${escapeHtml(formatDate(template.updated_at))}</small></div>
            <a class="document-action" href="../storage/templates/${encodeURIComponent(template.file_path)}" target="_blank" rel="noopener noreferrer">Unduh</a>
          </div>`).join('')
      : '<p class="empty-state">Belum ada template yang dipublikasikan.</p>';
  }

  function renderOrganizationRegistrations(registrations) {
    if (!registrationList) return;
    registrationList.innerHTML = registrations.length
      ? registrations.map((registration) => {
          const isPending = registration.status_pendaftaran === 'Menunggu Verifikasi';
          const id = escapeHtml(registration.id_organisasi);
          const details = [
            ['Fakultas / program studi', `${registration.fakultas} · ${registration.program_studi}`],
            ['Tahun berdiri / anggota', `${registration.tahun_berdiri} · ${registration.jumlah_anggota} orang`],
            ['Ketua', `${registration.nama_ketua} · ${registration.no_hp_ketua}`],
            ['Wakil ketua', registration.nama_wakil_ketua || '-'],
            ['Sekretaris / bendahara', `${registration.nama_sekretaris} · ${registration.nama_bendahara}`],
            ['Pembina', `${registration.nama_pembina} · ${registration.no_hp_pembina}`],
            ['Username akun', `Pengurus: ${registration.username_organisasi} · Pembina: ${registration.username_pembina}`]
          ];
          return `<article class="organization-registration-card">
            <div class="organization-registration-heading">
              <div><h3>${escapeHtml(registration.nama_organisasi)}</h3><small>Diajukan ${escapeHtml(formatDate(registration.created_at))}</small></div>
              <span class="badge ${statusBadgeClass(registration.status_pendaftaran)}">${escapeHtml(registration.status_pendaftaran)}</span>
            </div>
            <div class="organization-registration-details">
              ${details.map(([label, value]) => `<div><strong>${escapeHtml(label)}</strong><span>${escapeHtml(value)}</span></div>`).join('')}
            </div>
            ${registration.catatan_verifikasi ? `<div class="note-box"><strong>Catatan:</strong> ${escapeHtml(registration.catatan_verifikasi)}</div>` : ''}
            ${isPending ? `<div class="organization-registration-review">
              <textarea class="review-note registration-review-note" id="registration_note_${id}" rows="2" aria-label="Catatan penolakan untuk ${escapeHtml(registration.nama_organisasi)}" placeholder="Catatan wajib diisi jika pendaftaran ditolak..."></textarea>
              <div class="review-actions">
                <button type="button" class="btn-primary" data-registration-id="${id}" data-registration-decision="Setuju">Setujui & aktifkan akun</button>
                <button type="button" class="btn-danger" data-registration-id="${id}" data-registration-decision="Tolak">Tolak pendaftaran</button>
              </div>
            </div>` : ''}
          </article>`;
        }).join('')
      : '<p class="empty-state">Belum ada pendaftaran organisasi yang menunggu verifikasi.</p>';
  }

  function renderQueue(queue) {
    reviewTableBody.innerHTML = queue.length ? queue.map((document) => {
      const key = `${document.jenis_dokumen}_${document.id_pengajuan}`;
      const latestReview = document.riwayat_dokumen[0];
      const note = latestReview && latestReview.catatan_revisi
        ? `<div class="note-box"><strong>Catatan sebelumnya:</strong> ${escapeHtml(latestReview.catatan_revisi)}</div>`
        : '';
      const approveLabel = pageRole === 'kemahasiswaan' ? 'Setujui akhir' : 'Setujui & teruskan';
      return `<tr>
        <td data-label="Organisasi & kegiatan"><strong>${escapeHtml(document.nama_kegiatan)}</strong><small>${escapeHtml(document.nama_organisasi || 'Organisasi')} · ${escapeHtml(document.kategori_kegiatan || 'Kegiatan')} · ${escapeHtml(document.lokasi_kegiatan || '')}</small><small>${escapeHtml(document.jenis_dokumen)} · ${escapeHtml(formatDate(document.tanggal_dokumen))}</small></td>
        <td data-label="Berkas"><a href="../storage/${document.jenis_dokumen === 'LPJ' ? 'lpj' : 'proposals'}/${encodeURIComponent(document.file_dokumen)}" target="_blank" rel="noopener noreferrer">Buka ${escapeHtml(document.jenis_dokumen)} PDF</a></td>
        <td data-label="Status"><span class="badge ${statusBadgeClass(document.status_dokumen)}">${escapeHtml(document.status_dokumen)}</span>${note}</td>
        <td data-label="Keputusan & catatan">
          <textarea class="review-note" id="note_${key}" rows="2" placeholder="Catatan pemeriksaan..."></textarea>
          <div class="review-actions">
            <button type="button" class="btn-primary" data-review-id="${escapeHtml(document.id_pengajuan)}" data-review-type="${document.jenis_dokumen}" data-decision="Setuju">${approveLabel}</button>
            <button type="button" class="btn-outline" data-review-id="${escapeHtml(document.id_pengajuan)}" data-review-type="${document.jenis_dokumen}" data-decision="Revisi">Minta revisi</button>
            <button type="button" class="btn-danger" data-review-id="${escapeHtml(document.id_pengajuan)}" data-review-type="${document.jenis_dokumen}" data-decision="Tolak">Tolak</button>
          </div>
        </td>
      </tr>`;
    }).join('') : '<tr><td colspan="4"><div class="empty-state">Tidak ada berkas yang menunggu tinjauan.</div></td></tr>';
  }

  function renderHistory(documents) {
    const element = document.getElementById('reviewHistoryList');
    if (!element) return;
    const reviewStage = pageRole === 'kemahasiswaan' ? 'Kemahasiswaan' : 'Pembina';
    const reviewed = documents.flatMap((document) => {
      const review = document.riwayat_dokumen.find((entry) => entry.tahap_review === reviewStage);
      return review ? [{ document, review }] : [];
    }).sort((left, right) => right.review.reviewed_at.localeCompare(left.review.reviewed_at))
      .slice(0, 8);

    element.innerHTML = reviewed.length
    ? reviewed.map(({ document, review }) => `
        <div class="document-card">
          <span class="document-icon">${escapeHtml(document.jenis_dokumen)}</span>
          <div class="document-meta">
            <strong>${escapeHtml(document.nama_kegiatan)}</strong>
            <small>${escapeHtml(document.nama_organisasi || 'Organisasi')} · ${escapeHtml(formatDate(review.reviewed_at))} · ${escapeHtml(review.keputusan)}</small>
            ${review.catatan_revisi ? `<small>${escapeHtml(review.catatan_revisi)}</small>` : ''}
          </div>
          <span class="badge ${statusBadgeClass(document.status_dokumen)}">${escapeHtml(document.status_dokumen)}</span>
        </div>`).join('')
    : '<p class="empty-state">Belum ada keputusan untuk ditampilkan.</p>';
  }

  async function loadReviewTable() {
    try {
      const response = await apiRequest('status_list.php');
      if (response.user.role !== pageRole) return redirectByRole(response.user.role);
      document.getElementById('userInfo').textContent = response.user.nama;
      const organizationName = document.getElementById('organizationName');
      if (organizationName) organizationName.textContent = response.user.nama_organisasi || 'Layanan kemahasiswaan';

      const documents = getDocuments(response.pengajuan);
      const pendingStatus = pageRole === 'pembina' ? 'Menunggu Pembina' : 'Ditinjau Kemahasiswaan';
      const queue = documents.filter((document) => document.status_dokumen === pendingStatus);
      renderSummary(documents, queue);
      renderQueue(queue);
      renderHistory(documents);
      renderTemplates(response.templates);
      if (pageRole === 'kemahasiswaan') {
        const registrationResponse = await apiRequest('organization_registrations.php');
        renderOrganizationRegistrations(registrationResponse.registrations || []);
      }
    } catch (error) {
      if (error.status === 401) return window.location.assign('../index.html');
      showAlert('error', error.message);
    }
  }

  reviewTableBody.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-review-id]');
    if (!button) return;

    const id = button.dataset.reviewId;
    const jenisDokumen = button.dataset.reviewType;
    const keputusan = button.dataset.decision;
    const noteField = document.getElementById(`note_${jenisDokumen}_${id}`);
    const note = noteField.value.trim();
    if ((keputusan === 'Revisi' || keputusan === 'Tolak') && !note) {
      const requiredAction = keputusan === 'Revisi' ? 'meminta revisi' : 'menolak';
      hideAlert();
      setFieldError(noteField, `Isi catatan sebelum ${requiredAction} dokumen.`);
      noteField.scrollIntoView({ behavior: 'smooth', block: 'center' });
      noteField.focus();
      return;
    }
    clearFieldError(noteField);

    button.disabled = true;
    try {
      const formData = new FormData();
      formData.append('id_pengajuan', id);
      formData.append('jenis_dokumen', jenisDokumen);
      formData.append('keputusan', keputusan);
      formData.append('catatan_revisi', note);
      const response = await apiRequest('review_process.php', { method: 'POST', body: formData });
      showAlert('success', response.message);
      await loadReviewTable();
    } catch (error) {
      button.disabled = false;
      showAlert('error', error.message);
    }
  });

  if (registrationList) {
    bindFieldValidationFeedback(registrationList);
    registrationList.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-registration-id]');
      if (!button) return;

      const id = button.dataset.registrationId;
      const decision = button.dataset.registrationDecision;
      const noteField = document.getElementById(`registration_note_${id}`);
      const note = noteField.value.trim();
      if (decision === 'Tolak' && !note) {
        hideAlert();
        setFieldError(noteField, 'Isi alasan sebelum menolak pendaftaran.');
        noteField.scrollIntoView({ behavior: 'smooth', block: 'center' });
        noteField.focus();
        return;
      }
      clearFieldError(noteField);

      button.disabled = true;
      try {
        const formData = new FormData();
        formData.append('id_organisasi', id);
        formData.append('keputusan', decision);
        formData.append('catatan_verifikasi', note);
        const result = await apiRequest('organization_registration_review.php', {
          method: 'POST',
          body: formData
        });
        showAlert('success', result.message);
        await loadReviewTable();
      } catch (error) {
        button.disabled = false;
        showAlert('error', error.message);
      }
    });
  }

  const templateForm = document.getElementById('templateForm');
  if (templateForm) {
    templateForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        const response = await apiRequest('template_upload.php', {
          method: 'POST',
          body: new FormData(templateForm)
        });
        showAlert('success', response.message);
        templateForm.reset();
        await loadReviewTable();
      } catch (error) {
        showAlert('error', error.message);
      }
    });
  }

  await loadReviewTable();
});
