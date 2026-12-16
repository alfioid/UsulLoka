document.addEventListener('DOMContentLoaded', async () => {
  const identityFields = document.getElementById('identityFields');
  const roleFields = document.getElementById('roleFields');
  const profileForm = document.getElementById('profileForm');
  const passwordForm = document.getElementById('passwordForm');
  let accountUser = null;

  const field = (name, label, value, options = {}) => {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const input = document.createElement('input');
    input.name = name;
    input.type = options.type || 'text';
    input.value = value ?? '';
    input.maxLength = options.maxLength || 100;
    if (options.required !== false) input.required = true;
    if (options.min !== undefined) input.min = String(options.min);
    if (options.max !== undefined) input.max = String(options.max);
    if (options.minLength !== undefined) input.minLength = options.minLength;
    if (options.autocomplete) input.autocomplete = options.autocomplete;
    wrapper.append(input);
    return wrapper;
  };

  const renderProfile = (user, registration) => {
    accountUser = user;
    identityFields.replaceChildren();
    roleFields.replaceChildren();
    document.getElementById('roleLabel').textContent = `Masuk sebagai ${user.role}.`;
    identityFields.append(
      field('nama', user.role === 'organisasi' ? 'Nama ketua / pemilik akun' : 'Nama', user.nama, { autocomplete: 'name' }),
      field('username', 'Username', user.username, { minLength: 3, maxLength: 50, autocomplete: 'username' }),
      field('no_hp', user.role === 'organisasi' ? 'Kontak ketua / telepon akun' : 'Nomor telepon akun', user.no_hp || (
        registration && user.role === 'pembina' ? registration.no_hp_pembina
          : registration && user.role === 'organisasi' ? registration.no_hp_ketua
            : ''
      ), {
        type: 'tel',
        maxLength: 30,
        required: user.role !== 'kemahasiswaan',
        autocomplete: 'tel'
      })
    );

    if (user.role === 'organisasi' && registration) {
      const grid = document.createElement('div');
      grid.className = 'settings-grid';
      grid.append(
        field('nama_organisasi', 'Nama organisasi', registration.nama_organisasi),
        field('fakultas', 'Fakultas', registration.fakultas),
        field('program_studi', 'Program studi / departemen', registration.program_studi),
        field('tahun_berdiri', 'Tahun berdiri', registration.tahun_berdiri, {
          type: 'number', min: 1900, max: new Date().getFullYear()
        }),
        field('jumlah_anggota', 'Jumlah anggota', registration.jumlah_anggota, {
          type: 'number', min: 1, max: 100000
        }),
        field('nama_wakil_ketua', 'Nama wakil ketua', registration.nama_wakil_ketua),
        field('nama_sekretaris', 'Nama sekretaris', registration.nama_sekretaris),
        field('nama_bendahara', 'Nama bendahara', registration.nama_bendahara),
        field('nama_pembina', 'Nama Pembina', registration.nama_pembina),
        field('no_hp_pembina', 'Kontak Pembina', registration.no_hp_pembina, { type: 'tel', maxLength: 30 })
      );
      roleFields.append(grid);
    } else if (user.role === 'pembina' && registration) {
      const grid = document.createElement('div');
      grid.className = 'settings-grid';
      grid.append(field('no_hp_ketua', 'Kontak organisasi / ketua', registration.no_hp_ketua, { type: 'tel', maxLength: 30 }));
      roleFields.append(grid);
    }

    document.getElementById('passwordRequired').classList.toggle('hidden', !user.must_change_password);
    const dashboard = document.getElementById('dashboardLink');
    const dashboardPaths = {
      organisasi: 'dashboard_org.html',
      pembina: 'dashboard_pembina.html',
      kemahasiswaan: 'dashboard_kemahasiswaan.html'
    };
    dashboard.href = dashboardPaths[user.role] || '#';
    dashboard.classList.remove('hidden');
  };

  try {
    const response = await apiRequest('account_settings.php');
    renderProfile(response.user, response.registration);
  } catch (error) {
    showAlert('error', error.message);
    if (error.status === 401) {
      window.setTimeout(() => { window.location.href = '../index.html'; }, 1200);
    }
    return;
  }

  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAlert();
    if (!profileForm.reportValidity()) return;
    const button = profileForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const response = await apiRequest('account_settings.php', {
        method: 'POST',
        body: new FormData(profileForm)
      });
      renderProfile(response.user, response.registration);
      showAlert('success', 'Profil berhasil diperbarui.');
    } catch (error) {
      showAlert('error', error.message);
    } finally {
      button.disabled = false;
    }
  });

  passwordForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAlert();
    if (!passwordForm.reportValidity()) return;
    const button = passwordForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const response = await apiRequest('password_change.php', {
        method: 'POST',
        body: new FormData(passwordForm)
      });
      accountUser = response.user;
      document.getElementById('passwordRequired').classList.add('hidden');
      passwordForm.reset();
      showAlert('success', 'Kata sandi berhasil diganti.');
      const dashboard = document.getElementById('dashboardLink');
      if (accountUser && accountUser.must_change_password === 0) {
        dashboard.classList.remove('hidden');
      }
    } catch (error) {
      showAlert('error', error.message);
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    try {
      await apiRequest('logout.php', { method: 'POST' });
      window.location.href = '../index.html';
    } catch (error) {
      showAlert('error', error.message);
    }
  });
});
