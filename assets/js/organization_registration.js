document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registrationForm');
  const yearField = form.elements.tahun_berdiri;
  yearField.max = String(new Date().getFullYear());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAlert();
    if (!form.reportValidity()) return;

    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    try {
      const result = await apiRequest('organization_register.php', {
        method: 'POST',
        body: new FormData(form)
      });
      const credentials = result.credentials;
      const cards = document.getElementById('credentialCards');
      [
        ['Akun bersama organisasi', credentials.organization],
        ['Akun Pembina', credentials.advisor]
      ].forEach(([title, account]) => {
        const card = document.createElement('article');
        card.className = 'credential-card';
        const heading = document.createElement('h3');
        heading.textContent = title;
        const username = document.createElement('p');
        username.append('Username: ');
        const usernameCode = document.createElement('code');
        usernameCode.textContent = account.username;
        username.append(usernameCode);
        const password = document.createElement('p');
        password.append('Kata sandi sementara: ');
        const passwordCode = document.createElement('code');
        passwordCode.textContent = account.temporary_password;
        password.append(passwordCode);
        card.append(heading, username, password);
        cards.append(card);
      });
      form.classList.add('hidden');
      document.getElementById('credentialsNotice').classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      showAlert('error', error.message);
      submitButton.disabled = false;
    }
  });
});
