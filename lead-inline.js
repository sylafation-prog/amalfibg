/* Amalfi Group — the short form that sits at the foot of a page.
 *
 * Three fields: a name, a number, and a line about the property. It sends to
 * the same two places as the long form on /contact — the portal's lead-intake
 * function, and hello@amalfibg.com through Web3Forms — so an inquiry raised
 * here lands in exactly the same place as one raised there.
 *
 * The script does nothing on a page with no .minilead form.
 */
(function () {
  'use strict';

  var PORTAL_LEAD_URL = 'https://pmwkpwifksrxjcxcxnjk.supabase.co/functions/v1/lead-intake';
  var ACCESS_KEY = 'f7c030bf-cad5-4f40-bc5f-28b8d6871d6c';
  var FAIL = 'We could not send that. Call (754) 432-2225 or write to hello@amalfibg.com and we will take it up at once.';

  var form = document.querySelector('form.ml-form');
  if (!form) { return; }

  var wrap = form.parentNode;
  var result = form.querySelector('.ml-result');
  var btn = form.querySelector('button[type="submit"]');
  var BORN = Date.now();

  function show(m) { if (result) { result.hidden = false; result.textContent = m; } }

  /* Campaign tags from this visit, kept for the session so a visitor who
     landed elsewhere first still carries them here. Same key as /contact. */
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid'];
  function campaign() {
    var out = {}, saved = {}, i, k, v, q;
    try { saved = JSON.parse(sessionStorage.getItem('amalfi_utm') || '{}') || {}; } catch (e) { saved = {}; }
    try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
    for (i = 0; i < UTM_KEYS.length; i++) {
      k = UTM_KEYS[i];
      v = (q && q.get(k)) || saved[k];
      if (v) { out[k] = String(v).slice(0, 200); }
    }
    try { sessionStorage.setItem('amalfi_utm', JSON.stringify(out)); } catch (e) {}
    return out;
  }
  var utm = campaign();

  /* What page this came from, in words, so the inbox subject is readable. */
  function pageName() {
    var t = (document.title || '').split('|')[0].trim();
    return t || location.pathname.replace(/^\/|\.html$/g, '') || 'Website';
  }

  function sendToPortal(d) {
    if (!PORTAL_LEAD_URL || typeof fetch !== 'function') { return Promise.resolve(false); }
    var body = {
      name: d.name || '', company: '', email: '', phone: d.phone || '',
      city: '', division: '', urgency: '', notes: d.notes || '',
      botcheck: d.botcheck || '',
      page: String(location.href).slice(0, 500),
      referrer: String(document.referrer || '').slice(0, 500),
      utm: utm
    };
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 10000) : null;
    return fetch(PORTAL_LEAD_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) { return r.json().catch(function () { return null; }); })
      .then(function (j) { if (timer) { clearTimeout(timer); } return !!(j && j.ok); })
      .catch(function () { if (timer) { clearTimeout(timer); } return false; });
  }

  function sendEmail(fd, d) {
    fd.append('access_key', ACCESS_KEY);
    fd.append('subject', '[Inquiry] ' + (d.name || '') + ' · ' + pageName());
    fd.append('from_name', 'Amalfi website');
    fd.append('page', String(location.href).slice(0, 500));
    return fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Accept': 'application/json' },
      body: fd
    }).then(function (r) { return r.json(); })
      .then(function (j) { return !!(j && j.success); })
      .catch(function () { return false; });
  }

  function thanks() {
    var done = document.createElement('div');
    done.className = 'done';
    done.setAttribute('tabindex', '-1');
    var h = document.createElement('h3');
    h.textContent = 'Received.';
    var p = document.createElement('p');
    p.textContent = 'Someone will be in touch the same business day. If it will not wait, call (754) 432-2225.';
    done.appendChild(h); done.appendChild(p);
    if (form.parentNode) { form.parentNode.replaceChild(done, form); }
    try { done.focus(); } catch (e) {}
  }

  var sending = false, tracked = false;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) { return; }

    var fd = new FormData(form);
    var d = {};
    fd.forEach(function (v, k) { d[k] = String(v).slice(0, 2000); });

    if (!d.name || !d.phone) { show('Please add your name and a number so we may call you back.'); return; }

    /* A form filled in under three seconds, or with the hidden field touched,
       is a bot. It gets the normal screen and nothing is sent. */
    if (Date.now() - BORN < 3000 || d.hp_extra || d.botcheck) { thanks(); return; }

    sending = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
    show('');
    if (result) { result.hidden = true; }

    Promise.all([sendToPortal(d), sendEmail(fd, d)]).then(function (r) {
      sending = false;
      if (r[0] || r[1]) {
        if (!tracked && typeof window.amalfiTrack === 'function') {
          tracked = true;
          window.amalfiTrack('generate_lead', { form: 'inline', page_title: pageName() });
        }
        thanks();
      } else {
        if (btn) { btn.disabled = false; btn.textContent = 'Request a call back'; }
        show(FAIL);
      }
    }).catch(function () {
      sending = false;
      if (btn) { btn.disabled = false; btn.textContent = 'Request a call back'; }
      show(FAIL);
    });
  });
})();
