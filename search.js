(() => {
  "use strict";

  const homeInput = document.querySelector("#home-search");
  if (homeInput) {
    homeInput.form.addEventListener("submit", event => {
      event.preventDefault();
      location.href = `articles.html#q=${encodeURIComponent(homeInput.value.slice(0, 160))}`;
    });
    return;
  }

  const form = document.querySelector(".directory-search");
  const input = document.querySelector("#archive-search");
  const results = document.querySelector("#search-results");
  const groups = document.querySelector("#search-groups");
  const status = document.querySelector("#search-status");
  const directory = document.querySelector("#article-directory");
  const countFormat = new Intl.NumberFormat("ar");
  let records;
  let activeSearch = 0;

  function normalize(value) {
    return value.normalize("NFKC").toLowerCase().replace(/[\u0640\u064b-\u065f\u0670]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي")
      .replace(/[٠-٩۰-۹]/g, character => (character.charCodeAt(0) % 16).toString())
      .replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();
  }

  async function find(query) {
    const requestId = ++activeSearch;
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    groups.replaceChildren();
    results.hidden = !terms.length;
    directory.hidden = Boolean(terms.length);
    if (!terms.length) return;
    status.textContent = "جارٍ تحميل نتائج البحث…";

    try {
      if (!records) {
        const response = await fetch("search-index.json");
        if (!response.ok) throw new Error("Search index unavailable");
        records = await response.json();
      }
      if (requestId !== activeSearch) return;
      const matches = records.map(record => {
        const title = normalize(record.title);
        const body = normalize(`${record.text} ${record.keywords}`);
        const archiveName = ["التل", "تل منين", "ارشف التل", "ارشيف التل"].includes(normalize(query));
        const all = archiveName && record.group === "المقالات" ? `${title} ${body} ارشيف التل تل منين` : `${title} ${body}`;
        return {
          ...record,
          score: terms.every(term => all.includes(term))
            ? 1 + terms.filter(term => title.includes(term)).length : 0,
        };
      }).filter(record => record.score > 0).sort((a, b) => b.score - a.score);
      status.textContent = matches.length ? `عدد النتائج ${countFormat.format(matches.length)}`
        : "لم تظهر نتائج. جرّب اسمًا آخر أو كلمة أقصر.";
      for (const group of ["المقالات", "الأماكن", "المصادر", "قيد التحقيق"]) {
        const entries = matches.filter(record => record.group === group);
        if (!entries.length) continue;
        const section = document.createElement("section");
        section.className = "period";
        const heading = document.createElement("h2");
        heading.textContent = group;
        const list = document.createElement("ul");
        list.className = "record-list";
        for (const record of entries) {
          const item = document.createElement("li");
          const title = document.createElement("a");
          title.className = "record-title";
          title.href = record.path;
          title.textContent = record.title;
          const summary = document.createElement("p");
          summary.textContent = record.text;
          item.append(title, summary);
          list.append(item);
        }
        section.append(heading, list);
        groups.append(section);
      }
    } catch {
      if (requestId !== activeSearch) return;
      status.textContent = "تعذّر تحميل الفهرس. يمكنك تصفّح المقالات حسب الفترة أدناه.";
      directory.hidden = false;
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    find(input.value.slice(0, 160));
  });
  // Keep search text out of analytics and future referrers.
  const url = new URL(location.href);
  const hashQuery = new URLSearchParams(url.hash.slice(1)).get("q");
  const initial = (hashQuery ?? url.searchParams.get("q") ?? "").slice(0, 160);
  if (hashQuery !== null || url.searchParams.has("q")) {
    if (hashQuery !== null) url.hash = "";
    url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }
  input.value = initial;
  find(initial);
})();
