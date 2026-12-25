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
  const filters = document.querySelector("#search-filters");
  const kind = document.querySelector("#search-kind");
  const period = document.querySelector("#search-period");
  const place = document.querySelector("#search-place");
  const axis = document.querySelector("#search-axis");
  const mode = document.querySelector("#search-mode");
  const controls = {kind, period, place, axis, mode};
  const fmt = new Intl.NumberFormat("ar-EG");
  const size = 12;
  const normalize = value => value.normalize("NFKC").toLowerCase()
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي")
    .replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) % 16))
    .normalize("NFD").replace(/\p{Mark}/gu, "")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();
  let dataset;
  let revision = 0;
  const get = async file => {
    const res = await fetch(file);
    if (!res.ok) throw Error(file);
    return res.json();
  };
  async function index() {
    const [records,names] = await Promise.all([get("search-index.json"),get("names.json")]);
    const cache = new Map();
    const folded = x => {
      if (!cache.has(x)) cache.set(x, normalize(x));
      return cache.get(x);
    };
    for (const r of records) {
      r.fields = [r.title,r.text,...r.keywords.split("\n")];
      r.clean = r.fields.map(folded);
    }
    for (const n of names) n.clean = [n.name,...n.aliases].map(folded);
    return {records,names};
  }
  input.addEventListener("input", () => {
    if (dataset || !input.value.trim()) return;
    const pending = dataset = index();
    pending.catch(() => { if (dataset === pending) dataset = undefined; });
  });
  const el = (tag, value, cls) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value) node.textContent = value;
    return node;
  };
  const saved = history.state?.archiveSearch;
  const url = new URL(location.href);
  const params = new URLSearchParams(url.hash.slice(1));
  const initial = params.get("q") ?? url.searchParams.get("q");
  if (initial !== null) {
    url.hash = "";
    url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }
  const state = initial === null ? saved : null;
  input.value = (initial ?? state?.query ?? "").slice(0,160);
  for (const [name, control] of Object.entries(controls)) {
    if ([...control.options].some(o => o.value === state?.[name])) control.value = state[name];
    control.addEventListener("change", () => find());
  }
  const setState = update => history.replaceState({archiveSearch:{...history.state?.archiveSearch,...update}}, "");
  async function find(page = 1, backTo = "") {
    const token = ++revision;
    const query = input.value.trim().slice(0,160);
    const exact = mode.value === "exact";
    const phrase = exact ? query : normalize(query);
    const terms = phrase.split(" ").filter(Boolean);
    const active = Boolean(query || kind.value || period.value || place.value || axis.value);
    setState({query, page, backTo, ...Object.fromEntries(Object.entries(controls).map(([key,c])=>[key,c.value]))});
    groups.replaceChildren();
    directory.hidden = active;
    results.hidden = !active;
    if (!active) return;
    status.textContent = "يجري تحميل الفهرس…";
    try {
      dataset ??= index();
      const {records,names} = await dataset;
      if (token !== revision) return;
      const aliases = exact || !phrase ? [] : names.filter(n => n.clean.includes(phrase));
      const hits = [];
      for (const r of records) {
        if ((kind.value && r.group !== kind.value) || (place.value && !r.places.includes(place.value))
          || (period.value && !r.periods.includes(period.value)) || (axis.value && !r.axes.includes(axis.value))) continue;
        const text = exact ? r.fields : r.clean;
        const field = phrase ? text.findIndex(x => x.includes(phrase)) : -1;
        let rank, why;
        if (!query) [rank,why] = [1,"يطابق المرشّحات"];
        else if (field >= 0) {
          const literal = r.fields[field].includes(query);
          rank = (field === 0 ? 100 : field === 1 ? 85 : 75) + (literal ? 4 : 0);
          why = (literal ? "وردت العبارة" : "صيغة إملائية مطابقة") + [" في العنوان"," في الخلاصة"," في النص أو الفهرس"][Math.min(2,field)];
        } else if (exact || !phrase) continue;
        else if (terms.every(term=>text.some(x=>x.includes(term)))) [rank,why] = [45,"تظهر الكلمات متفرّقة"];
        else {
          const alias = aliases.find(n=>r.places.includes(n.id));
          if (!alias) continue;
          [rank,why] = [20,"صلة بالمكان · "+alias.name];
        }
        hits.push({r,rank,why,field});
      }
      hits.sort((a,b)=>b.rank-a.rank);
      const count = Math.max(1,Math.ceil(hits.length/size));
      page = Math.max(1,Math.min(page,count));
      status.textContent = hits.length ? "عدد النتائج "+fmt.format(hits.length)+" · الصفحة "+fmt.format(page)+" من "+fmt.format(count)
        : "لم تظهر نتائج. جرّب تهجئة أخرى أو وسّع المرشّحات.";
      if (!hits.length) return;
      const list = el("ol","","record-list");
      let target;
      for(const {r,why,field} of hits.slice((page-1)*size,page*size)) {
        const item=el("li");
        const link=el("a",r.title,"record-title");
        link.href=r.path;
        link.addEventListener("click",()=>setState({backTo:r.path,page}));
        if (r.path === backTo) target=link;
        const excerpt=field > 1 ? r.fields[field] : r.text;
        item.append(el("div",r.group+" · "+why,"record-meta"),link,el("p",excerpt));
        list.append(item);
      }
      groups.append(list);
      if (count > 1) {
        const nav=el("nav","","result-pages");
        nav.setAttribute("aria-label","صفحات نتائج البحث");
        for(const [label,offset] of [["السابق",-1],["التالي",1]]) {
          const button=el("button",label,"map-event");
          button.disabled=page+offset<1 || page+offset>count;
          button.onclick=async()=>{await find(page+offset);status.tabIndex=-1;status.focus();status.scrollIntoView({block:"start"})};
          nav.append(button);
        }
        groups.append(nav);
      }
      if (target) requestAnimationFrame(()=>{target.focus({preventScroll:true});target.scrollIntoView({block:"center"})});
    } catch (error) {
      if (token !== revision) return;
      dataset = undefined;
      status.textContent = "تعذّر تحميل الفهرس. يمكنك تصفّح المواد حسب الفترة أدناه.";
      directory.hidden = false;
    }
  }
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    await find();
    if (!results.hidden && status.getBoundingClientRect().top > innerHeight * .65) {
      input.blur();
      status.scrollIntoView({block:"start"});
    }
  });
  filters.hidden=false;
  document.querySelector("#clear-search").onclick=()=>{
    input.value="";
    for(const c of Object.values(controls)) c.value="";
    find();input.focus();
  };
  find(state?.page,state?.backTo);
})();
