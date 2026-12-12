/* Web mẫu cho project demo (S.6.1): đăng nhập, menu, bảng, form tạo mới có ô bắt buộc. Dữ liệu nằm trong localStorage của trình duyệt. */
(function () {
  var SEED = [
    { code: 'C0001', name: 'An Phat Trading', city: 'Hanoi', status: 'Active' },
    { code: 'C0002', name: 'Binh Minh Logistics', city: 'Ho Chi Minh', status: 'Active' },
    { code: 'C0003', name: 'Cuu Long Foods', city: 'Ho Chi Minh', status: 'Inactive' },
    { code: 'C0004', name: 'Da Nang Seafood', city: 'Da Nang', status: 'Active' },
    { code: 'C0005', name: 'Hong Ha Textile', city: 'Hanoi', status: 'Inactive' },
  ];
  window.demo = {
    user: function () { return localStorage.getItem('demoUser'); },
    guard: function () { if (!this.user()) location.replace('/login'); },
    customers: function () { return SEED.concat(JSON.parse(localStorage.getItem('demoCustomers') || '[]')); },
    addCustomer: function (c) {
      var extra = JSON.parse(localStorage.getItem('demoCustomers') || '[]');
      c.code = 'C' + String(SEED.length + extra.length + 1).padStart(4, '0');
      c.status = 'Active';
      extra.push(c);
      localStorage.setItem('demoCustomers', JSON.stringify(extra));
      return c;
    },
    shell: function (active) {
      var h = document.createElement('header');
      h.innerHTML = '<strong>Demo Shop</strong><span><span id="who"></span> <button type="button" id="signout">Sign out</button></span>';
      document.body.prepend(h);
      document.getElementById('who').textContent = this.user() || '';
      document.getElementById('signout').onclick = function () { localStorage.removeItem('demoUser'); location.href = '/login'; };
      var nav = document.querySelector('nav');
      nav.setAttribute('aria-label', 'Main menu');
      nav.innerHTML = '<a href="/customers">Customers</a><a href="/orders">Orders</a>';
      nav.querySelectorAll('a').forEach(function (a) { if (a.textContent === active) a.setAttribute('aria-current', 'page'); });
    },
    toast: function (text) {
      var t = document.createElement('div');
      t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
      document.body.appendChild(t);
      setTimeout(function () { t.remove(); }, 4000);
    },
  };
})();
