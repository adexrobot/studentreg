(function () {
  const form = document.getElementById('loginForm');
  const loginBtn = document.getElementById('loginBtn');
  const loginError = document.getElementById('loginError');

  fetch('/api/admin/session', { credentials: 'same-origin' })
    .then((r) => r.json())
    .then((data) => {
      if (data.authenticated) window.location.href = '/admin';
    })
    .catch(() => {});

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');
    loginBtn.disabled = true;

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          username: document.getElementById('username').value.trim(),
          password: document.getElementById('password').value,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        loginError.textContent = data.error || 'Login failed.';
        loginError.classList.remove('hidden');
        return;
      }
      window.location.href = '/admin';
    } catch {
      loginError.textContent = 'Network error. Please try again.';
      loginError.classList.remove('hidden');
    } finally {
      loginBtn.disabled = false;
    }
  });
})();
