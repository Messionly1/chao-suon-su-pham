/* =========================================================
   Cháo Sườn Sư Phạm – logic trang
   Không cần server: đơn được tổng hợp lại để khách GỌI / NHẮN
   cho quán xác nhận (quán báo phí ship theo khoảng cách; đơn từ
   SHOP.freeShipMin được freeship trong SHOP.freeShipKm).
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const CART_KEY = 'csp_cart_v1';
  const LAST_KEY = 'csp_last_order_v1';
  const DAY_NAMES = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

  const money = (k) => (k * 1000).toLocaleString('vi-VN') + 'đ';
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const findItem = (id) => MENU.find((m) => m.id === id);
  const findOpt = (item, optId) => item?.options?.find((o) => o.id === optId);
  const priceOf = (item, optId) => (item.options ? findOpt(item, optId)?.price ?? 0 : item.price);
  const priceText = (item) => {
    if (!item.options) return item.price + 'k';
    const ps = item.options.map((o) => o.price);
    const lo = Math.min(...ps), hi = Math.max(...ps);
    return lo === hi ? lo + 'k' : `${lo}k – ${hi}k`;
  };

  /* ---------- Giờ Hà Nội (UTC+7, không đổi giờ mùa) ---------- */
  // Chế độ thử: thêm ?thu=1 vào cuối link để giả lập đang là Thứ 2, 10:30 (quán đang mở)
  const TEST_MODE = new URLSearchParams(location.search).has('thu');
  const hanoiNow = () => {
    const d = new Date(Date.now() + 7 * 3600e3);
    if (TEST_MODE) { d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7)); d.setUTCHours(10, 30); }
    return { day: d.getUTCDay(), h: d.getUTCHours(), m: d.getUTCMinutes(), date: d };
  };
  const isOpenAt = (day, minutes) =>
    SHOP.openDays.includes(day) && minutes >= SHOP.openHour * 60 && minutes < SHOP.closeHour * 60;

  const lastOrderMin = () => SHOP.closeHour * 60 - SHOP.lastOrderBeforeClose;
  const fmtMin = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  // Có nhận đơn online ngay lúc này không?
  function orderWindow() {
    const { day, h, m } = hanoiNow();
    const nowMin = h * 60 + m;
    if (!SHOP.openDays.includes(day) || nowMin < SHOP.openHour * 60) return { ok: false, reason: 'closed' };
    if (nowMin >= lastOrderMin()) return { ok: false, reason: isOpenAt(day, nowMin) ? 'late' : 'closed' };
    return { ok: true, nowMin };
  }
  function closedMessage(reason) {
    const nx = nextOpening();
    const when = !nx ? '' : nx.offset === 0 ? 'hôm nay' : nx.offset === 1 ? 'sáng mai' : DAY_NAMES[nx.day];
    return reason === 'late'
      ? `Quán ngừng nhận đặt món online từ ${fmtMin(lastOrderMin())} để kịp phục vụ. Bạn vẫn có thể gọi trực tiếp hoặc ghé quán trước ${SHOP.closeHour}h nhé! Quán mở lại lúc ${SHOP.openHour}h ${when}.`
      : `Quán đang nghỉ – mở lại lúc ${SHOP.openHour}h ${when} (Thứ 2 – Thứ 7, ${SHOP.openHour}h – ${SHOP.closeHour}h). Bạn cứ chọn món sẵn, giỏ hàng sẽ được giữ lại để đặt khi quán mở cửa.`;
  }

  function nextOpening() {
    const { day, h, m } = hanoiNow();
    const nowMin = h * 60 + m;
    for (let i = 0; i < 8; i++) {
      const d = (day + i) % 7;
      if (!SHOP.openDays.includes(d)) continue;
      if (i === 0 && nowMin >= SHOP.openHour * 60) continue;
      return { offset: i, day: d };
    }
    return null;
  }

  function renderOpenStatus() {
    const el = $('#open-status');
    const { day, h, m } = hanoiNow();
    const nowMin = h * 60 + m;
    if (isOpenAt(day, nowMin)) {
      const left = SHOP.closeHour * 60 - nowMin;
      el.className = 'status-chip status-chip--open';
      el.textContent = left <= 60 ? `● Đang mở cửa · sắp đóng lúc ${SHOP.closeHour}h` : `● Đang mở cửa · đến ${SHOP.closeHour}h tối`;
    } else {
      const nx = nextOpening();
      const when = !nx ? '' : nx.offset === 0 ? 'hôm nay' : nx.offset === 1 ? 'sáng mai' : DAY_NAMES[nx.day];
      el.className = 'status-chip status-chip--closed';
      el.textContent = `● Quán đang nghỉ · mở lại ${SHOP.openHour}h ${when}`;
    }
  }

  /* ---------- Đếm lượt truy cập (GoatCounter) ---------- */
  function initAnalytics() {
    if (!SHOP.goatcounter || TEST_MODE) return; // không đếm lượt vào bằng link thử ?thu=1
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.dataset.goatcounter = `https://${SHOP.goatcounter}.goatcounter.com/count`;
    document.head.appendChild(s);
  }
  // Ghi một "sự kiện" (đặt món, bấm gọi…) để xem trong bảng thống kê
  function track(name, title) {
    try { window.goatcounter?.count?.({ path: name, title: title || name, event: true }); } catch {}
  }

  /* ---------- Freeship ---------- */
  const FS_MIN = SHOP.freeShipMin, FS_KM = SHOP.freeShipKm;
  const freeShip = (total) => total >= FS_MIN;
  function renderShipProgress() {
    const box = $('#ship-progress');
    if (!box) return;
    const total = totalAll();
    if (!cart.length) { box.innerHTML = ''; return; }
    const pct = Math.min(100, Math.round((total / FS_MIN) * 100));
    box.innerHTML = freeShip(total)
      ? `<div class="ship-bar is-done"><p>🎉 Đơn đủ điều kiện <b>freeship</b> trong bán kính ${FS_KM}km!</p><div class="ship-bar__track"><span style="width:100%"></span></div><small>Xa hơn ${FS_KM}km quán sẽ báo phí ship khi bạn gọi xác nhận.</small></div>`
      : `<div class="ship-bar"><p>🛵 Mua thêm <b>${money(FS_MIN - total)}</b> để được <b>freeship</b> (≤${FS_KM}km)</p><div class="ship-bar__track"><span style="width:${pct}%"></span></div><small>Chưa gồm phí ship – quán báo theo khoảng cách khi bạn gọi xác nhận.</small></div>`;
  }

  /* ---------- Giỏ hàng ---------- */
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { cart = []; }
  cart = cart.filter((l) => findItem(l.id) && (!findItem(l.id).options || findOpt(findItem(l.id), l.opt)));

  const saveCart = () => { localStorage.setItem(CART_KEY, JSON.stringify(cart)); syncCartUI(); };
  const lineKey = (id, opt) => id + (opt ? '|' + opt : '');
  const countAll = () => cart.reduce((s, l) => s + l.qty, 0);
  const totalAll = () => cart.reduce((s, l) => s + priceOf(findItem(l.id), l.opt) * l.qty, 0);
  const qtyOf = (id) => cart.filter((l) => l.id === id).reduce((s, l) => s + l.qty, 0);

  function addToCart(id, opt = null, qty = 1) {
    const key = lineKey(id, opt);
    const line = cart.find((l) => lineKey(l.id, l.opt) === key);
    if (line) line.qty = Math.min(99, line.qty + qty); else cart.push({ id, opt, qty: Math.min(99, qty) });
    saveCart();
    const item = findItem(id);
    const o = findOpt(item, opt);
    toast(`Đã thêm ${qty} × ${item.name}${o ? ' (' + o.label + ')' : ''}`);
    bump();
  }
  function setQty(key, qty) {
    const line = cart.find((l) => lineKey(l.id, l.opt) === key);
    if (!line) return;
    line.qty = Math.max(0, Math.min(99, qty));
    if (line.qty === 0) cart = cart.filter((l) => l !== line);
    saveCart();
  }

  function askClearCart() {
    if (!cart.length) return;
    $('#clear-count').textContent = countAll();
    openModal($('#clear-modal'));
    setTimeout(() => $('#clear-keep').focus({ preventScroll: true }), 50);
  }
  function clearCart() {
    cart = [];
    saveCart();
    closeModal($('#clear-modal'));
    toast('Đã xoá hết món trong giỏ');
  }

  function bump() {
    $$('.cart-btn, .floating-cart').forEach((b) => {
      b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    });
  }

  function syncCartUI() {
    const n = countAll();
    $$('[data-cart-count]').forEach((e) => (e.textContent = n));
    $$('[data-cart-total]').forEach((e) => (e.textContent = money(totalAll())));
    const bar = $('#bottom-bar');
    bar.classList.toggle('is-empty', n === 0);
    bar.hidden = !$('#cart-modal').hidden;
    renderMenuQty();
    renderShipProgress();
    if (!$('#cart-modal').hidden) renderCartList();
  }

  /* ---------- Thực đơn ---------- */
  let activeCat = CATEGORIES[0].id;

  function renderTabs() {
    $('#menu-tabs').innerHTML = CATEGORIES
      .map((t) => `<button class="tab ${t.id === activeCat ? 'is-active' : ''}" type="button" data-cat="${t.id}"><img class="tab__icon" src="${t.icon}" alt="" /> ${esc(t.name)}</button>`)
      .join('');
  }
  function setActiveTab(id) {
    if (id === activeCat) return;
    activeCat = id;
    $$('#menu-tabs .tab').forEach((b) => {
      const on = b.dataset.cat === id;
      b.classList.toggle('is-active', on);
      if (on) { const bar = $('#menu-tabs'); bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }
    });
  }
  function scrollToCat(id) {
    const g = document.getElementById('nhom-' + id);
    if (!g) return;
    const offset = $('.header').offsetHeight + $('#menu-tabs').offsetHeight + 12;
    window.scrollTo({ top: g.getBoundingClientRect().top + scrollY - offset, behavior: 'smooth' });
    setActiveTab(id);
  }
  // Tự sáng tab theo nhóm món đang xem
  function watchGroups() {
    const onScroll = () => {
      const line = $('.header').offsetHeight + $('#menu-tabs').offsetHeight + 40;
      let cur = CATEGORIES[0].id;
      $$('.menu__group').forEach((g) => { if (g.getBoundingClientRect().top <= line) cur = g.dataset.group; });
      setActiveTab(cur);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function renderMenu() {
    $('#menu-grid').innerHTML = CATEGORIES
      .map((c) => {
        const items = MENU.filter((m) => m.cat === c.id);
        return `
          <div class="menu__group" id="nhom-${c.id}" data-group="${c.id}">
            <h3 class="menu__cat"><img class="menu__cat-icon" src="${c.icon}" alt="" /> ${esc(c.name)}</h3>
            <div class="menu__cards">
              ${items.map(cardHTML).join('')}
            </div>
          </div>`;
      })
      .join('');
    renderMenuQty();
  }

  function renderGallery() {
    $('#gallery').innerHTML = GALLERY
      .map((g) => `
        <figure class="gallery__item">
          <img src="${g.img}" alt="${esc(g.name)} bày tại quán" loading="lazy" />
          <figcaption>${esc(g.name)}</figcaption>
        </figure>`)
      .join('');
  }

  function cardHTML(m) {
    const opts = m.options
      ? `<p class="card__opts">${esc(m.optionLabel || 'Lựa chọn')}: ${m.options.length > 4 ? m.options.length + ' loại' : m.options.map((o) => esc(o.label)).join(' · ')}</p>`
      : '';
    return `
      <article class="card${m.desc ? '' : ' card--simple'}" data-id="${m.id}">
        <div class="card__body">
          <h4 class="card__name">${esc(m.name)}${m.badge ? ` <span class="card__badge">${esc(m.badge)}</span>` : ''}</h4>
          ${m.desc ? `<p class="card__desc">${esc(m.desc)}</p>` : ''}
          ${opts}
        </div>
        <div class="card__foot">
          <span class="card__price">${priceText(m)}</span>
          <div class="card__action" data-action-for="${m.id}"></div>
        </div>
      </article>`;
  }

  function renderMenuQty() {
    $$('[data-action-for]').forEach((box) => {
      const item = findItem(box.dataset.actionFor);
      const q = qtyOf(item.id);
      if (!item.options && q > 0) {
        box.innerHTML = `
          <div class="qty">
            <button type="button" data-dec="${item.id}" aria-label="Bớt 1">−</button>
            <span>${q}</span>
            <button type="button" data-inc="${item.id}" aria-label="Thêm 1">+</button>
          </div>`;
      } else {
        box.innerHTML = `
          <button class="btn btn--add" type="button" data-add="${item.id}">
            + Thêm${item.options && q > 0 ? ` <span class="pill">${q}</span>` : ''}
          </button>`;
      }
    });
  }

  /* ---------- Modal chọn tuỳ chọn ---------- */
  function openOptions(id) {
    const m = findItem(id);
    const body = $('#option-body');
    body.innerHTML = `
      <div class="opt__head">
        <div>
          <h3 id="opt-title">${esc(m.name)}</h3>
          <p>${esc(m.desc)}</p>
        </div>
      </div>
      <p class="opt__label">Chọn ${esc((m.optionLabel || 'lựa chọn').toLowerCase())}:</p>
      <div class="opt__list ${m.options.length > 4 ? 'opt__list--grid' : ''}">
        ${m.options
          .map(
            (o, i) => `
          <label class="opt">
            <input type="radio" name="opt" value="${o.id}" ${i === 0 ? 'checked' : ''} />
            <span>${esc(o.label)}${m.options.length > 4 ? '' : ''}</span>
            ${m.options.every((x) => x.label.endsWith('k')) ? '' : `<em>${o.price}k</em>`}
          </label>`
          )
          .join('')}
      </div>
      <div class="opt__foot">
        <div class="qty qty--lg">
          <button type="button" id="opt-dec" aria-label="Bớt">−</button>
          <span id="opt-qty">1</span>
          <button type="button" id="opt-inc" aria-label="Thêm">+</button>
        </div>
        <button class="btn btn--primary" type="button" id="opt-add">Thêm vào giỏ · <span id="opt-sum"></span></button>
      </div>`;
    let qty = 1;
    const sum = () => {
      const opt = $('input[name="opt"]:checked', body).value;
      $('#opt-qty').textContent = qty;
      $('#opt-sum').textContent = money(priceOf(m, opt) * qty);
    };
    body.onchange = sum;
    $('#opt-dec').onclick = () => { qty = Math.max(1, qty - 1); sum(); };
    $('#opt-inc').onclick = () => { qty = Math.min(99, qty + 1); sum(); };
    $('#opt-add').onclick = () => {
      addToCart(id, $('input[name="opt"]:checked', body).value, qty);
      closeModal($('#option-modal'));
    };
    sum();
    openModal($('#option-modal'));
  }

  /* ---------- Modal chung ---------- */
  // Ngăn xếp modal: modal mở sau nằm trên cùng. Mỗi modal thêm 1 mục lịch sử trình duyệt
  // để nút Back của điện thoại đóng modal thay vì thoát khỏi trang.
  const modalStack = [];
  const closeTimers = new WeakMap();
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const topModal = () => modalStack[modalStack.length - 1];

  function openModal(el) {
    clearTimeout(closeTimers.get(el)); // huỷ lệnh đóng đang chờ (khi bấm mở lại thật nhanh)
    if (!modalStack.includes(el)) {
      el._lastFocus = document.activeElement;
      modalStack.push(el);
      el.style.zIndex = 100 + modalStack.length * 10;
      history.pushState({ cspModal: el.id }, '');
    }
    el.hidden = false;
    document.body.classList.add('no-scroll');
    requestAnimationFrame(() => el.classList.add('is-open'));
    setTimeout(() => el.querySelector('.modal__close')?.focus({ preventScroll: true }), 50);
    syncCartUI();
  }
  function closeModal(el, fromHistory = false) {
    if (!el || !modalStack.includes(el)) return;
    // Đóng bằng nút trên trang → lùi lịch sử; sự kiện popstate sẽ gọi lại hàm này
    if (!fromHistory && history.state?.cspModal === el.id) { history.back(); return; }
    modalStack.splice(modalStack.indexOf(el), 1);
    el.classList.remove('is-open');
    closeTimers.set(el, setTimeout(() => {
      el.hidden = true;
      if (!modalStack.length) document.body.classList.remove('no-scroll');
      syncCartUI();
      if (el._lastFocus?.isConnected) el._lastFocus.focus({ preventScroll: true });
    }, 200));
  }
  window.addEventListener('popstate', () => { if (topModal()) closeModal(topModal(), true); });

  /* ---------- Quy trình đặt món ---------- */
  function goStep(n) {
    $$('#stepper li').forEach((li) => {
      const s = +li.dataset.step;
      li.classList.toggle('is-active', s === n);
      li.classList.toggle('is-done', s < n);
    });
    $$('[data-panel]').forEach((p) => (p.hidden = +p.dataset.panel !== n));
    $('#cart-modal .drawer').scrollTop = 0;
  }

  function openCart() {
    renderCartList();
    goStep(1);
    openModal($('#cart-modal'));
  }

  function renderCartList() {
    const list = $('#cart-list');
    const addons = $('#cart-addons');
    const btnNext = $('#to-step-2');
    const win = orderWindow();
    $('#closed-note').hidden = win.ok;
    if (!win.ok) $('#closed-note').innerHTML = `⏰ ${esc(closedMessage(win.reason))}`;
    if (!cart.length) {
      let last = null;
      try { last = JSON.parse(localStorage.getItem(LAST_KEY)); } catch {}
      list.innerHTML = `
        <div class="empty">
          <div class="empty__icon">🥣</div>
          <p><b>Giỏ hàng đang trống</b></p>
          <p>Chọn vài món ngon trong thực đơn nhé!</p>
          <button class="btn btn--primary" type="button" data-goto-menu>Xem thực đơn</button>
          ${last ? `<p class="empty__last">Bạn vừa đặt đơn <b>${esc(last.code)}</b> · <button type="button" class="link" data-show-last>Xem lại đơn &amp; gọi xác nhận</button></p>` : ''}
        </div>`;
      addons.innerHTML = '';
      btnNext.disabled = true;
      return;
    }
    btnNext.disabled = !win.ok;
    list.innerHTML = `
      <div class="cart__head">
        <span>Đã chọn <b>${countAll()}</b> phần</span>
        <button type="button" class="cart__clear" data-clear-cart>🗑️ Xoá tất cả</button>
      </div>
      <ul class="cart">${cart
      .map((l) => {
        const item = findItem(l.id);
        const o = findOpt(item, l.opt);
        const key = lineKey(l.id, l.opt);
        return `
          <li class="cart__line">
            <div class="cart__info">
              <b>${esc(item.name)}</b>
              ${o ? `<small>${esc(item.optionLabel || '')}: ${esc(o.label)}</small>` : ''}
              <span class="cart__meta">
                <span class="cart__price">${money(priceOf(item, l.opt))}</span>
                <button type="button" class="cart__remove" data-line-remove="${key}" aria-label="Xoá ${esc(item.name)}${o ? ' (' + esc(o.label) + ')' : ''}">Xoá</button>
              </span>
            </div>
            <div class="qty">
              <button type="button" data-line-dec="${key}" aria-label="Bớt 1">−</button>
              <span>${l.qty}</span>
              <button type="button" data-line-inc="${key}" aria-label="Thêm 1">+</button>
            </div>
          </li>`;
      })
      .join('')}</ul>`;

    // Gợi ý "gọi thêm"
    const suggest = MENU.filter((m) => (m.cat === 'douong' || m.cat === 'che') && qtyOf(m.id) === 0);
    addons.innerHTML = suggest.length
      ? `<div class="addons">
          <p class="addons__title">Gọi thêm cho tròn bữa nhé? 😋</p>
          <div class="addons__list">
            ${suggest.map((m) => `<button type="button" class="chip" data-add="${m.id}">+ ${esc(m.name)} <b>${priceText(m)}</b></button>`).join('')}
          </div>
        </div>`
      : '';
  }

  /* Thời gian nhận: càng sớm càng tốt, hoặc khách tự chọn giờ bất kỳ trong hôm nay */
  const earliestMin = () => Math.max(orderWindow().nowMin ?? 0, SHOP.openHour * 60) + SHOP.minLeadMinutes;
  const latestMin = () => SHOP.closeHour * 60;
  function syncTimeField() {
    const pick = $('#order-form').elements.when.value === 'pick';
    const input = $('#f-time');
    $('#time-field').hidden = !pick;
    // Điền sẵn giờ gần nhất (tròn 5 phút) để khách chỉ cần chỉnh lại
    if (pick && !input.value) input.value = fmtMin(Math.min(Math.ceil(earliestMin() / 5) * 5, latestMin()));
    if (!pick) setErr(input);
  }
  function timeError(value) {
    if (!/^\d{2}:\d{2}/.test(value)) return 'Vui lòng chọn giờ muốn nhận.';
    const t = Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
    if (t > latestMin()) return `Quán đóng cửa lúc ${fmtMin(latestMin())}, vui lòng chọn giờ sớm hơn.`;
    if (t < earliestMin()) return `Quán cần thời gian nấu, sớm nhất là ${fmtMin(earliestMin())}.`;
    return '';
  }

  /* Kiểm tra form */
  const normPhone = (p) => p.replace(/[\s.\-()]/g, '').replace(/^\+?84/, '0');
  const validPhone = (p) => /^0(3|5|7|8|9)\d{8}$/.test(normPhone(p));

  function setErr(input, msg) {
    const f = input.closest('.field');
    f?.classList.toggle('has-error', !!msg);
    const e = f?.querySelector('.field__err');
    if (e) e.textContent = msg || '';
  }

  function validate(form) {
    let ok = true;
    const name = form.elements.name.value.trim();
    const phone = form.elements.phone.value.trim();
    const method = form.elements.method.value;
    const addr = form.elements.address.value.trim();

    if (name.length < 2) { setErr(form.elements.name, 'Vui lòng nhập tên của bạn.'); ok = false; } else setErr(form.elements.name);
    if (!validPhone(phone)) { setErr(form.elements.phone, 'Số điện thoại chưa đúng (VD: 0912345678).'); ok = false; } else setErr(form.elements.phone);
    if (method === 'ship' && addr.length < 6) { setErr(form.elements.address, 'Vui lòng nhập địa chỉ để quán ước tính phí ship.'); ok = false; } else setErr(form.elements.address);
    const timeErr = form.elements.when.value === 'pick' ? timeError(form.elements.time.value) : '';
    setErr(form.elements.time, timeErr);
    if (timeErr) ok = false;
    const agreeErr = $('#agree-err');
    if (!form.elements.agree.checked) { agreeErr.textContent = 'Vui lòng tích ô xác nhận phía trên.'; ok = false; } else agreeErr.textContent = '';

    if (!ok) form.querySelector('.has-error input, .has-error textarea, #f-agree:not(:checked)')?.focus();
    return ok;
  }

  function makeCode() {
    const { date } = hanoiNow();
    const pad = (n) => String(n).padStart(2, '0');
    return `CSP-${pad(date.getUTCDate())}${pad(date.getUTCMonth() + 1)}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  function orderText(o) {
    const lines = o.items.map((l) => `• ${l.qty} x ${l.name}${l.opt ? ' (' + l.opt + ')' : ''} = ${money(l.price * l.qty)}`);
    return [
      `🍲 ĐƠN ĐẶT MÓN – ${SHOP.name.toUpperCase()}`,
      `Mã đơn: ${o.code}`,
      `Khách: ${o.name}`,
      `SĐT: ${o.phone}`,
      o.method === 'ship' ? `Nhận món: Giao tận nơi – ${o.address}` : 'Nhận món: Tự đến quán lấy',
      `Thời gian: ${o.time}`,
      '------------------',
      ...lines,
      '------------------',
      `Tạm tính: ${money(o.total)}`,
      o.method === 'ship'
        ? (freeShip(o.total) ? `Phí ship: FREESHIP nếu trong ${FS_KM}km (đơn từ ${FS_MIN}k), xa hơn quán báo` : 'Phí ship: quán báo theo khoảng cách')
        : null,
      o.note ? `Ghi chú: ${o.note}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  function submitOrder(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!cart.length) { goStep(1); renderCartList(); return; }
    if (!orderWindow().ok) { goStep(1); renderCartList(); toast('Quán vừa hết giờ nhận đơn online'); return; }
    if (!validate(form)) return;
    const order = {
      code: makeCode(),
      createdAt: Date.now(),
      name: form.elements.name.value.trim(),
      phone: normPhone(form.elements.phone.value.trim()),
      method: form.elements.method.value,
      address: form.elements.method.value === 'ship' ? form.elements.address.value.trim() : '',
      time: form.elements.when.value === 'pick' ? `Hôm nay lúc ${form.elements.time.value}` : 'Càng sớm càng tốt',
      note: form.elements.note.value.trim(),
      items: cart.map((l) => {
        const it = findItem(l.id);
        return { name: it.name, opt: findOpt(it, l.opt)?.label || '', qty: l.qty, price: priceOf(it, l.opt) };
      }),
      total: totalAll(),
      sent: SHOP.orderEndpoint ? 'sending' : 'off',
    };
    localStorage.setItem(LAST_KEY, JSON.stringify(order));
    // Ghi nhớ thông tin khách cho lần sau
    localStorage.setItem('csp_customer_v1', JSON.stringify({ name: order.name, phone: order.phone, address: order.address }));
    cart = [];
    saveCart();
    form.elements.note.value = '';
    form.elements.agree.checked = false;
    form.elements.when.value = 'asap';
    form.elements.time.value = '';
    syncTimeField();
    renderConfirm(order);
    goStep(3);
    sendOrder(order, form.elements.csp_hp.value);
    track('dat-mon-thanh-cong', 'Đặt món thành công');
  }

  /* Gửi đơn tự động về Google Sheets + Gmail của quán */
  async function sendOrder(o, honeypot = '') {
    if (!SHOP.orderEndpoint) return;
    setSent(o, 'sending');
    const payload = {
      code: o.code, name: o.name, phone: o.phone, method: o.method, address: o.address, time: o.time, note: o.note,
      items: o.items, total: o.total, freeShip: freeShip(o.total), freeShipKm: FS_KM, website: honeypot,
    };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      // Gửi dạng text/plain để không bị trình duyệt chặn (CORS) với Google Apps Script
      const res = await fetch(SHOP.orderEndpoint, { method: 'POST', body: JSON.stringify(payload), signal: ctrl.signal });
      const data = await res.json();
      setSent(o, data.ok ? 'ok' : 'fail');
    } catch {
      setSent(o, 'fail');
    } finally {
      clearTimeout(timer);
    }
  }
  function setSent(o, state) {
    o.sent = state;
    localStorage.setItem(LAST_KEY, JSON.stringify(o));
    const el = $('#send-status');
    if (el) el.outerHTML = sendStatusHTML(o);
  }
  function sendStatusHTML(o) {
    const map = {
      sending: ['is-sending', '⏳ Đang gửi đơn tới quán…'],
      ok: ['is-ok', '✅ Quán đã nhận được đơn của bạn. Gọi xác nhận để quán bắt đầu nấu nhé!'],
      fail: ['is-fail', '⚠️ Chưa gửi được đơn tự động (mạng chập chờn?). Vui lòng <b>gọi</b> hoặc <b>nhắn Zalo</b> đơn cho quán bên dưới. <button type="button" class="link" data-resend>Thử gửi lại</button>'],
    };
    const m = map[o.sent];
    return m ? `<p class="send-status ${m[0]}" id="send-status" role="status">${m[1]}</p>` : '<span id="send-status" hidden></span>';
  }

  function renderConfirm(o) {
    const text = orderText(o);
    const panel = $('#confirm-panel');
    panel.innerHTML = `
      <div class="confirm">
        <div class="confirm__ok">✓</div>
        <h3>Đơn của bạn đã sẵn sàng!</h3>
        <p class="confirm__code">Mã đơn: <b>${esc(o.code)}</b></p>
        ${sendStatusHTML(o)}

        <div class="callbox">
          <p class="callbox__title">📢 Bước cuối: vui lòng <b>gọi cho quán</b> để xác nhận đơn</p>
          ${
            o.method === 'ship'
              ? freeShip(o.total)
                ? `<p>Khi gọi, bạn đọc <b>mã đơn</b> và địa chỉ. Đơn của bạn từ ${FS_MIN}k nên được ưu đãi <b>freeship</b>:</p>
                 <ul class="callbox__flow">
                   <li><span>🎁</span><div><b>Trong bán kính ${FS_KM}km</b> → quán giao <b>miễn phí</b>.</div></li>
                   <li><span>📍</span><div><b>Xa hơn ${FS_KM}km</b> → quán báo phí ship theo khoảng cách, đồng ý thì quán nấu và giao.</div></li>
                   <li><span>🏠</span><div><b>Không đồng ý phí ship</b> → bạn có thể ghé quán lấy món.</div></li>
                 </ul>`
                : `<p>Khi gọi, bạn đọc <b>mã đơn</b> và địa chỉ. Quán sẽ xem <b>khoảng cách từ quán đến chỗ bạn</b> để báo <b>phí ship</b> phù hợp:</p>
                 <ul class="callbox__flow">
                   <li><span>👍</span><div><b>Đồng ý phí ship</b> → quán nấu và giao tận nơi cho bạn.</div></li>
                   <li><span>🏠</span><div><b>Không đồng ý</b> → bạn có thể ghé quán lấy món, không mất phí ship.</div></li>
                 </ul>
                 <p class="callbox__tip">💡 Đơn từ ${FS_MIN}k được <b>freeship</b> trong bán kính ${FS_KM}km.</p>`
              : `<p>Gọi để quán chuẩn bị trước – bạn đến là có món nóng ngay, không phải chờ.</p>`
          }
          <a class="btn btn--call" href="tel:${SHOP.phone}">📞 Gọi ${SHOP.phoneDisplay}</a>
          <p class="callbox__note">Quán chỉ bắt đầu nấu <b>sau khi bạn gọi xác nhận</b>.</p>
        </div>

        <p class="confirm__alt">Không tiện gọi? Gửi đơn qua tin nhắn:</p>
        <div class="btn-row btn-row--wrap">
          <a class="btn btn--ghost" id="send-zalo" href="https://zalo.me/${SHOP.zalo}" target="_blank" rel="noopener">💬 Gửi qua Zalo</a>
          <a class="btn btn--ghost" id="send-sms" href="sms:${SHOP.phone}?&body=${encodeURIComponent(text)}">✉️ Gửi SMS</a>
          <button class="btn btn--ghost" type="button" id="copy-order">📋 Sao chép đơn</button>
        </div>

        <details class="receipt" open>
          <summary>Chi tiết đơn hàng</summary>
          <dl>
            <dt>Người nhận</dt><dd>${esc(o.name)} · ${esc(o.phone)}</dd>
            <dt>Nhận món</dt><dd>${o.method === 'ship' ? 'Giao tận nơi – ' + esc(o.address) : 'Tự đến quán lấy'}</dd>
            <dt>Thời gian</dt><dd>${esc(o.time)}</dd>
            ${o.note ? `<dt>Ghi chú</dt><dd>${esc(o.note)}</dd>` : ''}
          </dl>
          <ul class="receipt__items">
            ${o.items.map((l) => `<li><span>${l.qty} × ${esc(l.name)}${l.opt ? ` <small>(${esc(l.opt)})</small>` : ''}</span><b>${money(l.price * l.qty)}</b></li>`).join('')}
          </ul>
          <div class="total-row"><span>Tạm tính</span><b>${money(o.total)}</b></div>
          ${o.method === 'ship' ? `<p class="hint">${freeShip(o.total) ? `🎁 Freeship nếu trong ${FS_KM}km · xa hơn quán báo phí ship` : '+ phí ship (quán báo khi gọi xác nhận)'}</p>` : ''}
        </details>

        <button class="btn btn--light btn--block" type="button" id="new-order">🍲 Đặt thêm đơn mới</button>
      </div>`;

    $('#copy-order').onclick = () => copy(text).then(() => toast('Đã sao chép đơn hàng'));
    $('#send-sms').addEventListener('click', () => track('gui-sms', 'Gửi đơn qua SMS'));
    // Là link thật (không mở bằng hẹn giờ) để Safari trên iPhone không chặn.
    // Sao chép đơn ngay trong lúc bấm, rồi để link tự mở Zalo.
    $('#send-zalo').onclick = () => {
      track('gui-zalo', 'Gửi đơn qua Zalo');
      copy(text).then(() => toast('Đã sao chép đơn – dán vào tin nhắn Zalo cho quán nhé!'));
    };
    $('#new-order').onclick = goToMenu;
  }

  // Đóng giỏ hàng rồi mới cuộn tới thực đơn (đợi modal đóng hẳn để không bị giật trên iPhone)
  function goToMenu() {
    closeModal($('#cart-modal'));
    setTimeout(() => document.getElementById('thuc-don').scrollIntoView({ behavior: 'smooth' }), 300);
  }

  function copy(text) {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-show'), 2400);
  }

  /* ---------- Sự kiện ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, a, [data-close]');
    if (!t) return;

    if (t.matches('[data-cat]')) {
      scrollToCat(t.dataset.cat);
    } else if (t.matches('[data-add]')) {
      const item = findItem(t.dataset.add);
      item.options ? openOptions(item.id) : addToCart(item.id);
    } else if (t.matches('[data-inc]')) {
      addToCart(t.dataset.inc);
    } else if (t.matches('[data-dec]')) {
      const key = lineKey(t.dataset.dec, null);
      setQty(key, (cart.find((l) => lineKey(l.id, l.opt) === key)?.qty || 0) - 1);
    } else if (t.matches('[data-line-inc]')) {
      const l = cart.find((x) => lineKey(x.id, x.opt) === t.dataset.lineInc); setQty(t.dataset.lineInc, l.qty + 1);
    } else if (t.matches('[data-line-dec]')) {
      const l = cart.find((x) => lineKey(x.id, x.opt) === t.dataset.lineDec); setQty(t.dataset.lineDec, l.qty - 1);
    } else if (t.matches('[data-line-remove]')) {
      setQty(t.dataset.lineRemove, 0);
    } else if (t.matches('[data-clear-cart]')) {
      askClearCart();
    } else if (t.matches('[data-clear-yes]')) {
      clearCart();
    } else if (t.matches('[data-open-cart]')) {
      openCart();
    } else if (t.matches('[data-close]')) {
      closeModal(t.closest('.modal'));
    } else if (t.matches('[data-goto-menu]')) {
      goToMenu();
    } else if (t.matches('[data-resend]')) {
      try { sendOrder(JSON.parse(localStorage.getItem(LAST_KEY))); } catch {}
    } else if (t.matches('[data-show-last]')) {
      try {
        const last = JSON.parse(localStorage.getItem(LAST_KEY));
        if (last.sent === 'sending') last.sent = 'fail'; // lần gửi trước bị ngắt giữa chừng → cho gửi lại
        renderConfirm(last); goStep(3);
      } catch {}
    }
  });

  // Đếm lượt bấm gọi quán (mọi nút 📞 trên trang)
  document.addEventListener('click', (e) => {
    if (e.target.closest('a[href^="tel:"]')) track('bam-goi-quan', 'Bấm gọi quán');
    else if (e.target.closest('a[href*="zalo.me"]:not(#send-zalo)')) track('bam-zalo', 'Bấm nhắn Zalo');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (topModal()) closeModal(topModal());
  });

  $('#to-step-2').addEventListener('click', () => {
    if (!cart.length) return;
    syncTimeField();
    goStep(2);
    setTimeout(() => $('#f-name').focus(), 50);
  });
  $('#back-step-1').addEventListener('click', () => goStep(1));

  const form = $('#order-form');
  form.addEventListener('submit', submitOrder);
  form.addEventListener('change', (e) => {
    if (e.target.name === 'when') syncTimeField();
    if (e.target.name === 'time') setErr(e.target, timeError(e.target.value));
    if (e.target.name === 'method') $('#address-field').hidden = form.elements.method.value !== 'ship';
  });
  form.addEventListener('input', (e) => {
    if (e.target.closest('.field.has-error')) setErr(e.target);
  });

  // Điền sẵn thông tin khách lần trước
  try {
    const c = JSON.parse(localStorage.getItem('csp_customer_v1'));
    if (c) { form.elements.name.value = c.name || ''; form.elements.phone.value = c.phone || ''; form.elements.address.value = c.address || ''; }
  } catch {}

  // Menu mobile
  const navToggle = $('.nav-toggle');
  navToggle.addEventListener('click', () => {
    const open = $('#nav').classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', open);
    navToggle.textContent = open ? '✕' : '☰';
  });
  $$('#nav a').forEach((a) => a.addEventListener('click', () => {
    $('#nav').classList.remove('is-open'); navToggle.setAttribute('aria-expanded', 'false'); navToggle.textContent = '☰';
  }));

  // Header đổ bóng khi cuộn
  const header = $('.header');
  window.addEventListener('scroll', () => header.classList.toggle('is-scrolled', scrollY > 10), { passive: true });

  /* ---------- Khởi động ---------- */
  $('#year').textContent = new Date().getFullYear();
  $$('[data-fs-min]').forEach((e) => (e.textContent = FS_MIN + 'k'));
  $$('[data-fs-km]').forEach((e) => (e.textContent = FS_KM + 'km'));
  renderOpenStatus();
  setInterval(renderOpenStatus, 60e3);
  renderTabs();
  renderMenu();
  renderGallery();
  watchGroups();
  initAnalytics();
  syncCartUI();
})();
