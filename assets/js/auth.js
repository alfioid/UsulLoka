document.addEventListener('DOMContentLoaded', async () => {
  try {
    const session = await apiRequest('session_check.php');
    redirectByRole(session.user.role);
  } catch (error) {
    if (error.status !== 401) showAlert('error', error.message);
  }

  const form = document.getElementById('loginForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const formData = new FormData(form);
      const res = await apiRequest('login.php', { method: 'POST', body: formData });
      redirectByRole(res.user.role);
    } catch (err) {
      showAlert('error', err.message);
    }
  });
});