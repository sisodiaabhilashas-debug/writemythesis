(() => {
  'use strict';
  const ID = 'G-8HDSQ1WMCC';
  const KEY = 'wmt-analytics-choice-v1';
  const MAX_AGE = 180 * 24 * 60 * 60 * 1000;
  const OFF = 'ga-disable-' + ID;
  let started = false;
  let choice = null;
  function readChoice() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (value && (value.choice === 'allow' || value.choice === 'deny') &&
          Number.isFinite(value.time) && value.time <= Date.now() &&
          Date.now() - value.time < MAX_AGE) return value.choice;
    } catch (_) {}
    return null;
  }
  function saveChoice(value) {
    choice = value;
    try { localStorage.setItem(KEY, JSON.stringify({choice: value, time: Date.now()})); } catch (_) {}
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
  const styles = document.createElement('style');
  styles.textContent = [
    '#wmt-consent-panel{position:fixed;inset:auto 16px 16px;z-index:10000;max-width:720px;margin:auto;padding:18px 20px;background:#fff;color:#142c40;border:1px solid #cbd8d4;border-radius:14px;box-shadow:0 12px 40px rgba(16,40,66,.22);font:15px/1.5 system-ui,sans-serif;text-align:left}',
    '#wmt-consent-panel[hidden]{display:none!important}',
    '#wmt-consent-panel h2{font:700 17px/1.4 system-ui,sans-serif;margin:0 0 6px;color:#142c40}',
    '#wmt-consent-panel p{margin:0;color:#344f5c;font:inherit}',
    '#wmt-consent-panel a{color:#087765;text-decoration:underline}',
    '#wmt-consent-panel .wmt-consent-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}',
    '#wmt-consent-panel button,#wmt-analytics-preferences{font:600 14px/1.4 system-ui,sans-serif;cursor:pointer;border:1px solid #087765;background:#fff;color:#075c50;border-radius:7px;padding:10px 14px}',
    '#wmt-consent-panel button:focus-visible,#wmt-analytics-preferences:focus-visible{outline:3px solid #087765;outline-offset:3px}',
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
  paragraph.textContent = 'We use optional Google Analytics to understand website visits. Analytics runs only if you allow it. Enquiries work either way. See our ';
  const policy = document.createElement('a');
  policy.href = '/#privacy-policy';
  policy.textContent = 'Privacy Policy';
  paragraph.appendChild(policy);
  paragraph.appendChild(document.createTextNode('.'));
  const actions = document.createElement('div');
  actions.className = 'wmt-consent-actions';
  const decline = document.createElement('button');
  decline.type = 'button';
  decline.textContent = 'Decline analytics';
  const allow = document.createElement('button');
  allow.type = 'button';
  allow.textContent = 'Allow analytics';
  actions.append(decline, allow);
  panel.append(title, paragraph, actions);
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
    panel.hidden = false;
    prefs.setAttribute('aria-expanded','true');
    if (focus) decline.focus();
  }
  function hidePanel() {
    panel.hidden = true;
    prefs.setAttribute('aria-expanded','false');
  }
  prefs.addEventListener('click',function(){showPanel(true);});
  allow.addEventListener('click',function(){saveChoice('allow');hidePanel();startAnalytics();if (openedFromPreferences) prefs.focus({preventScroll:true});});
  decline.addEventListener('click',function(){
    const active = started || choice === 'allow';
    saveChoice('deny');
    window[OFF] = true;
    expireAnalyticsCookies();
    hidePanel();
    if (active) location.reload(); else if (openedFromPreferences) prefs.focus({preventScroll:true});
  });
  if (location.hash === '#privacy-policy') {
    const details = document.getElementById('privacy-policy');
    if (details && details.tagName === 'DETAILS') details.open = true;
  }
  choice = readChoice();
  if (choice === 'allow') {hidePanel();startAnalytics();}
  else if (choice === 'deny') {window[OFF] = true;hidePanel();}
  else {window[OFF] = true;showPanel(false);}
})();
