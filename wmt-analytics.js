(() => {
  'use strict';
  const ID = 'G-8HDSQ1WMCC';
  const KEY = 'wmt-analytics-choice-v2';
  const PREVIOUS_KEY = 'wmt-analytics-choice-v1';
  const CLARITY_KEY = 'wmt-clarity-choice-v1';
  const CLARITY_ID = 'zzm5ubrmge';
  const MAX_AGE = 180 * 24 * 60 * 60 * 1000;
  const OFF = 'ga-disable-' + ID;
  let started = false;
  let choice = null;
  let clarityChoice = null;
  let clarityStarted = false;
  function readChoice(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      if (value && (value.choice === 'allow' || value.choice === 'deny') &&
          Number.isFinite(value.time) && value.time <= Date.now() &&
          Date.now() - value.time < MAX_AGE) return value.choice;
    } catch (_) {}
    return null;
  }
  function saveChoice(key, value) {
    try { localStorage.setItem(key, JSON.stringify({choice: value, time: Date.now()})); } catch (_) {}
  }
  function safeLocation() {
    return location.origin + location.pathname;
  }
  function safeReferrer() {
    try {
      const ref = new URL(document.referrer);
      if (ref.protocol !== 'https:' && ref.protocol !== 'http:') return '';
      return ref.origin === location.origin ? ref.origin + ref.pathname : ref.origin + '/';
    } catch (_) { return ''; }
  }
  function expireAnalyticsCookies() {
    const suffix = '; Max-Age=0; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    for (const item of document.cookie.split(';')) {
      const name = item.trim().split('=')[0];
      if (!/^_ga(?:_[A-Za-z0-9]+)?$/.test(name)) continue;
      document.cookie = name + '=' + suffix;
      document.cookie = name + '=' + suffix + '; Domain=' + location.hostname;
      if (location.hostname === 'www.writemythesis.in' || location.hostname === 'writemythesis.in') {
        document.cookie = name + '=' + suffix + '; Domain=.writemythesis.in';
      }
    }
  }
  function startAnalytics() {
    if (started || choice !== 'allow') return;
    started = true;
    window[OFF] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    const gtag = window.gtag;
    const safePage = {page_location:safeLocation(), page_referrer:safeReferrer(), page_title:document.title};
    gtag('consent', 'default', {
      analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'
    });
    gtag('js', new Date());
    gtag('config', ID, Object.assign({send_page_view:false, allow_google_signals:false,
      allow_ad_personalization_signals:false}, safePage));
    gtag('event', 'page_view', safePage);
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
    tag.id = 'wmt-google-analytics-tag';
    document.head.appendChild(tag);
  }
  // Contact initiation only, never a confirmed lead or message delivery.
  // Never pass a link, query string, form value, or user identifier to GA4.
  function trackContact(eventName, channel, source) {
    if (choice !== 'allow' || !started || window[OFF] || typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', eventName, {
        contact_method:channel, contact_source:source,
        page_location:safeLocation(), page_referrer:safeReferrer(), page_title:document.title
      });
    } catch (_) {} // Analytics must not interfere with enquiries.
  }
  document.addEventListener('click', function (event) {
    if (!event.isTrusted || event.defaultPrevented) return;
    const link = event.target && event.target.closest && event.target.closest('a[href]');
    if (!link) return;
    let url;
    try { url = new URL(link.href, location.origin); } catch (_) { return; }
    if (url.protocol === 'mailto:') {
      trackContact('email_click', 'email', 'direct_link');
    } else if (url.protocol === 'tel:') {
      trackContact('phone_click', 'phone', 'direct_link');
    } else if (url.protocol === 'https:' && ['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'].includes(url.hostname)) {
      trackContact('whatsapp_click', 'whatsapp', 'direct_link');
    }
  });
  document.addEventListener('wmt-enquiry-intent', function (event) {
    // The form emits this only after its existing validation succeeds.
    const channel = event.detail && event.detail.channel;
    if (channel === 'whatsapp' || channel === 'email') {
      trackContact('enquiry_intent', channel, 'enquiry_form');
    }
  });
  // Clarity is limited to public doctoral content, not enquiry or project pages.
  const CLARITY_PATHS = new Set(['/phd-thesis-support', '/guides/phd-thesis-structure',
    '/guides/phd-research-proposal']);
  function safeClarityPage() {
    if (location.protocol !== 'https:' || location.hostname !== 'www.writemythesis.in' ||
        !CLARITY_PATHS.has(location.pathname) || location.search || location.hash) return false;
    // A later edit adding an editable form to a pilot page must not enable recordings.
    if (document.querySelector('form, textarea, select, input:not(.wmt-consent-option), [contenteditable="true"]')) return false;
    if (document.referrer) {
      try {
        const ref = new URL(document.referrer);
        if (ref.search || ref.hash || (ref.origin !== location.origin && ref.pathname !== '/')) return false;
      } catch (_) { return false; }
    }
    return true;
  }
  function expireClarityCookies() {
    const suffix = '; Max-Age=0; Path=/; SameSite=Lax; Secure';
    for (const name of ['_clck', '_clsk']) {
      document.cookie = name + '=' + suffix;
      document.cookie = name + '=' + suffix + '; Domain=' + location.hostname;
      document.cookie = name + '=' + suffix + '; Domain=.writemythesis.in';
    }
  }
  function startClarity() {
    if (clarityStarted || clarityChoice !== 'allow' || !safeClarityPage()) return;
    clarityStarted = true;
    // Defense in depth while the project's strict masking setting propagates.
    document.body.setAttribute('data-clarity-mask', 'true');
    window.clarity = window.clarity || function () {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    window.clarity('consentv2', {ad_Storage:'denied', analytics_Storage:'granted'});
    const tag = document.createElement('script');
    tag.async = true;
    tag.id = 'wmt-microsoft-clarity-tag';
    tag.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(CLARITY_ID) + '?ref=bwt';
    document.head.appendChild(tag);
  }
  function stopClarity() {
    if (clarityStarted && typeof window.clarity === 'function') {
      try { window.clarity('consentv2', {ad_Storage:'denied', analytics_Storage:'denied'}); } catch (_) {}
    }
    expireClarityCookies();
  }
  const styles = document.createElement('style');
  styles.textContent = [
    '#wmt-consent-panel{position:fixed;inset:auto 16px 16px;z-index:10000;max-width:720px;max-height:calc(100vh - 32px);overflow:auto;margin:auto;padding:18px 20px;background:#fff;color:#142c40;border:1px solid #cbd8d4;border-radius:14px;box-shadow:0 12px 40px rgba(16,40,66,.22);font:15px/1.5 system-ui,sans-serif;text-align:left}',
    '#wmt-consent-panel[hidden]{display:none!important}',
    '#wmt-consent-panel h2{font:700 17px/1.4 system-ui,sans-serif;margin:0 0 6px;color:#142c40}',
    '#wmt-consent-panel p{margin:0;color:#344f5c;font:inherit}',
    '#wmt-consent-panel a{color:#087765;text-decoration:underline}',
    '#wmt-consent-panel .wmt-consent-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}',
    '#wmt-consent-panel .wmt-choice{display:flex;align-items:flex-start;gap:10px;margin:10px 0;font:600 14px/1.45 system-ui,sans-serif;cursor:pointer;color:#142c40}',
    '#wmt-consent-panel .wmt-choice input{margin:4px 0 0;accent-color:#087765;flex:none;width:17px;height:17px}',
    '#wmt-consent-panel .wmt-consent-details{font:13px/1.5 system-ui,sans-serif}',
    '#wmt-consent-panel button,#wmt-analytics-preferences{font:600 14px/1.4 system-ui,sans-serif;cursor:pointer;border:1px solid #087765;background:#fff;color:#075c50;border-radius:7px;padding:10px 14px}',
    '#wmt-consent-panel button:focus-visible,#wmt-analytics-preferences:focus-visible,#wmt-consent-panel input:focus-visible{outline:3px solid #087765;outline-offset:3px}',
    '#wmt-analytics-preferences{margin:12px 16px;display:inline-block}',
    '@media(max-width:480px){#wmt-consent-panel{inset:auto 10px 10px;padding:14px}#wmt-consent-panel button{flex:1 1 auto}}'
  ].join('\n');
  document.head.appendChild(styles);
  const panel = document.createElement('section');
  panel.id = 'wmt-consent-panel';
  panel.setAttribute('role','region');
  panel.setAttribute('aria-labelledby','wmt-consent-heading');
  panel.hidden = true;
  const title = document.createElement('h2');
  title.id = 'wmt-consent-heading';
  title.textContent = 'Analytics preferences';
  const paragraph = document.createElement('p');
  paragraph.textContent = 'Choose optional analytics. Both are off until you allow them. Enquiries work either way. You can change your choices at any time.';
  function makeChoice(id, labelText) {
    const label = document.createElement('label');
    label.className = 'wmt-choice';
    const input = document.createElement('input');
    input.id = id;
    input.type = 'checkbox';
    input.className = 'wmt-consent-option';
    label.append(input, document.createTextNode(labelText));
    return {label, input};
  }
  const gaOption = makeChoice('wmt-opt-ga', 'Allow Google Analytics (page visits, traffic sources and contact actions)');
  const clOption = makeChoice('wmt-opt-clarity', 'Allow Microsoft Clarity (I am 18 or older)');
  const info = document.createElement('p');
  info.className = 'wmt-consent-details';
  info.textContent = 'Clarity records masked interactions on selected public doctoral pages only. Microsoft receives usage and device information and may use it for service improvement and advertising purposes. Our enquiry form is excluded. See our ';
  const policy = document.createElement('a');
  policy.href = '/#privacy-policy';
  policy.textContent = 'Privacy Policy';
  info.append(policy, document.createTextNode(' and the '));
  const microsoftPolicy = document.createElement('a');
  microsoftPolicy.href = 'https://privacy.microsoft.com/en-us/privacystatement';
  microsoftPolicy.target = '_blank';
  microsoftPolicy.rel = 'noopener noreferrer';
  microsoftPolicy.textContent = 'Microsoft Privacy Statement';
  info.append(microsoftPolicy, document.createTextNode('.'));
  const actions = document.createElement('div');
  actions.className = 'wmt-consent-actions';
  const decline = document.createElement('button');
  decline.type = 'button';
  decline.textContent = 'Decline all';
  const save = document.createElement('button');
  save.type = 'button';
  save.textContent = 'Save preferences';
  actions.append(decline, save);
  panel.append(title, paragraph, gaOption.label, clOption.label, info, actions);
  document.body.appendChild(panel);
  const prefs = document.createElement('button');
  prefs.id = 'wmt-analytics-preferences';
  prefs.type = 'button';
  prefs.textContent = 'Analytics preferences';
  prefs.setAttribute('aria-controls',panel.id);
  const footer = document.querySelector('footer') || document.body;
  footer.appendChild(prefs);
  let openedFromPreferences = false;
  function showPanel(focus) {
    openedFromPreferences = focus;
    gaOption.input.checked = choice === 'allow';
    clOption.input.checked = clarityChoice === 'allow';
    panel.hidden = false;
    prefs.setAttribute('aria-expanded','true');
    if (focus) decline.focus();
  }
  function hidePanel() {
    panel.hidden = true;
    prefs.setAttribute('aria-expanded','false');
  }
  function applyChoices(ga, cl) {
    const restart = (started && ga !== 'allow') || (clarityStarted && cl !== 'allow');
    choice = ga;
    clarityChoice = cl;
    saveChoice(KEY, ga);
    saveChoice(CLARITY_KEY, cl);
    if (ga !== 'allow') {
      window[OFF] = true;
      expireAnalyticsCookies();
    }
    if (cl !== 'allow') stopClarity();
    hidePanel();
    if (restart) { location.reload(); return; }
    startAnalytics();
    startClarity();
    if (openedFromPreferences) prefs.focus({preventScroll:true});
  }
  prefs.addEventListener('click',function(){showPanel(true);});
  save.addEventListener('click',function(){
    applyChoices(gaOption.input.checked ? 'allow' : 'deny', clOption.input.checked ? 'allow' : 'deny');
  });
  decline.addEventListener('click',function(){applyChoices('deny', 'deny');});
  // Respect a consent withdrawal in another open tab as well.
  window.addEventListener('storage', function (event) {
    if (event.key !== null && event.key !== KEY && event.key !== CLARITY_KEY) return;
    const nextGa = readChoice(KEY), nextCl = readChoice(CLARITY_KEY);
    if (nextGa === choice && nextCl === clarityChoice) return;
    if (nextGa !== 'allow') {window[OFF] = true; expireAnalyticsCookies();}
    if (nextCl !== 'allow') stopClarity();
    location.reload();
  });
  if (location.hash === '#privacy-policy') {
    const details = document.getElementById('privacy-policy');
    if (details && details.tagName === 'DETAILS') details.open = true;
  }
  choice = readChoice(KEY);
  // The expanded GA4 purpose requires a fresh opt-in; preserve a prior refusal.
  if (choice === null && readChoice(PREVIOUS_KEY) === 'deny') choice = 'deny';
  clarityChoice = readChoice(CLARITY_KEY);
  if (choice === 'allow') startAnalytics(); else window[OFF] = true;
  if (clarityChoice === 'allow') startClarity(); else if (clarityChoice === 'deny') expireClarityCookies();
  if (choice === null || (clarityChoice === null && safeClarityPage())) showPanel(false);
  else hidePanel();
})();
