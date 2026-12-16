document.addEventListener('DOMContentLoaded', async () => {
  try {
    const session = await apiRequest('session_check.php');
    redirectByRole(session.user.role, session.user.must_change_password);
  } catch (error) {
    if (error.status !== 401) showAlert('error', error.message);
  }

  const form = document.getElementById('loginForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const formData = new FormData(form);
      const res = await apiRequest('login.php', { method: 'POST', body: formData });
      redirectByRole(res.user.role, res.user.must_change_password);
    } catch (err) {
      showAlert('error', err.message);
    }
  });
});