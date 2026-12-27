(() => {
  "use strict";

  const siteHost = "dr1abooda-svg.github.io";
  const sitePath = "/al-tal-minin-history/";
  if (location.hostname !== siteHost || !location.pathname.startsWith(sitePath)) return;

  const { gaId, cloudflareToken } = document.currentScript.dataset;
  const privacy = document.getElementById("analytics-privacy");

  if (/^[a-f0-9]{32}$/i.test(cloudflareToken)) {
    const beacon = document.createElement("script");
    beacon.async = true;
    beacon.src = "https://static.cloudflareinsights.com/beacon.min.js";
    beacon.dataset.cfBeacon = JSON.stringify({ token: cloudflareToken });
    document.head.append(beacon);
    document.getElementById("cloudflare-notice").hidden = false;
    privacy.hidden = false;
  }

  if (!/^G-[A-Z0-9]+$/.test(gaId)) return;

  const consentKey = "al-tal-minin-analytics-consent-v1";
  const cookiePrefix = "al_tal_minin";
  const disabled = `ga-disable-${gaId}`;
  const denied = {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  };
  const granted = { ...denied, analytics_storage: "granted" };
  const settings = document.getElementById("analytics-settings");
  const status = document.getElementById("analytics-status");
  const page = { page_location: location.origin + location.pathname, page_referrer: "" };
  let loaded = false;
  window[disabled] = true;

  function gtag() {
    window.dataLayer.push(arguments);
  }

  function loadGoogleAnalytics() {
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = gtag;
    gtag("consent", "default", denied);
    gtag("consent", "update", granted);
    gtag("js", new Date());
    gtag("set", "cookie_domain", "none");
    gtag("set", "cookie_path", sitePath);
    gtag("set", "cookie_prefix", cookiePrefix);
    gtag("config", gaId, {
      ...page,
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: 15552000,
    });
    gtag("event", "page_view", { ...page, send_to: gaId });

    const tag = document.createElement("script");
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
    tag.referrerPolicy = "no-referrer";
    document.head.append(tag);
  }

  function applyConsent(choice) {
    const allowed = choice === "yes";
    window[disabled] = !allowed;
    if (allowed) {
      if (loaded) gtag("consent", "update", granted);
      else loadGoogleAnalytics();
    } else {
      if (loaded) gtag("consent", "update", denied);
      for (const cookie of document.cookie.split(";")) {
        const name = cookie.split("=")[0].trim();
        if (name === `${cookiePrefix}_ga` || name.startsWith(`${cookiePrefix}_ga_`)) {
          document.cookie = `${name}=; Max-Age=0; Path=${sitePath}; SameSite=Lax; Secure`;
        }
      }
    }
    status.textContent = allowed ? "قياس الزيارات عبر Google Analytics مفعّل." : "قياس الزيارات عبر Google Analytics معطّل.";
  }

  function choose(choice) {
    try { localStorage.setItem(consentKey, choice); } catch { /* Keep the choice for this page. */ }
    applyConsent(choice);
    settings.open = false;
    settings.querySelector("summary").focus();
  }

  privacy.hidden = false;
  settings.hidden = false;
  document.getElementById("allow-analytics").addEventListener("click", () => choose("yes"));
  document.getElementById("deny-analytics").addEventListener("click", () => choose("no"));

  let preference;
  try { preference = localStorage.getItem(consentKey); } catch { /* Ask again when storage is unavailable. */ }
  if (preference === "yes" || preference === "no") applyConsent(preference);
  else settings.open = true;
})();
