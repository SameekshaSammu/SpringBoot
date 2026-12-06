/* Boarding Desk - Vanilla JS client for /api/v1/bus-bookings */
(() => {
  'use strict';

  // When index.html is opened from disk (file://) or a dev server on another port,
  // talk to the Spring Boot server directly. When served by Spring Boot, use the same origin.
  const DEV_PORTS = ['5500', '5501', '3000', '5173', '8000', '8081'];
  const ORIGIN = (location.protocol === 'file:' || DEV_PORTS.includes(location.port))
    ? 'http://localhost:8080' : '';
  const API = ORIGIN + '/api/v1/bus-bookings';
  const MIN_SEAT = 1, MAX_SEAT = 50, TOTAL_SEATS = 50;
  const NAME_REGEX = /^[A-Za-z]+$/;
  const FIELDS = ['passengerName', 'busNumber', 'source', 'destination', 'travelDate', 'seatNumber', 'ticketFare'];

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    tickets: [],
    view: { label: null, load: () => api(''), empty: 'No tickets yet' },
    editingId: null,
    deleteTarget: null,
    bookedSeats: [],
    seatRequest: 0,
    highlightId: null
  };

  /* ------------------------------------------------------------ helpers */
  class ApiError extends Error {
    constructor(message, status, fieldErrors) {
      super(message);
      this.status = status;
      this.fieldErrors = fieldErrors || null;
    }
  }

  const logRows = [];
  function logCall(method, path, status, ms) {
    logRows.unshift({ method, path, status, ms });
    if (logRows.length > 8) logRows.pop();
    $('#logList').innerHTML = logRows.map(r => {
      const ok = r.status >= 200 && r.status < 300;
      return `<li><span class="verb verb-${r.method.toLowerCase()}">${r.method}</span>
        <code>${esc(r.path)}</code>
        <span class="code ${ok ? 'code-ok' : 'code-bad'}">${r.status || 'offline'}</span>
        <span class="ms">${r.ms} ms</span></li>`;
    }).join('');
  }

  function setOnline(on) {
    const el = $('#apiStatus');
    el.classList.toggle('online', on);
    el.classList.toggle('offline', !on);
    el.textContent = on ? 'API connected' : 'API offline';
  }

  async function api(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const started = performance.now();
    let res;
    try {
      res = await fetch(API + path, {
        headers: { 'Accept': 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
        ...options
      });
    } catch (e) {
      setOnline(false);
      logCall(method, '/api/v1/bus-bookings' + path, 0, Math.round(performance.now() - started));
      throw new ApiError(`Cannot reach the server at ${ORIGIN || location.origin}. Start the Spring Boot app (mvn spring-boot:run) and try again.`, 0);
    }
    setOnline(true);
    logCall(method, '/api/v1/bus-bookings' + path.split('?')[0], res.status, Math.round(performance.now() - started));
    if (!res.ok) {
      let body = null;
      try { body = await res.json(); } catch (e) { /* empty or non-JSON error body */ }
      throw new ApiError((body && body.message) || `Request failed (${res.status}).`, res.status, body && body.fieldErrors);
    }
    if (res.status === 204) return null;           // DELETE returns no body
    return res.json();
  }

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
  const fmtMoney = (n) => money.format(Number(n) || 0);
  const fmtDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const todayISO = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };

  function toast(message, ok = true) {
    const el = document.createElement('div');
    el.className = `toast align-items-center ${ok ? 'toast-ok' : 'toast-bad'}`;
    el.setAttribute('role', ok ? 'status' : 'alert');
    el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(message)}</div>
      <button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
    $('#toastHost').appendChild(el);
    const t = new bootstrap.Toast(el, { delay: ok ? 3200 : 6000 });
    el.addEventListener('hidden.bs.toast', () => el.remove());
    t.show();
  }

  function countUp(el, target, formatter) {
    const fmt = formatter || (n => Math.round(n).toLocaleString('en-IN'));
    if (reduceMotion) { el.textContent = fmt(target); return; }
    const start = performance.now(), dur = 900;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      el.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* -------------------------------------------------------- route strip */
  function playRoute(from, to) {
    if (from) $('#stripFrom').textContent = from;
    if (to) $('#stripTo').textContent = to;
    const bus = $('#stripBus');
    bus.classList.remove('drive');
    void bus.getBoundingClientRect();              // restart the CSS animation
    bus.classList.add('drive');
  }

  /* ------------------------------------------------------------ summary */
  async function loadSummary() {
    try {
      const s = await api('/reports/summary');
      countUp($('#statTickets'), s.totalTickets);
      countUp($('#statRevenue'), s.totalRevenue, n => fmtMoney(n).replace(/\.00$/, ''));
      countUp($('#statBuses'), s.busCount);
      countUp($('#statRoutes'), s.routeCount);
    } catch (e) { /* header numbers are optional */ }
  }

  /* -------------------------------------------------------------- table */
  async function refresh() {
    $('#loading').hidden = false;
    $('#emptyState').hidden = true;
    try {
      state.tickets = await state.view.load();
      renderTable();
    } catch (e) {
      state.tickets = [];
      renderTable();
      toast(e.message, false);
    } finally {
      $('#loading').hidden = true;
    }
  }

  function renderTable() {
    const body = $('#ticketBody');
    body.innerHTML = state.tickets.map(t => `
      <tr data-id="${t.bookingId}" class="${t.bookingId === state.highlightId ? 'row-new' : ''}">
        <td>#${t.bookingId}</td>
        <td class="fw-semibold">${esc(t.passengerName)}</td>
        <td><span class="bus-tag">${esc(t.busNumber)}</span></td>
        <td class="route-cell">${esc(t.source)}<i class="bi bi-arrow-right"></i>${esc(t.destination)}</td>
        <td>${esc(fmtDate(t.travelDate))}</td>
        <td class="text-center"><span class="seat-chip">${esc(t.seatNumber)}</span></td>
        <td class="text-end fare">${esc(fmtMoney(t.ticketFare))}</td>
        <td><div class="row-actions">
          <button class="btn btn-outline-ink" data-act="pass" title="GET one ticket"><i class="bi bi-ticket-perforated"></i> Pass</button>
          <button class="btn btn-outline-ink" data-act="edit" title="PUT /{id}"><i class="bi bi-pencil"></i> Edit</button>
          <button class="btn btn-outline-danger" data-act="cancel" title="DELETE /{id}"><i class="bi bi-x-circle"></i> Cancel</button>
        </div></td>
      </tr>`).join('');
    state.highlightId = null;

    const bar = $('#resultBar');
    if (state.view.label) {
      bar.hidden = false;
      const n = state.tickets.length;
      $('#resultText').textContent = `${n} ticket${n === 1 ? '' : 's'} found for ${state.view.label}`;
    } else {
      bar.hidden = true;
    }

    const empty = state.tickets.length === 0;
    $('#emptyState').hidden = !empty;
    $('.ticket-table-wrap').hidden = empty;
    if (empty) {
      $('#emptyTitle').textContent = state.view.label ? 'No matching tickets' : 'No tickets yet';
      $('#emptyHint').textContent = state.view.label ? 'Check the spelling or try another search.' : 'Book the first ticket to see it here.';
    }
  }

  $('#ticketBody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = Number(btn.closest('tr').dataset.id);
    const ticket = state.tickets.find(t => t.bookingId === id);
    if (!ticket) return;
    if (btn.dataset.act === 'edit') openTicketModal(ticket);
    if (btn.dataset.act === 'cancel') openDeleteModal(ticket);
    if (btn.dataset.act === 'pass') openPass(ticket);
  });

  /* ----------------------------------------------------------- reports */
  function setView(label, load) {
    state.view = { label, load };
    return refresh();
  }

  function showAll() {
    state.view = { label: null, load: () => api('') };
    return refresh();
  }

  $('#refreshBtn').addEventListener('click', () => { showAll(); loadSummary(); });
  $('#clearResultBtn').addEventListener('click', () => {
    bootstrap.Tab.getOrCreateInstance($('#tab-all')).show();
    showAll();
  });
  $('#tab-all').addEventListener('shown.bs.tab', showAll);

  $('#routeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const source = $('#rSource').value.trim(), dest = $('#rDest').value.trim();
    if (!source || !dest) return toast('Enter both the From and To cities.', false);
    const qs = new URLSearchParams({ source, dest });
    playRoute(source, dest);
    setView(`route ${source} to ${dest}`, () => api('/reports/route?' + qs));
  });

  $('#dateForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const travelDate = $('#dDate').value;
    if (!travelDate) return toast('Choose a travel date.', false);
    const qs = new URLSearchParams({ travelDate });
    setView(`travel date ${fmtDate(travelDate)}`, () => api('/reports/date?' + qs));
  });

  $('#passengerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const passengerName = $('#pName').value.trim();
    if (!passengerName) return toast('Enter the passenger name.', false);
    const qs = new URLSearchParams({ passengerName });
    setView(`passenger ${passengerName}`, () => api('/reports/passenger?' + qs));
  });

  /* -------------------------------------------------------- book / edit */
  const ticketModalEl = $('#ticketModal');
  const ticketModal = new bootstrap.Modal(ticketModalEl);
  const form = $('#ticketForm');

  function buildSeatGrid() {
    let html = '';
    for (let i = 0; i < TOTAL_SEATS; i++) {
      const col = i % 5;
      if (col === 2) html += '<span class="aisle" aria-hidden="true"></span>';
      html += `<button type="button" class="seat" data-seat="${i + 1}" aria-label="Seat ${i + 1}">${i + 1}</button>`;
    }
    $('#seatGrid').innerHTML = html;
  }

  function clearErrors() {
    $('#formAlert').classList.add('d-none');
    FIELDS.forEach(f => $('#' + f).classList.remove('is-invalid'));
    $$('.invalid-feedback', form).forEach(el => { el.textContent = ''; });
  }

  function showFieldErrors(errors) {
    Object.entries(errors || {}).forEach(([field, msg]) => {
      const input = document.getElementById(field);
      if (!input) return;
      input.classList.add('is-invalid');
      const fb = $(`.invalid-feedback[data-for="${field}"]`, form);
      if (fb) fb.textContent = msg;
    });
  }

  function showFormAlert(msg) {
    const a = $('#formAlert');
    a.textContent = msg;
    a.classList.remove('d-none');
  }

  function openTicketModal(ticket) {
    state.editingId = ticket ? ticket.bookingId : null;
    form.reset();
    clearErrors();
    $('#travelDate').min = todayISO();
    $('#ticketModalTitle').textContent = ticket ? `Edit ticket #${ticket.bookingId}` : 'Book a ticket';
    $('#saveLabel').textContent = ticket ? 'Save changes' : 'Confirm booking';
    $('#saveVerb').textContent = ticket ? 'PUT' : 'POST';
    $('#saveVerb').className = 'verb verb-' + (ticket ? 'put' : 'post');
    if (ticket) FIELDS.forEach(f => { $('#' + f).value = ticket[f] ?? ''; });
    state.bookedSeats = [];
    paintSeats();
    ticketModal.show();
    refreshSeats();
    const from = $('#source').value || $('#stripFrom').textContent;
    const to = $('#destination').value || $('#stripTo').textContent;
    if (ticket) playRoute(from, to);
  }

  $('#newTicketBtn').addEventListener('click', () => openTicketModal(null));
  $('#heroBookBtn').addEventListener('click', () => openTicketModal(null));
  ticketModalEl.addEventListener('shown.bs.modal', () => $('#passengerName').focus());

  // Seat map
  function paintSeats() {
    const selected = parseInt($('#seatNumber').value, 10);
    $$('.seat').forEach(btn => {
      const n = Number(btn.dataset.seat);
      const taken = state.bookedSeats.includes(n);
      btn.disabled = taken;
      btn.classList.toggle('selected', n === selected && !taken);
      btn.setAttribute('aria-pressed', String(n === selected && !taken));
      btn.setAttribute('aria-label', `Seat ${n}${taken ? ', taken' : ''}`);
    });
  }

  async function refreshSeats() {
    const busNumber = $('#busNumber').value.trim();
    const travelDate = $('#travelDate').value;
    const note = $('#seatNote');
    if (!busNumber || !travelDate) {
      state.bookedSeats = [];
      paintSeats();
      note.textContent = 'Enter the bus number and travel date to see which seats are taken.';
      return;
    }
    const ticketNo = ++state.seatRequest;
    const params = { busNumber, travelDate };
    if (state.editingId) params.excludeId = state.editingId;
    try {
      const seats = await api('/seats?' + new URLSearchParams(params));
      if (ticketNo !== state.seatRequest) return;   // a newer request replaced this one
      state.bookedSeats = seats;
      paintSeats();
      note.textContent = seats.length
        ? `${seats.length} of ${TOTAL_SEATS} seats already taken on ${busNumber.toUpperCase()} for ${fmtDate(travelDate)}.`
        : `All ${TOTAL_SEATS} seats are free on ${busNumber.toUpperCase()} for ${fmtDate(travelDate)}.`;
    } catch (e) {
      note.textContent = e.message;
    }
  }

  // Real-time passenger name validation: letters (A-Z, a-z) only
  $('#passengerName').addEventListener('input', (e) => {
    const input = e.target;
    const raw = input.value;
    const cleaned = raw.replace(/[^A-Za-z]/g, '');
    const fb = $(`.invalid-feedback[data-for="passengerName"]`, form);
    if (raw !== cleaned) {
      input.value = cleaned;
      input.classList.add('is-invalid');
      if (fb) fb.textContent = 'Only letters (A-Z, a-z) are allowed. Numbers, spaces, and special characters were removed.';
    } else if (!cleaned) {
      input.classList.add('is-invalid');
      if (fb) fb.textContent = 'Enter the passenger name (letters A-Z, a-z only).';
    } else {
      input.classList.remove('is-invalid');
      if (fb) fb.textContent = '';
    }
  });

  let seatTimer;
  const debouncedSeats = () => { clearTimeout(seatTimer); seatTimer = setTimeout(refreshSeats, 300); };
  $('#busNumber').addEventListener('input', debouncedSeats);
  $('#travelDate').addEventListener('change', refreshSeats);
  $('#seatNumber').addEventListener('input', paintSeats);

  $('#seatGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.seat');
    if (!btn || btn.disabled) return;
    $('#seatNumber').value = btn.dataset.seat;
    $('#seatNumber').classList.remove('is-invalid');
    paintSeats();
    btn.classList.remove('pop');
    void btn.offsetWidth;
    btn.classList.add('pop');
  });

  // Route strip follows the form
  const stripFromForm = () => {
    const s = $('#source').value.trim(), d = $('#destination').value.trim();
    if (s && d) playRoute(s, d);
  };
  $('#source').addEventListener('change', stripFromForm);
  $('#destination').addEventListener('change', stripFromForm);

  // Validation (mirrors the backend rules)
  function readForm() {
    const seat = $('#seatNumber').value.trim();
    const fare = $('#ticketFare').value.trim();
    return {
      passengerName: $('#passengerName').value,
      busNumber: $('#busNumber').value.trim().replace(/\s+/g, ' ').toUpperCase(),
      source: $('#source').value.trim().replace(/\s+/g, ' '),
      destination: $('#destination').value.trim().replace(/\s+/g, ' '),
      travelDate: $('#travelDate').value,
      seatNumber: seat === '' ? null : Number(seat),
      ticketFare: fare === '' ? null : Number(fare)
    };
  }

  function validate(p) {
    const e = {};
    if (!p.passengerName) e.passengerName = 'Enter the passenger name.';
    else if (!NAME_REGEX.test(p.passengerName)) e.passengerName = 'Passenger name must contain only letters (A-Z, a-z) with no numbers, spaces, or special characters.';
    else if (p.passengerName.length > 100) e.passengerName = 'Use 100 characters or fewer.';
    if (!p.busNumber) e.busNumber = 'Enter the bus number.';
    else if (p.busNumber.length > 20) e.busNumber = 'Use 20 characters or fewer.';
    if (!p.source) e.source = 'Enter the boarding city.';
    else if (p.source.length > 50) e.source = 'Use 50 characters or fewer.';
    if (!p.destination) e.destination = 'Enter the destination city.';
    else if (p.destination.length > 50) e.destination = 'Use 50 characters or fewer.';
    if (p.source && p.destination && p.source.toLowerCase() === p.destination.toLowerCase()) {
      e.destination = 'Destination must be different from the source.';
    }
    if (!p.travelDate) e.travelDate = 'Choose a travel date.';
    else if (p.travelDate < todayISO()) e.travelDate = 'Travel date cannot be in the past.';
    if (p.seatNumber === null || !Number.isInteger(p.seatNumber) || p.seatNumber < MIN_SEAT || p.seatNumber > MAX_SEAT) {
      e.seatNumber = `Seat number must be a whole number from ${MIN_SEAT} to ${MAX_SEAT}.`;
    } else if (state.bookedSeats.includes(p.seatNumber)) {
      e.seatNumber = 'This seat is already taken. Pick a free seat.';
    }
    if (p.ticketFare === null || !Number.isFinite(p.ticketFare) || p.ticketFare <= 0) {
      e.ticketFare = 'Enter a fare greater than 0.';
    }
    return e;
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    clearErrors();
    const payload = readForm();
    const errors = validate(payload);
    if (Object.keys(errors).length) {
      showFieldErrors(errors);
      const first = FIELDS.find(f => errors[f]);
      if (first) $('#' + first).focus();
      return;
    }

    const editing = state.editingId;
    setSaving(true);
    try {
      const saved = await api(editing ? `/${editing}` : '', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      ticketModalEl.addEventListener('hidden.bs.modal', () => { if (!editing) openPass(saved); }, { once: true });
      ticketModal.hide();
      state.highlightId = saved.bookingId;
      toast(editing ? `Ticket #${saved.bookingId} updated.` : `Ticket #${saved.bookingId} booked for ${saved.passengerName}.`);
      playRoute(saved.source, saved.destination);
      await refresh();
      loadSummary();
    } catch (e) {
      showFormAlert(e.message);
      showFieldErrors(e.fieldErrors);
      if (e.status === 409) refreshSeats();
    } finally {
      setSaving(false);
    }
  });

  function setSaving(on) {
    $('#saveBtn').disabled = on;
    $('#saveSpinner').classList.toggle('d-none', !on);
  }

  /* ------------------------------------------------------------- cancel */
  const deleteModalEl = $('#deleteModal');
  const deleteModal = new bootstrap.Modal(deleteModalEl);

  function openDeleteModal(ticket) {
    state.deleteTarget = ticket;
    $('#deleteAlert').classList.add('d-none');
    $('#deleteText').textContent =
      `Ticket #${ticket.bookingId} for ${ticket.passengerName} (seat ${ticket.seatNumber} on ${ticket.busNumber}, ${fmtDate(ticket.travelDate)}) will be cancelled and the seat released.`;
    deleteModal.show();
  }

  $('#confirmDeleteBtn').addEventListener('click', async () => {
    const t = state.deleteTarget;
    if (!t) return;
    const btn = $('#confirmDeleteBtn');
    btn.disabled = true;
    try {
      await api(`/${t.bookingId}`, { method: 'DELETE' });   // 204: no body to parse
      deleteModal.hide();
      toast(`Ticket #${t.bookingId} cancelled.`);
      await refresh();
      loadSummary();
    } catch (e) {
      const a = $('#deleteAlert');
      a.textContent = e.message;
      a.classList.remove('d-none');
      if (e.status === 404) refresh();
    } finally {
      btn.disabled = false;
    }
  });

  /* ------------------------------------------------------- boarding pass */
  const passModal = new bootstrap.Modal($('#passModal'));

  function barcode(id) {
    let seed = (Number(id) * 9301 + 49297) % 233280, html = '';
    for (let i = 0; i < 28; i++) {
      seed = (seed * 9301 + 49297) % 233280;
      html += `<span style="width:${1 + (seed % 4)}px"></span>`;
    }
    return html;
  }

  function openPass(t) {
    $('#passBody').innerHTML = `
      <article class="pass" aria-label="Boarding pass for ${esc(t.passengerName)}">
        <div class="pass-main">
          <div class="pass-top"><span>Boarding Desk</span><span>Ticket #${esc(t.bookingId)}</span></div>
          <div class="pass-route">
            <div><small>From</small><strong>${esc(t.source)}</strong></div>
            <span class="pass-link"></span>
            <div class="text-end"><small>To</small><strong>${esc(t.destination)}</strong></div>
          </div>
          <dl class="pass-grid">
            <div><dt>Passenger</dt><dd>${esc(t.passengerName)}</dd></div>
            <div><dt>Bus</dt><dd>${esc(t.busNumber)}</dd></div>
            <div><dt>Travel date</dt><dd>${esc(fmtDate(t.travelDate))}</dd></div>
            <div><dt>Fare paid</dt><dd>${esc(fmtMoney(t.ticketFare))}</dd></div>
          </dl>
        </div>
        <div class="pass-stub">
          <span class="stub-seat-label">Seat</span>
          <span class="stub-seat">${esc(t.seatNumber)}</span>
          <div class="barcode" aria-hidden="true">${barcode(t.bookingId)}</div>
        </div>
        <span class="stamp">CONFIRMED</span>
      </article>`;
    passModal.show();
  }

  /* --------------------------------------------------------------- start */
  buildSeatGrid();
  playRoute();
  refresh();
  loadSummary();
})();
