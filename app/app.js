// Statistik Indonesia — all controls work offline, no network, no libraries.
(function () {
  'use strict';
  function on(id, ev, fn) { var el = document.getElementById(id); if (el) el.addEventListener(ev, fn); }

  // Sortable tables: click a <th data-sort> to sort its table numerically or alphabetically.
  document.querySelectorAll('table[data-sortable]').forEach(function (table) {
    var dir = 1;
    table.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var idx = Number(th.getAttribute('data-sort'));
        var tbody = table.querySelector('tbody');
        var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
        var numeric = rows.every(function (r) { return !isNaN(parseFloat(r.cells[idx].textContent.replace(/[^0-9.\-]/g, ''))); });
        rows.sort(function (a, b) {
          var av = a.cells[idx].textContent.trim(), bv = b.cells[idx].textContent.trim();
          var cmp = numeric
            ? parseFloat(av.replace(/[^0-9.\-]/g, '')) - parseFloat(bv.replace(/[^0-9.\-]/g, ''))
            : av.localeCompare(bv);
          return cmp * dir;
        });
        rows.forEach(function (r) { tbody.appendChild(r); });
        table.querySelectorAll('th').forEach(function (h) { h.classList.remove('sorted-asc', 'sorted-desc'); });
        th.classList.add(dir === 1 ? 'sorted-asc' : 'sorted-desc');
        dir = -dir;
      });
    });
  });

  // Live search: filters rows of the table named in data-target.
  document.querySelectorAll('input[data-search]').forEach(function (input) {
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      var table = document.getElementById(input.getAttribute('data-search'));
      if (!table) return;
      var shown = 0;
      table.querySelectorAll('tbody tr').forEach(function (tr) {
        var hit = tr.textContent.toLowerCase().indexOf(q) !== -1;
        tr.classList.toggle('hidden', !hit);
        if (hit) shown++;
      });
      var count = document.getElementById(input.getAttribute('data-search') + '-count');
      if (count) count.textContent = shown + ' of ' + table.querySelectorAll('tbody tr').length + ' rows shown';
    });
  });

  // Tabs: buttons with data-tab switch the panel with the matching data-panel.
  document.querySelectorAll('[data-tabs]').forEach(function (group) {
    group.querySelectorAll('button[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        group.querySelectorAll('button[data-tab]').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var scope = group.getAttribute('data-tabs');
        document.querySelectorAll('[data-panel-group="' + scope + '"]').forEach(function (panel) {
          panel.classList.toggle('hidden', panel.getAttribute('data-panel') !== btn.getAttribute('data-tab'));
        });
      });
    });
  });

  // Select filter: options with data-show hide/show rows by a cell value.
  document.querySelectorAll('select[data-filter]').forEach(function (sel) {
    sel.addEventListener('change', function () {
      var table = document.getElementById(sel.getAttribute('data-filter'));
      if (!table) return;
      var col = Number(sel.getAttribute('data-col') || 0);
      var want = sel.value;
      table.querySelectorAll('tbody tr').forEach(function (tr) {
        var cell = tr.cells[col] ? tr.cells[col].textContent.trim() : '';
        tr.classList.toggle('hidden', want !== 'all' && cell !== want);
      });
    });
  });

  // Unit toggle for the GDP-per-capita figure on the economy page.
  on('gdp-unit', 'change', function (e) {
    var usd = document.getElementById('gdp-pc-usd');
    var idr = document.getElementById('gdp-pc-idr');
    if (!usd || !idr) return;
    var showIdr = e.target.value === 'idr';
    usd.classList.toggle('hidden', showIdr);
    idr.classList.toggle('hidden', !showIdr);
  });
})();
