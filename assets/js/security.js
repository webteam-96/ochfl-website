// Simple CSRF token helper for static sites
(function () {
  function generateToken() {
    const array = new Uint8Array(32);
    (window.crypto || window.msCrypto).getRandomValues(array);
    return btoa(String.fromCharCode.apply(null, array)).replace(/[^a-zA-Z0-9]/g, '');
  }

  function getToken() {
    let token = sessionStorage.getItem('ochfl_csrf');
    if (!token) {
      token = generateToken();
      sessionStorage.setItem('ochfl_csrf', token);
    }
    return token;
  }

  function injectTokens() {
    const token = getToken();
    const forms = document.querySelectorAll('form');
    forms.forEach(function (form) {
      if (form.querySelector('input[name="csrf_token"]')) return;
      const hidden = document.createElement('input');
      hidden.type = 'hidden';
      hidden.name = 'csrf_token';
      hidden.value = token;
      form.appendChild(hidden);
    });
  }

  function attachValidation() {
    document.addEventListener('submit', function (e) {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      const tokenInput = form.querySelector('input[name="csrf_token"]');
      const expected = sessionStorage.getItem('ochfl_csrf');
      if (!tokenInput || !expected || tokenInput.value !== expected) {
        e.preventDefault();
        alert('Security validation failed. Please refresh the page and try again.');
      }
    }, true);
  }

  document.addEventListener('DOMContentLoaded', function () {
    injectTokens();
    attachValidation();
  });
})();


