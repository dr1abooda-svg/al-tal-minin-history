import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = dirname(fileURLToPath(import.meta.url));
const files = new Map();
const data = JSON.parse(readFileSync(resolve(root, "content.json"), "utf8"));
const { articles, sources, questions, periods, axes, releases } = data;
const byArticle = new Map(articles.map(a => [a.id, a]));
const byAxis = new Map(axes.map(a => [a.id, a]));
const number = n => n.toLocaleString("ar-EG");
const places = JSON.parse(readFileSync(resolve(root, "places.json"), "utf8"));
const events = JSON.parse(readFileSync(resolve(root, "events.json"), "utf8"));
const entities = JSON.parse(readFileSync(resolve(root, "entities.json"), "utf8"));
const documents = JSON.parse(readFileSync(resolve(root, "documents.json"), "utf8"));
const institutions = JSON.parse(readFileSync(resolve(root,"institutions.json"),"utf8"));
const institutionPath = id=>"institution-"+id+".html";
const comparisons = JSON.parse(readFileSync(resolve(root, "comparisons.json"), "utf8"));
const memory = JSON.parse(readFileSync(resolve(root, "memory.json"), "utf8"));
const siteUrl = "https://dr1abooda-svg.github.io/al-tal-minin-history/";
const siteName = "أرشيف التل وتل منين";
const sectionNames = {
  articles: "الموسوعة",
  sources: "المصادر",
  questions: "قيد التحقيق",
  explore: "الخريطة والزمن",
  people: "الأعلام والعائلات",
  library: "مكتبة الوثائق",
  memory: "ذاكرة المدينة",
  method: "عن الأرشيف",
};

const html = value => String(value).replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const articlePath = id => `article-${id}.html`;
const sourcePath = id => `source-${id}.html`;
const questionPath = id => `question-${id}.html`;
const placePath = id => `place-${id}.html`;
const entityPath = id => `profile-${id}.html`;
const documentPath = id => `document-${id}.html`;
const periodsById = new Map(periods.map(period => [period.id, period]));
const sourcesById = new Map(sources.map(source => [source.id, source]));

const precisionNames = {day:"يوم محدد",month:"شهر",year:"سنة",range:"فترة",approx:"تقدير",disputed:"تاريخ مختلف عليه"};
function validateContent() {
  for (const group of [axes, articles, sources, questions, periods, places, events, entities, institutions, memory.visuals, memory.testimonies, memory.pairs]) {
    assert.equal(new Set(group.map(entry => entry.id)).size, group.length, "Duplicate record ID");
    for (const entry of group) {
      assert.match(entry.id, /^[a-z][a-z0-9-]*$/);
      assert.ok(entry.title || entry.name, `Missing title for ${entry.id}`);
    }
  }
  assert.equal(new Set(articles.map(a => a.title)).size, articles.length);
  assert.equal(axes.reduce((sum, a) => sum + a.target, 0), 250);
  assert.equal(releases.at(-1).edition, Number(data.version.split(".")[0]));
  for (const release of releases) {
    assert.equal(articles.filter(a => a.edition === release.edition).length, release.count);
  }
  for (const article of articles) {
    assert.ok(periodsById.has(article.period), article.id);
    assert.ok(byAxis.has(article.axis) && article.scope && article.summary && article.focus, article.id);
    assert.ok(releases.some(r => r.edition === article.edition), article.id);
    for (const axis of article.also || []) assert.ok(axis!==article.axis && byAxis.has(axis),article.id);
    assert.ok(!article.question || questions.some(q => q.id === article.question), article.id);
    assert.ok(article.related.length && article.related.every(id => id !== article.id && byArticle.has(id)), article.id);
    assert.ok(article.sections.length >= 3, article.id);
    assert.equal(new Set(article.sections.map(s => s.id)).size, article.sections.length, article.id);
    for (const section of article.sections) {
      assert.match(section.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
      assert.ok(section.title && section.text, article.id);
      validateReferences(section);
    }
  }
  for (const question of questions) {
    assert.ok(periodsById.has(question.period), question.id);
    validateReferences(question);
  }
  for (const source of sources) {
    assert.equal(new URL(source.url).protocol, "https:", source.id);
    assert.ok(source.locator && source.note, source.id);
    if (source.original) assert.ok(sourcesById.has(source.original) && source.original !== source.id && source.relation, source.id);
  }
  for (const place of places) {
    if (place.lat == null) {
      assert.ok(place.lon == null && place.precision && !place.reference, place.id);
    } else {
      assert.ok(Number.isFinite(place.lat) && Math.abs(place.lat) <= 90, place.id);
      assert.ok(Number.isFinite(place.lon) && Math.abs(place.lon) <= 180, place.id);
      assert.ok(["www.openstreetmap.org","mapcarta.com"].includes(new URL(place.reference).hostname), place.id);
    }
    validateReferences({ ...place, refs: place.sources });
    for (const id of place.articles) assert.ok(articles.some(item => item.id === id), id);
    for (const id of place.questions) assert.ok(questions.some(item => item.id === id), id);
  }
  for (const event of events) {
    assert.ok(Number.isFinite(event.sort) && event.date && event.where, event.id);
    assert.ok(periodsById.has(event.period) && byAxis.has(event.axis) && Object.hasOwn(precisionNames,event.precision),event.id);
    assert.ok(event.precision !== "range" || Number.isInteger(event.until) && event.until >= Math.floor(event.sort), event.id);
    assert.ok(event.precision !== "day" || /^\d{4}-\d{2}-\d{2}$/.test(event.iso) && new Date(event.iso).toISOString().startsWith(event.iso),event.id);
    assert.ok(sourcesById.has(event.source), event.id);
    for (const id of event.places) assert.ok(places.some(item => item.id === id), id);
    if (event.article) assert.ok(articles.some(item => item.id === event.article), event.article);
    if (event.question) assert.ok(questions.some(item => item.id === event.question), event.question);
  }
  for (const entity of entities) {
    validateReferences(entity);
    assert.ok(periodsById.has(entity.period), entity.id);
    assert.ok(["شخص", "عائلة"].includes(entity.type), entity.id);
    for (const id of entity.places) assert.ok(places.some(item => item.id === id), id);
    for (const id of entity.events) assert.ok(events.some(item => item.id === id), id);
    for (const id of entity.articles) assert.ok(articles.some(item => item.id === id), id);
    for (const tie of entity.roles||[]) {
      assert.ok(tie.label && tie.detail && entity.refs.includes(tie.source),entity.id);
    }
    for (const relation of entity.links) {
      assert.ok(entities.some(item => item.id === relation.to), relation.to);
      assert.ok(sourcesById.has(relation.source), relation.source);
    }
  }
  assert.equal(new Set(documents.map(entry => entry.source)).size, documents.length, "Duplicate document");
  const documentIds = new Set(documents.map(entry => entry.source));
  for (const org of institutions) {
    for (const [key,group] of Object.entries({places,articles,people:entities,events})) {
      for (const ref of org[key]) assert.ok(group.some(e=>e.id===ref),org.id+" "+ref);
    }
    for (const ref of org.docs) assert.ok(documentIds.has(ref),org.id+" "+ref);
  }
  for (const document of documents) {
    assert.ok(sourcesById.has(document.source) && document.reading, document.source);
    if (document.columns) assert.ok(document.rows?.every(row => row.length === document.columns.length), document.source);
    if (document.image) assert.ok(existsSync(resolve(root, document.image.path)), document.image.path);
  }
  for (const comparison of comparisons) {
    assert.ok(documentIds.has(comparison.left.source) && documentIds.has(comparison.right.source), comparison.id);
    if (comparison.followup) assert.ok(questions.some(q => q.id === comparison.followup), comparison.id);
  }
  for (const pair of memory.pairs) {
    assert.ok(pair.title && pair.conclusion && pair.items.length===2,pair.id);
    for(const item of pair.items) assert.ok(item.detail && byArticle.get(item.article)?.sections.some(s=>s.refs.includes(item.source)),pair.id);
  }
  for (const entry of [...memory.visuals, ...memory.testimonies]) {
    assert.ok(sourcesById.has(entry.source), entry.source);
    assert.ok(places.some(place => place.id === entry.place), entry.place);
    if (entry.image) assert.ok(existsSync(resolve(root, entry.image.path)), entry.image.path);
    if (entry.article) assert.ok(articles.some(article => article.id === entry.article), entry.article);
  }
}

function validateReferences(record) {
  assert.ok(record.refs.length > 0, "Every historical section or question needs a source");
  for (const id of record.refs) assert.ok(sourcesById.has(id), `Missing source: ${id}`);
}

const privacy = `<div class="privacy" id="analytics-privacy" hidden>
  <p id="cloudflare-notice" hidden>يستخدم الموقع Cloudflare Web Analytics لإحصاءات الزيارات المجمّعة.</p>
  <details id="analytics-settings" hidden>
    <summary>خيارات التحليلات</summary>
    <p>بموافقتك، يستخدم الموقع Google Analytics لقياس مشاهدات الصفحات. يمكنك رفض القياس أو تغيير اختيارك هنا في أي وقت.</p>
    <div class="actions">
      <button type="button" id="allow-analytics">السماح بالقياس</button>
      <button type="button" id="deny-analytics">عدم السماح</button>
    </div>
    <p id="analytics-status" role="status"></p>
  </details>
</div>`;

function page(path, title, description, body, { search = false, atlas = false, library = false } = {}) {
  const prefix = path.includes("/") ? "../" : "./";
  const current = path.startsWith("document-") ? "library" : path.startsWith("profile-") ? "people" : path.startsWith("place-") ? "explore" : path.startsWith("article-") ? "articles" :
    path.startsWith("source-") ? "sources" : path.startsWith("question-") ? "questions" : path.replace(".html", "");
  const nav = Object.entries(sectionNames).map(([id, name]) =>
    `<a href="${prefix}${id}.html"${current === id ? ' aria-current="true"' : ""}>${name}</a>`).join("");
  const canonical = path === "index.html" ? siteUrl : siteUrl + path;

  files.set(path, `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${html(description)}">
  ${path === "index.html" ? '<meta name="google-site-verification" content="D7kgadDrrdnB3zpKI3mFbXgS_pk0qoxIMCq4gVQQ17U">' : ""}
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="data:,">
  <title>${html(title === siteName ? title : `${title} | ${siteName}`)}</title>
  <link rel="stylesheet" href="${prefix}archive.css">
  ${atlas ? '<link rel="stylesheet" href="leaflet.css">' : ""}
  ${path === "memory.html" ? '<script defer src="memory.js"></script>' : ""}
  ${path === "articles.html" || path.startsWith("article-") || path === "people.html" ? '<script defer src="reading.js"></script>' : ""}
  ${search ? `<script defer src="${prefix}search.js"></script>` : ""}
  <script defer src="${prefix}metrics.js" data-ga-id="G-ZJ2BZHRVQS" data-cloudflare-token="0b0995cf94fd4c479b79a5e76665ea95"></script>
  ${atlas ? '<script defer src="leaflet.js"></script><script defer src="explore.js"></script>' : ""}
  ${library ? '<script defer src="library.js"></script>' : ""}
</head>
<body>
  <a class="skip" href="#main">انتقل إلى المحتوى</a>
  <header class="masthead">
    <div class="shell header-row">
      <a class="brand" href="${prefix}" aria-label="أرشيف التل وتل منين، الرئيسية"><span class="brand-mark" aria-hidden="true">تل</span>أرشيف التل</a>
      <nav aria-label="أقسام الأرشيف">${nav}</nav>
    </div>
  </header>
  <main class="shell" id="main">${body}</main>
  <footer class="shell site-footer">
    <div class="footer-row"><a href="${prefix}method.html">منهج الأرشيف</a><a href="https://github.com/dr1abooda-svg/al-tal-minin-history">سجلّ المشروع على GitHub</a><a href="${prefix}releases.html">سجل الإصدارات</a></div>
    ${privacy}
  </footer>
</body>
</html>\n`.replace(/[ \t]+$/gm, ""));
}

function list(items, path) {
  return `<ul class="record-list">${items.map(item => `<li${item.lookup ? ` data-lookup="${html(item.lookup)}"` : ""}>
    <div class="record-meta">${html(item.topic ?? item.type ?? item.status)}</div>
    <a class="record-title" href="${path(item.id)}">${html(item.title)}</a>
    <p>${html(item.summary ?? `${item.by}، ${item.year}`)}</p>
  </li>`).join("")}</ul>`;
}

function heading(title, description) {
  return `<div class="page-heading"><h1>${html(title)}</h1><p>${html(description)}</p></div>`;
}

function citations(refs, fragment) {
  return `<ul class="citations" aria-label="شواهد هذه الفقرة">${refs.map(id =>
    `<li><a href="${sourcePath(id)}${fragment ? `#use-${fragment}` : ""}">${html(sourcesById.get(id).title)}</a></li>`).join("")}</ul>`;
}

function sourceUsage(sourceId) {
  return articles.flatMap(article => article.sections.flatMap(section =>
    section.refs.includes(sourceId) ? [{ article, section }] : []));
}

validateContent();

const orderedEvents = [...events].sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id));

function citationLine(source) {
  const edition = source.edition ? "، " + source.edition : "";
  const original = source.original ? " " + source.relation + " «" + sourcesById.get(source.original).title + "»." : "";
  return `${source.by}، «${source.title}»، ${source.year}${edition}، ${source.locator}.${original} ${source.url}`;
}

function sourceRelations(source) {
  const links = sources.filter(other => other.original === source.id || other.id === source.original);
  if (!links.length) return "";
  return `<div><dt>صلة النسخ</dt><dd>${links.map(other => `<a href="${sourcePath(other.id)}">${html(other.title)}</a> · ${html(other.original === source.id ? other.relation : source.relation)} ${html(sourcesById.get(other.original === source.id ? source.id : other.id).title)}`).join("<br>")}</dd></div>`;
}

function copyCitation(source) {
  return `<div class="citation-tool">
    <label for="citation-${source.id}">الإحالة العلمية</label>
    <textarea id="citation-${source.id}" readonly rows="4">${html(citationLine(source))}</textarea>
    <button type="button" class="map-event" data-copy="citation-${source.id}" hidden>انسخ الإحالة</button>
    <p class="copy-status" role="status"></p>
  </div>`;
}

function documentImage(image) {
  return `<figure class="historical-image">
    <a href="${html(image.path)}"><img src="${html(image.path)}" alt="${html(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy"></a>
    <figcaption>${html(image.credit)} <a href="${html(image.creditUrl)}">المجموعة الرقمية</a> · <a href="${html(image.licenseUrl)}">شروط الإتاحة</a></figcaption>
  </figure>`;
}

function memoryCard(entry) {
  return `<article class="visual-entry" id="${entry.id}">
    <h3>${html(entry.title)}</h3>
    <p class="record-meta">${html(entry.kind)} · ${html(entry.date)}</p>
    ${documentImage(entry.image)}
    <p>${html(entry.note)}</p>
    <p><a href="${sourcePath(entry.source)}">بطاقة المصدر</a> · <a href="${placePath(entry.place)}">بطاقة المكان</a></p>
  </article>`;
}

page("memory.html", "ذاكرة المدينة", "خرائط وصور مرخّصة وشهادات منشورة عن التل ومنين وجوارهما.", `
  ${heading("ذاكرة المدينة", "تصفّح صور الأماكن والخرائط والشهادات، مع تاريخ كل مادة وموضعها وحقوق عرضها.")}
  <nav class="memory-links" aria-label="داخل ذاكرة المدينة">
    <a href="#pairs">قارن الشواهد</a><a href="#map-compare">الخرائط عبر الزمن</a><a href="#photographs">الصور</a><a href="#oral-history">الشهادات</a>
  </nav>
  <section class="period" id="pairs">
    <div class="section-heading"><h2>قارن الشواهد</h2><a href="library.html">مقارنات الوثائق</a></div>
    <div class="pair-switch" hidden><label for="pair-choice">اختر سؤالًا للمقارنة</label>
    <select id="pair-choice">${memory.pairs.map(p=>`<option value="${p.id}">${html(p.title)}</option>`).join("")}</select>
    <button type="button" class="map-event" id="all-pairs" aria-pressed="false">عرض الكل</button></div>
    <div id="pair-list" aria-live="polite">
    ${memory.pairs.map(p=>`<article class="evidence-pair" id="${p.id}">
      <span class="record-meta">${html(p.type)}</span><h3>${html(p.title)}</h3>
      <div class="compare-grid">${p.items.map(item=>{
        const source=sourcesById.get(item.source);
        return `<div class="compare-col"><h4>${html(source.title)}</h4><p class="record-meta">${html(source.by)} · ${html(source.year)}</p>
          <p>${html(item.detail)}</p>
          <a href="${sourcePath(item.source)}">بطاقة المصدر</a> · <a href="${articlePath(item.article)}">قراءة الملف</a></div>`;
      }).join("")}</div>
      <p class="pair-result"><strong>حدود المقارنة</strong> ${html(p.conclusion)}</p>
      <a href="#${p.id}">رابط هذه المقارنة</a>
    </article>`).join("")}</div>
  </section>
  <section class="period" id="map-compare">
    <div class="section-heading"><h2>الخرائط عبر الزمن</h2><a href="explore.html">افتح الخريطة التفاعلية</a></div>
    <p class="memory-note">يعرض رسم ١٩١٩ مواضع في محيط دمشق، بينما يبرز رسم ٢٠١٣ نطاق منطقة التل إداريًا. تختلف زاوية العرض والمقياس في الرسمين. يرجع القارئ في الأولى إلى شريط المسافات المطبوع، والثانية رسم لنطاق إداري أوسع. لا تمثل المسافة نفسها على الشاشة طولًا واحدًا على الأرض، ولا يقاس توسع المدينة بمساحة اللون.</p>
    <div class="compare-grid">${memory.visuals.filter(entry => entry.kind.includes("خريطة")).map(memoryCard).join("")}</div>
  </section>
  <section class="period" id="photographs">
    <div class="section-heading"><h2>الصور</h2></div>
    <p class="memory-note">تقارن الصورتان بين تفصيل معماري ومشهد عام في عين منين. تختلف زاوية الالتقاط، ويمثّل ٢٠٠٩ تاريخ رفع الصورة الثانية، لذلك لا يُستدلّ بالفرق بينهما على تغيّر الموقع في عشر سنوات.</p><div class="compare-grid">${memory.visuals.filter(entry => entry.kind === "صورة فوتوغرافية").map(memoryCard).join("")}</div>
  </section>
  <section class="period" id="oral-history">
    <div class="section-heading"><h2>الشهادات</h2></div>
    ${memory.testimonies.map(entry => `<article class="reading testimony" id="${entry.id}">
      <h3>${html(entry.title)}</h3><p>${html(entry.summary)}</p>
      <dl class="source-facts"><div><dt>تاريخ نشر الشهادة</dt><dd>${html(entry.published)}</dd></div>
      <div><dt>زمن الواقعة كما ترويها الشهادة</dt><dd>${html(entry.recalled)}</dd></div></dl>
      <p>${html(entry.access)}</p>
      <ul class="citations">
        <li><a href="${sourcePath(entry.source)}">بطاقة الشهادة وكيفية الرجوع إليها</a></li>
        <li><a href="${articlePath(entry.article)}">قراءة مادة الشهادة</a></li>
        <li><a href="${placePath(entry.place)}">المكان المرتبط</a></li>
      </ul>
    </article>`).join("")}
  </section>`);

function compareColumn(entry) {
  const source = sourcesById.get(entry.source);
  return `<div class="compare-col"><h3><a href="${documentPath(source.id)}">${html(source.title)}</a></h3>
    <p class="record-meta">${html(source.year)} · ${html(source.type)}</p>
    <p>${html(entry.finding)}</p><p class="record-meta">${html(source.locator)}</p>
    <p><a href="${sourcePath(source.id)}">بطاقة المصدر وحدود الشاهد</a></p></div>`;
}

function institutionLinks(field,id) {
  const links=institutions.filter(o=>o[field].includes(id));
  return links.length ? '<nav class="org-links" aria-label="مسارات المؤسسات"><strong>مسارات المؤسسات</strong> '+links.map(o=>'<a href="'+institutionPath(o.id)+'">'+html(o.title)+'</a>').join(' · ')+'</nav>' : "";
}

page("institutions.html","المؤسسات والخدمات","دليل للوصول من المؤسسة إلى وثائقها وأخبارها والأماكن والأشخاص المرتبطين بها.",
  heading("المؤسسات والخدمات","تتبّع مسار المدرسة أو الجمعية أو المرفق بين الوثيقة والحدث والمكان.")+
  list(institutions,institutionPath));

for(const org of institutions){
  const linked=org.articles.map(id=>byArticle.get(id));
  const trail=orderedEvents.filter(e=>org.events.includes(e.id));
  page(institutionPath(org.id),org.title,org.summary,`
    <div class="breadcrumbs"><a href="institutions.html">المؤسسات والخدمات</a><span>${html(org.type)}</span></div>
    ${heading(org.title,org.summary)}
    <div class="study">
      <aside>
        <h2>المكان</h2>
        ${org.places.map(id=>`<a class="place-ref" href="${placePath(id)}">${html(places.find(p=>p.id===id).name)}</a>`).join(" ")}
        ${org.people.length ? '<h2>أسماء في الشواهد</h2>'+entityLinks(entities.filter(e=>org.people.includes(e.id))) : ""}
        <h2>الفترات</h2>
        ${periods.filter(p=>linked.some(a=>a.period===p.id)).map(p=>`<a class="place-ref" href="#era-${p.id}">${html(p.name)}</a>`).join(" ")}
      </aside>
      <article class="reading">
        <h2>من مكتبة الوثائق</h2>
        <ul class="citations">${org.docs.map(id=>`<li><a href="${documentPath(id)}">${html(sourcesById.get(id).title)}</a> · ${html(sourcesById.get(id).year)}</li>`).join("")}</ul>
        <h2>على الخط الزمني</h2>
        <ul class="citations">${trail.map(e=>`<li><a href="explore.html#event-${e.id}">${html(e.date)} · ${html(e.title)}</a><p>${html(e.description)}</p></li>`).join("")}</ul>
        ${periods.filter(p=>linked.some(a=>a.period===p.id)).map(p=>`<section id="era-${p.id}"><h2>${html(p.name)}</h2>${list(linked.filter(a=>a.period===p.id),articlePath)}</section>`).join("")}
      </article>
    </div>`);
}

page("library.html", "مكتبة الوثائق", "الوثائق والخرائط والجداول، مع مقارنة مصادر التاريخ المحلي وإحالات قابلة للنسخ.", `
  ${heading("مكتبة الوثائق", "اطّلع على مادة الشاهد وموضعه، وقارن ما تسجّله الوثائق عن المكان والاسم والحدث.")}
  <p><a class="primary-link" href="institutions.html">تصفّح مسارات المؤسسات</a></p>
  <section><div class="section-heading"><h2>الوثائق المتاحة</h2></div>
    ${list(documents.map(document => ({ ...sourcesById.get(document.source),
      type: `${document.collection} · ${document.access}`, summary: document.reading,
    })), documentPath)}
  </section>
  <section class="period"><div class="section-heading"><h2>مقارنات المصادر</h2></div>
    ${comparisons.map(comparison => `<article class="comparison" id="${comparison.id}">
      <h3>${html(comparison.title)}</h3><p>${html(comparison.question)}</p>
      <div class="compare-grid">${compareColumn(comparison.left)}${compareColumn(comparison.right)}</div>
      <p class="synthesis">${html(comparison.synthesis)}</p>
      ${comparison.followup ? `<p><a href="${questionPath(comparison.followup)}">السؤال المرتبط في «قيد التحقيق»</a></p>` : ""}
      <p><a href="#${comparison.id}">رابط هذه المقارنة</a></p>
    </article>`).join("")}
  </section>`);

for (const document of documents) {
  const source = sourcesById.get(document.source);
  const related = comparisons.filter(comparison => [comparison.left.source, comparison.right.source].includes(source.id));
  page(documentPath(source.id), source.title, document.reading, `
    <div class="breadcrumbs"><a href="library.html">مكتبة الوثائق</a><span>${html(document.collection)}</span></div>
    ${heading(source.title, `${source.year} · ${document.access}`)}
    <article class="reading">
      ${institutionLinks("docs",source.id)}
      <h2>قراءة الشاهد</h2><p>${html(document.reading)}</p>
      ${document.image ? documentImage(document.image) : ""}
      ${document.columns ? `<div class="table-wrap" tabindex="0" role="region" aria-label="جدول البيانات"><table>
        <caption>${html(source.title)} · ${html(source.year)}</caption>
        <thead><tr>${document.columns.map(column => `<th scope="col">${html(column)}</th>`).join("")}</tr></thead>
        <tbody>${document.rows.map(row => `<tr><th scope="row">${html(row[0])}</th>${row.slice(1).map(cell => `<td>${html(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>` : ""}
      <h2>البطاقة والإحالة</h2>
      <p><a href="${sourcePath(source.id)}">فحص بطاقة المصدر</a> · <a href="${html(source.url)}" rel="noreferrer">افتح النسخة لدى الجهة الناشرة</a></p>
      ${copyCitation(source)}
      ${related.length ? `<h2>قارن مع مصادر أخرى</h2><ul class="citations">${related.map(comparison =>
        `<li><a href="library.html#${comparison.id}">${html(comparison.title)}</a></li>`).join("")}</ul>` : ""}
    </article>`, { library: true });
}

function entityLinks(items) {
  return items.length ? `<ul class="citations">${items.map(item =>
    `<li><a href="${entityPath(item.id)}">${html(item.name)}</a></li>`).join("")}</ul>` : "";
}

page("people.html", "الأعلام والعائلات", "بطاقات لأعلام وجماعات وردت لها شواهد في مواد أرشيف التل.", `
  ${heading("الأعلام والعائلات", "استكشف بطاقات الأسماء وعلاقاتها الموثّقة بالأماكن والأحداث والمصادر.")}
  <div class="profile-filter" hidden><label for="person-name">ابحث في الأسماء والمهن والمؤسسات</label>
    <input type="search" id="person-name" autocomplete="off"><output id="person-count"></output></div>
  ${["شخص", "عائلة"].map(type => `<section class="period"><div class="section-heading"><h2>${type === "شخص" ? "الأعلام" : "العائلات"}</h2></div>
    ${list(entities.filter(entity => entity.type === type).map(entity => ({
      ...entity, title: entity.name, type: periodsById.get(entity.period).name, lookup: [entity.name,...entity.aliases, entity.summary, entity.relation,...(entity.roles||[]).map(t=>t.label+" "+t.detail)].join(" "),
    })), entityPath)}</section>`).join("")}`);

for (const entity of entities) {
  page(entityPath(entity.id), entity.name, entity.summary, `
    <div class="breadcrumbs"><a href="people.html">الأعلام والعائلات</a><span>${html(entity.type)}</span></div>
    ${heading(entity.name, entity.summary)}
    <article class="reading">
      <dl class="source-facts">
        <div><dt>صيغ الاسم في الفهرس</dt><dd>${entity.aliases.map(html).join("، ")}</dd></div>
        <div><dt>المكان ودليل الصلة</dt><dd>${entity.places.map(id => `<a href="${placePath(id)}">${html(places.find(p => p.id === id).name)}</a>`).join("، ")}. ${html(entity.relation)}</dd></div>
      </dl>
      ${institutionLinks("people",entity.id)}
      ${entity.roles?.length ? `<h2>المهن والمؤسسات</h2><dl class="source-facts">${entity.roles.map(t=>`<div><dt>${html(t.label)}</dt><dd>${html(t.detail)} · <a href="${sourcePath(t.source)}">شاهد الصلة</a></dd></div>`).join("")}</dl>` : ""}
      <h2>المصادر</h2>${citations(entity.refs)}
      ${entity.links.length ? `<h2>علاقات موثّقة</h2><ul class="citations">${entity.links.map(link =>
        `<li><a href="${entityPath(link.to)}">${html(entities.find(target => target.id === link.to).name)}</a> · ${html(link.label)} · <a href="${sourcePath(link.source)}">دليل الصلة</a></li>`).join("")}</ul>` : ""}
      <h2>مواد مرتبطة</h2><ul class="citations">${entity.articles.map(id =>
        `<li><a href="${articlePath(id)}">${html(articles.find(item => item.id === id).title)}</a></li>`).join("")}
        ${entity.events.map(id => `<li><a href="explore.html#event-${id}">${html(events.find(event => event.id === id).title)}</a></li>`).join("")}</ul>
    </article>`);
}

function eventCards(items) {
  return items.map(event => `<article class="event" id="event-${event.id}" data-places="${html(event.places.join(" "))}"
    data-periods="${(event.periods||[event.period]).join(" ")}" data-axis="${event.axis}" data-precision="${event.precision}" data-period="${html(event.period)}" data-topic="${html(event.topic)}">
    <p class="event-date">${event.iso ? `<time datetime="${event.iso}">${html(event.date)}</time>` : html(event.date)} · ${precisionNames[event.precision]}</p>
    <span>${html(byAxis.get(event.axis).title)}</span>
    <h3>${html(event.title)}</h3>${institutionLinks("events",event.id)}<p>${html(event.description)}</p>
    <p class="record-meta">${html(event.where)} · ${html(event.topic)}</p>
    <ul class="citations">
      <li>تاريخ الشاهد · ${html(sourcesById.get(event.source).year)}<br><a href="${sourcePath(event.source)}">${html(sourcesById.get(event.source).title)}</a></li>
      ${event.article ? `<li><a href="${articlePath(event.article)}">اقرأ المقال</a></li>` : ""}
      ${event.question ? `<li><a href="${questionPath(event.question)}">تابع التحقيق</a></li>` : ""}
    </ul>
    ${event.places.some(id=>places.find(p=>p.id===id)?.lat != null) ? `<button class="map-event" type="button" hidden>اعرض المواضع على الخريطة</button>` : ""}
  </article>`).join("");
}

page("explore.html", "الخريطة والخط الزمني", "استكشف مواضع التل وجوارها، واربط الأحداث والمصادر بالمكان والزمن.", `
  ${heading("الخريطة والخط الزمني", "اختر موضعًا أو فترة لقراءة أحداث التل وجوارها، وراجع شاهد كل حدث.")}
  <section class="explore-map" aria-labelledby="place-heading">
    <div class="section-heading"><h2 id="place-heading">خريطة الأماكن</h2></div>
    <p>تبدأ الخريطة من التل. تمثّل الدائرة مجالًا تقريبيًا، وتبقى المواضع التي لم يتحدّد موقعها في الدليل النصي. اختر صلة خارج المدينة لعرضها.</p>
    <div id="map-choices" class="map-choices" hidden>
      <button id="show-map" type="button">افتح الخريطة التفاعلية</button>
      <button id="fit-map" type="button" hidden>عد إلى مدينة التل</button>
      <button id="nearby-map" type="button" hidden>اعرض التل وجوارها</button>
    </div>
    <p id="map-status" role="status" hidden></p>
    <div id="archive-map" role="region" aria-label="خريطة التل وما يجاورها" tabindex="0" hidden></div>
    <p id="point-note" role="status"></p>
    <div id="place-tools" hidden><label for="place-name">دليل المواضع</label>
      <input type="search" id="place-name" placeholder="ابحث باسم المكان">
      <select id="place-area" aria-label="نطاق المكان"><option value="">كل المواضع</option><option value="city">داخل المدينة</option><option value="near">منطقة التل</option><option value="far">صلات أبعد</option><option value="unknown">بلا إحداثيات</option></select>
      <span id="place-count" role="status"></span></div>
    <div class="place-strip" aria-label="قائمة المواضع">${places.map(place => `<div class="place-chip" data-place="${place.id}"
      data-area="${place.area ?? "near"}" data-lat="${place.lat ?? ""}" data-lon="${place.lon ?? ""}" data-radius="${place.radius ?? 0}" data-search="${html(place.aliases.join(" "))}">
        <a href="${placePath(place.id)}">${html(place.name)}</a>
        <span>${html(place.kind)} · ${place.lat == null ? "موضع غير معيّن" : place.radius ? "نطاق تقريبي" : "نقطة تمثيلية"}</span>
        <span>الملفات · ${number(place.articles.length)}</span>
        ${place.lat != null ? '<button type="button" class="locate" hidden>حدّد على الخريطة</button>' : ""}
        <button type="button" data-select-place="${place.id}" hidden>أحداث ${html(place.name)}</button>
      </div>`).join("")}</div>
  </section>
  <section class="timeline" aria-labelledby="timeline-heading">
    <div class="section-heading"><h2 id="timeline-heading">الخط الزمني</h2></div>
    <p>تُرتّب الفترات بحسب بدايتها والتقديرات في موضعها التقريبي. راجع تاريخ الشاهد أسفل كل واقعة. اختر مرشّحًا أو اجمع بين أكثر من واحد.</p>
    <button type="button" id="reset-timeline" class="map-event" hidden>أظهر كل الأحداث</button>
    <div id="timeline-filters" class="timeline-filters" hidden>
      <label>المكان<select id="event-place"><option value="">جميع المواضع</option>${places.map(place =>
        `<option value="${place.id}">${html(place.name)}</option>`).join("")}<option value="regional">نطاقات أوسع أو غير معيّنة</option></select></label>
      <label>الفترة<select id="event-period"><option value="">كل الفترات</option>${periods.map(period =>
        `<option value="${period.id}">${html(period.name)}</option>`).join("")}</select></label>
      <label>المحور<select id="event-axis"><option value="">كل المحاور</option>${axes.filter(a=>events.some(e=>e.axis===a.id)).map(a=>`<option value="${a.id}">${html(a.title)}</option>`).join("")}</select></label>
      <label>دقّة التاريخ<select id="event-precision"><option value="">كل التواريخ</option>${Object.entries(precisionNames).map(([id,v])=>`<option value="${id}">${v}</option>`).join("")}</select></label>
      <label>الموضوع<select id="event-topic"><option value="">كل الموضوعات</option>${[...new Set(events.map(e => e.topic))].map(topic =>
        `<option>${html(topic)}</option>`).join("")}</select></label>
    </div>
    <p id="timeline-status" role="status" hidden></p>
    <div class="event-stream">${eventCards(orderedEvents)}</div>
  </section>`, { atlas: true });

for (const place of places) {
  page(placePath(place.id), place.name, place.description, `
    <div class="breadcrumbs"><a href="explore.html">الخريطة والزمن</a><span>${html(place.kind)}</span></div>
    ${heading(place.name, place.description)}
    <div class="reading">
      <p><a class="primary-link" href="explore.html#place=${place.id}">${place.lat == null ? "المكان في الدليل" : "اعرض المكان وأحداثه"}</a></p>
      <dl class="source-facts">
        <div><dt>أسماء للبحث</dt><dd>${place.aliases.map(alias => `<bdi>${html(alias)}</bdi>`).join("، ")}</dd></div>
        <div><dt>دقّة الموضع</dt><dd>${html(place.precision || (place.radius ? "نطاق تمثيلي لا يرسم حدود الحي التاريخي." : "نقطة لتمثيل التجمّع المعاصر، تتغير حدود العمران عبر الزمن."))}</dd></div>
        ${place.reference ? `<div><dt>مصدر الإحداثيات المعاصرة</dt><dd><a href="${html(place.reference)}">${place.reference.includes("mapcarta.com") ? "GeoNames عبر Mapcarta" : "مساهمو OpenStreetMap"}</a></dd></div>` : ""}
      </dl>
      ${institutionLinks("places",place.id)}
      <h2>مواد مرتبطة بالمكان</h2>
      <ul class="citations">${place.articles.map(id => `<li><a href="${articlePath(id)}">${html(articles.find(a => a.id === id).title)}</a></li>`).join("")}
        ${place.questions.map(id => `<li><a href="${questionPath(id)}">${html(questions.find(q => q.id === id).title)}</a></li>`).join("")}
      </ul>
      ${entities.some(entity => entity.places.includes(place.id))
        ? `<h2>أعلام وعائلات</h2>${entityLinks(entities.filter(entity => entity.places.includes(place.id)))}` : ""}
      <h2>مراجع الملفات المرتبطة بالمكان</h2>
      <p>تشمل هذه القائمة شواهد المقارنة. قد يتناول المرجع موضعًا آخر في الدراسة نفسها. اتبع إحالة الفقرة لمعرفة ما يوثّقه مباشرة.</p>${citations(place.sources)}
      ${[...memory.visuals, ...memory.testimonies].some(entry => entry.place === place.id) ? `<h2>ذاكرة المكان</h2>
        <ul class="citations">${[...memory.visuals, ...memory.testimonies].filter(entry => entry.place === place.id).map(entry =>
          `<li><a href="memory.html#${entry.id}">${html(entry.title)}</a></li>`).join("")}</ul>` : ""}
    </div>`);
}

page("index.html", siteName, "موسوعة تاريخية موثّقة عن مدينة التل في ريف دمشق وجوارها.", `
  <section class="hero">
    <div class="hero-copy">
      <p class="place-label">ريف دمشق، سوريا</p>
      <h1>أرشيف التل <br>وتل منين</h1>
      <p class="intro">موسوعة لتاريخ المدينة عبر العصور. اقرأ عن التل وجوارها، وتتبع الوثائق والشواهد التي تحمل أسماءها وأخبارها.</p>
      <p><a href="explore.html">استكشف الخريطة والخط الزمني</a></p>
      <form class="search-box" role="search" action="articles.html" method="get">
        <label for="home-search">ابحث في الأرشيف</label>
        <div><input type="search" name="q" id="home-search" placeholder="اسم مكان، وثيقة، موضوع"><button>بحث</button></div>
      </form>
    </div>
    <aside class="hero-index" aria-label="من الوثيقة إلى المدينة">
      <p>من الوثيقة إلى المدينة</p>
      <span class="hero-date">١٩٥١</span>
      <div class="hero-line"></div>
      <h2><a href="${articlePath("telephone-1951")}">التل ومنين في قرار مراكز الهاتف</a></h2>
      <p>صفّان في قرار إداري يساعدان على قراءة تاريخ خدمات الاتصال.</p>
      <a class="hero-source" href="${sourcePath("telephone-341")}">بطاقة المصدر · القرار ٣٤١</a>
    </aside>
  </section>
  <div class="axis-bar"><a href="topics.html">تصفّح المحاور العشرة</a><span>الملفات الموسوعية · ${number(articles.length)}</span><a href="releases.html">الإصدار <bdi>${data.version}</bdi></a></div>
  <div class="home-sections">
    <section><div class="section-heading"><h2>مواد من الموسوعة</h2><a href="articles.html">كل المقالات</a></div>
      ${list(articles.filter(a => a.edition === releases.at(-1).edition).slice(0, 3), articlePath)}
    </section>
    <section><div class="section-heading"><h2>قيد التحقيق</h2><a href="questions.html">الأسئلة المفتوحة</a></div>
      ${list(questions.slice(0, 2), questionPath)}
    </section>
  </div>
  <section class="period memory-home"><div class="section-heading"><h2>ذاكرة المدينة</h2><a href="memory.html">الصور والخرائط والشهادات</a></div>
    <div class="compare-grid">${memory.visuals.filter(entry => entry.id === "ain-manin-photo").map(entry =>
      `<figure class="historical-image"><a href="memory.html#${entry.id}" aria-label="${html(entry.title)}"><img loading="lazy" width="${entry.image.width}" height="${entry.image.height}" src="${entry.image.path}" alt="${html(entry.image.alt)}"></a>
      <figcaption>${html(entry.image.credit)} <a href="${html(entry.image.licenseUrl)}">الترخيص</a></figcaption></figure>`).join("")}
      <div><h3><a href="memory.html#ain-manin-photo">مشهد من عين منين</a></h3>
      <p>صورة من الجوار، مرفقة ببطاقة المصدر وتاريخ الإتاحة، مع خرائط وقراءات تساعد على فهم تاريخ المكان.</p></div>
    </div>
  </section>`, { search: true });

page("articles.html", "الموسوعة", "مقالات أرشيف التل بحسب الحقبة والموضوع مع إحالات إلى مصادرها.", `
  ${heading("الموسوعة", "اقرأ عن المدينة وابحث في المقالات والأماكن والوثائق والشهادات والأسئلة المفتوحة.")}
  <p><a href="institutions.html">دليل المؤسسات والخدمات</a> · <a href="library.html">تصفّح الوثائق</a></p>
  <details id="saved" class="saved" hidden>
    <summary>مفضّلتي <span id="saved-count"></span></summary>
    <p id="saved-info" role="status"></p><ul class="record-list" id="saved-items"></ul>
  </details>
  <form class="search-box directory-search" role="search" action="articles.html" method="get">
    <label for="archive-search">ابحث بالاسم أو الموضوع</label>
    <div><input type="search" id="archive-search" name="q" placeholder="ابحث عن التل أو تل منين"><button>بحث</button></div>
  </form>
  <div id="search-filters" class="timeline-filters" hidden>
    <label>نوع المادة<select id="search-kind"><option value="">كل المواد</option>${["المقالات","الأماكن","الأحداث","الأعلام","العائلات","المؤسسات","المصادر","الوثائق","الصور والخرائط","الشهادات","المقارنات","قيد التحقيق"].map(name => `<option>${name}</option>`).join("")}</select></label>
    <label>الفترة<select id="search-period"><option value="">كل الفترات</option>${periods.map(period => `<option value="${period.id}">${html(period.name)}</option>`).join("")}</select></label>
    <label>المكان<select id="search-place"><option value="">جميع الأماكن</option>${places.map(place => `<option value="${place.id}">${html(place.name)}</option>`).join("")}</select></label>
    <label>المحور<select id="search-axis"><option value="">كل المحاور</option>${axes.map(axis => `<option value="${axis.id}">${html(axis.title)}</option>`).join("")}</select></label>
    <label>المطابقة<select id="search-mode"><option value="">بالاسم وصِيَغه</option><option value="exact">العبارة الحرفية</option></select></label>
    <button id="clear-search" class="map-event" type="button">امسح البحث والمرشّحات</button>
  </div>
  <noscript><p>يمكن تصفّح المقالات حسب الحقبة أدناه. يتطلب البحث النصي تشغيل JavaScript.</p></noscript>
  <div id="search-results" hidden><p id="search-status" role="status"></p><div id="search-groups"></div></div>
  <div id="article-directory">
    <p><a class="primary-link" href="topics.html">تصفّح الملفات بحسب المحور</a></p>
    ${periods.map(period => `<section class="period" id="${period.id}"><div class="section-heading"><h2>${html(period.name)}</h2></div>
      <p>${html(period.note)}</p>${list(articles.filter(article => article.period === period.id), articlePath)}</section>`).join("")}
  </div>`, { search: true });

page("sources.html", "المصادر", "سجل المراجع والوثائق التي تسند مواد أرشيف التل.", `
  ${heading("المصادر", "لكل مصدر بطاقة تُبيّن الجهة والموضع الذي عوين وحدود ما يشهد به.")}
  <div class="timeline-filters" id="ref-tools" hidden>
    <label>ابحث في المراجع<input id="ref-q" type="search" placeholder="المؤلف، الجهة، الصفحة، رقم الوثيقة"></label>
    <label>نوع المصدر<select id="ref-kind"><option value="">كل الأنواع</option>${[...new Set(sources.map(s=>s.type))].sort((a,b)=>a.localeCompare(b,"ar")).map(t=>`<option>${html(t)}</option>`).join("")}</select></label>
    <button type="button" class="map-event" id="ref-clear">عرض الكل</button>
  </div>
  <p id="ref-count" role="status">عدد البطاقات · ${number(sources.length)}</p>
  <div class="reference-directory">${sources.map(s=>{
    const studies = [...new Set(sourceUsage(s.id).map(u=>u.article))];
    return `<section id="ref-${s.id}" data-type="${html(s.type)}">
      <span class="record-meta">${html(s.type)} · ${html(s.year)}</span>
      <h2><a href="${sourcePath(s.id)}">${html(s.title)}</a></h2>
      <p>${html(s.by)}${s.edition ? " · "+html(s.edition) : ""}</p>
      <p class="locator">${html(s.locator)}</p>
      ${studies.length ? `<details><summary>الدراسات المستشهِدة · ${number(studies.length)}</summary><ul>${studies.map(a=>`<li><a href="${articlePath(a.id)}#section-${a.sections.find(p=>p.refs.includes(s.id)).id}">${html(a.title)}</a></li>`).join("")}</ul></details>` : ""}
    </section>`;
  }).join("")}</div>`, {library:true});

page("questions.html", "قيد التحقيق", "أسئلة تاريخية في أرشيف التل تنتظر شاهدًا يحسمها.", `
  ${heading("قيد التحقيق", "هنا تُعرض الأسئلة التي لها إحالات قابلة للفحص. لكل سؤال بطاقة توضّح ما نعرفه والدليل الذي نبحث عنه.")}
  ${list(questions, questionPath)}`);

page("method.html", "عن الأرشيف", "منهج البحث والتوثيق والخصوصية في أرشيف التل.", `
  ${heading("عن الأرشيف", "موسوعة عربية عن مدينة التل في ريف دمشق، من أقدم العصور إلى اليوم.")}
  <article class="reading">
    <section><h2>كيف نقرأ الشاهد؟</h2><p>يشير كل مقال إلى موضع محدّد في وثيقة أو كتاب أو جدول منشور. نميّز النص الذي عوين أمامنا من النقل عن طبعة أو ملخّص، ونوثّق تاريخ المصدر وتاريخ الواقعة كلًّا على حدة. تُراجَع التهجئات بحسب الجغرافيا والسياق الإداري والزمني.</p></section>
    <section><h2>نطاق المدينة والجوار</h2><p>تُقرأ الأسماء بحسب استعمالها في كل مصدر. «التل» قد تدل على المدينة أو ناحية أو منطقة. تُذكر منين وغيرها من المواضع المجاورة حين توضّح الشواهد صلتها بتاريخ المدينة. صيغة «تل منين» مدرجة للبحث ولها سؤال مخصص في قسم التحقيق.</p></section>
    <section><h2>الحقوق وخصوصية الأفراد</h2><p>نعرض المواد التي تسمح شروطها بالعرض ونحيل إلى الجهة الحافظة عندما يكون الأصل مقيّدًا. تُراجع الروايات والأسماء بعناية، وتُميّز الإشارات المحتملة من العلاقات الموثقة.</p></section>
    <section><h2>دفعة الإطلاق</h2><p>تشمل الدفعة الأولى مقالات عن أسماء المواضع والتعداد والخدمات وذكر منين في كتب البلدان ومراسلات الإغاثة. يستمر البحث في الحقب والمصادر التي تظهر في <a href="questions.html">قيد التحقيق</a>.</p></section>
    <section><h2>تطوّر الأرشيف</h2><p>توسعت الموسوعة لتضمّ <a href="explore.html">الخريطة والخط الزمني</a> و<a href="people.html">الأعلام والعائلات</a> و<a href="institutions.html">المؤسسات</a> و<a href="library.html">مكتبة الوثائق</a> و<a href="memory.html">ذاكرة المدينة</a>. تزداد التغطية عبر الإصدارات مع فحص مصادر جديدة.</p></section>
  </article>`);

page("topics.html", "محاور الموسوعة", "دليل موضوعي لملفات المدينة وجوارها.", `
  ${heading("محاور الموسوعة", "تُحسب الدراسة مرة واحدة في محورها الرئيسي. وتظهر روابط إضافية تحت المحاور المتصلة بها.")}
  <div class="axis-grid">${axes.map(axis => {
    const items = articles.filter(a => a.axis === axis.id);
    const connected = articles.filter(a=>a.also?.includes(axis.id));
    return `<section id="${axis.id}"><h2>${html(axis.title)} <small>${number(items.length)}</small></h2>
      ${items.length ? `<ul>${items.map(a => `<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul>` : "<p>البحث جارٍ في هذا المحور.</p>"}
      ${connected.length?`<details><summary>من محاور أخرى · ${number(connected.length)}</summary><ul>${connected.map(a=>`<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul></details>`:""}</section>`;
  }).join("")}</div>`);

page("releases.html", "سجل الإصدارات", "تغييرات الموسوعة منذ بدء التوسّع.", `
  ${heading("سجل الإصدارات", "بدأ التوسع الموسوعي من الإصدار السادس. تحسب الدراسة مرة واحدة عند اكتمالها، وتُفهرس بطاقات المصادر والأماكن على حدة.")}
  <article class="reading">${[...releases].reverse().map(r => `<section id="edition-${r.edition}">
    <h2>الإصدار ${number(r.edition)}</h2><p>${html(r.notes)}</p>
    <p>الملفات المكتملة في الدفعة · ${number(r.count)}</p>
    ${r.edition === 14 ? `<h3>مراجعة المواد السابقة</h3>
    <p>أضفنا إلى <a href="article-aid-letter-2016.html#section-delivery">ملف موافقات الإغاثة</a> ما أعلنه <a href="source-icrc-feb.html">الصليب الأحمر</a> عن بدء التلقي، وأبقينا <a href="article-delivery-dispute.html">الخلاف على الحمولة</a> مفتوحًا.</p>
    <p>أضفنا <a href="source-geo-tal.html">المعجم الجغرافي</a> لتوضيح موقع المدينة في <a href="article-qalamun-flints.html#section-p3">دراسة الواديين</a>. وأصبح المحور الأول للوحة البانوراما التاريخ المعاصر لارتباطها بذكرى ٢٠٢٥، ولتفسير اسم منين الجغرافيا لاتصاله بأسماء المواضع. بقي الملفان في فهرس التراث أيضًا.</p>` : ""}
    <ul>${articles.filter(a => a.edition === r.edition).map(a => `<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul>
    </section>`).join("")}</article>`);

for (const article of articles) {
  const axis = byAxis.get(article.axis);
  const question = questions.find(q => q.id === article.question);
  const localPlaces = places.filter(p => p.articles.includes(article.id));
  page(articlePath(article.id), article.title, article.summary, `
    <div class="breadcrumbs"><a href="articles.html">الموسوعة</a><a href="topics.html#${axis.id}">${html(axis.title)}</a><span>${html(periodsById.get(article.period).name)}</span></div>
    <header class="page-heading study-heading"><h1>${html(article.title)}</h1><p><strong>الخلاصة</strong> · ${html(article.summary)}</p></header>
    <div class="save-actions" hidden><button type="button" class="map-event" id="save-file" data-save="${article.id}" aria-pressed="false">أضف إلى المفضّلة</button>
      <a href="articles.html#saved">مفضّلتي</a><span id="saved-info" role="status"></span></div>
    <div class="study">
      <aside><span class="record-meta">${html(article.scope)}</span><h2>${html(article.focus)}</h2>
        <nav aria-label="فقرات الدراسة"><ol>${article.sections.map(s => `<li><a href="#section-${s.id}">${html(s.title)}</a></li>`).join("")}</ol></nav>
        ${(article.also||[]).map(id=>`<a class="place-ref" href="topics.html#${id}">${html(byAxis.get(id).title)}</a>`).join(" ")}
        ${localPlaces.map(p => `<a class="place-ref" href="${placePath(p.id)}">${html(p.name)}</a>`).join(" ")}
      </aside>
      <article class="reading" aria-label="الدراسة والشواهد">${article.sections.map(section =>
        `<section id="section-${section.id}"><h2>${html(section.title)}</h2><p>${html(section.text)}</p>
          <div class="proof"><span>الشواهد</span>${citations(section.refs, `${article.id}-${section.id}`)}</div></section>`).join("")}
        ${question ? `<p class="research-link">قيد التحقيق · <a href="${questionPath(question.id)}">${html(question.title)}</a></p>` : ""}
        ${entities.some(entity => entity.articles.includes(article.id)) ? `<h2>أعلام وعائلات</h2>${entityLinks(entities.filter(entity => entity.articles.includes(article.id)))}` : ""}
        ${events.some(e=>e.article===article.id) ? `<h2>في الخط الزمني</h2><ul>${orderedEvents.filter(e=>e.article===article.id).map(e=>`<li><a href="explore.html#event-${e.id}">${html(e.date)} · ${html(e.title)}</a></li>`).join("")}</ul>` : ""}
        ${memory.pairs.filter(p=>p.items.some(s=>s.article===article.id)).map(p=>`<p class="research-link">قارن الشواهد · <a href="memory.html#${p.id}">${html(p.title)}</a></p>`).join("")}
        ${institutionLinks("articles",article.id)}
        <h2>ملفات متصلة</h2>${list(article.related.map(id => byArticle.get(id)), articlePath)}
      </article>
    </div>`);
}

for (const source of sources) {
  page(sourcePath(source.id), source.title, source.note, `
    <div class="breadcrumbs"><a href="sources.html">المصادر</a><span>${html(source.type)}</span></div>
    ${heading(source.title, source.by)}
    <div class="reading">
      <dl class="source-facts">
        <div><dt>التاريخ</dt><dd>${html(source.year)}</dd></div>
        ${source.edition ? `<div><dt>النسخة</dt><dd>${html(source.edition)}</dd></div>` : ""}
        ${sourceRelations(source)}
        <div><dt>موضع الشاهد</dt><dd>${html(source.locator)}</dd></div>
        <div><dt>ما أمكن التحقق منه</dt><dd>${html(source.note)}</dd></div>
      </dl>
      <p><a class="primary-link" href="${html(source.url)}" rel="noreferrer">افتح المصدر لدى الجهة الناشرة</a></p>
      ${documents.some(doc => doc.source === source.id) ? `<p><a href="${documentPath(source.id)}">قراءة الشاهد ومقارناته في مكتبة الوثائق</a></p>` : ""}
      ${copyCitation(source)}
      <h2>مواضع الإحالة إلى المصدر</h2>
      <ul class="citations">${sourceUsage(source.id).map(({ article, section }) =>
        `<li id="use-${article.id}-${section.id}"><a href="${articlePath(article.id)}#section-${section.id}">${html(article.title)} · ${html(section.title)}</a>
          <div class="return-note">موضع الشاهد · ${html(source.locator)} <a href="${html(source.url)}" rel="noreferrer">افتح الأصل المنشور</a></div></li>`).join("")}
        ${questions.filter(question => question.refs.includes(source.id)).map(question =>
          `<li><a href="${questionPath(question.id)}">${html(question.title)}</a></li>`).join("")}
      </ul>
      ${entities.some(entity => entity.refs.includes(source.id)) ? `<h2>أعلام وعائلات في الفهرس</h2>${entityLinks(entities.filter(entity => entity.refs.includes(source.id)))}` : ""}
    </div>`, { library: true });
}

for (const question of questions) {
  page(questionPath(question.id), question.title, question.summary, `
    <div class="breadcrumbs"><a href="questions.html">قيد التحقيق</a><span>${html(question.status)}</span></div>
    ${heading(question.title, question.summary)}
    <article class="reading"><section><h2>ما الذي يحسم السؤال؟</h2><p>${html(question.next)}</p></section>
    <section><h2>إحالات للفحص</h2>${citations(question.refs)}</section></article>`);
}

const searchRecords = [
  ...articles.map(entry => ({ path: articlePath(entry.id), title: entry.title, text: entry.summary, group: "المقالات",
    periods: [entry.period], places: places.filter(place => place.articles.includes(entry.id)).map(place => place.id),
    keywords: [entry.topic, entry.scope, entry.focus, periodsById.get(entry.period).name, ...entry.sections.flatMap(s => [s.title,s.text])].join("\n") })),
  ...sources.map(entry => ({ path: sourcePath(entry.id), title: entry.title, text: entry.note, group: "المصادر",
    periods: [...new Set([...articles.filter(a => a.sections.some(s => s.refs.includes(entry.id))), ...events.filter(e => e.source === entry.id)].map(item => item.period))],
    places: places.filter(place => place.sources.includes(entry.id)).map(place => place.id),
    keywords: `${entry.by} ${entry.year} ${entry.edition || ""} ${entry.locator}` })),
  ...questions.map(entry => ({ path: questionPath(entry.id), title: entry.title, text: entry.summary, group: "قيد التحقيق",
    periods: [entry.period], places: places.filter(place => place.questions.includes(entry.id)).map(place => place.id),
    keywords: entry.next })),
  ...places.map(entry => ({ path: placePath(entry.id), title: entry.name, text: entry.description, group: "الأماكن",
    periods: [...new Set(articles.filter(article => entry.articles.includes(article.id)).map(article => article.period))], places: [entry.id],
    keywords: entry.aliases.join(" ") })),
  ...institutions.map(o=>({path:institutionPath(o.id),title:o.title,text:o.summary,group:"المؤسسات",
    periods:[...new Set(o.articles.map(id=>byArticle.get(id).period))],places:o.places,
    keywords:[o.type,...o.people.map(id=>entities.find(e=>e.id===id).name)].join(" ")})),
  ...entities.map(entry => ({ path: entityPath(entry.id), title: entry.name, text: entry.summary,
    group: entry.type === "شخص" ? "الأعلام" : "العائلات", periods: [entry.period], places: entry.places,
    keywords: [...entry.aliases,entry.relation,...(entry.roles||[]).map(t=>t.label+" "+t.detail)].join(" ") })),
  ...events.map(entry => ({ path: `explore.html#event-${entry.id}`, title: entry.title, text: entry.description,
    group: "الأحداث", periods: entry.periods || [entry.period], places: entry.places, keywords: `${entry.date} ${entry.topic} ${entry.where} ${sourcesById.get(entry.source).year} ${precisionNames[entry.precision]}` })),
  ...documents.map(entry => {
    const related = articles.filter(article => article.sections.some(section => section.refs.includes(entry.source)));
    const source = sourcesById.get(entry.source);
    return { path: documentPath(entry.source), title: source.title, text: entry.reading, group: "الوثائق",
      periods: [...new Set(related.map(article => article.period))],
      places: places.filter(place => place.sources.includes(entry.source) || place.articles.some(id => related.some(article => article.id === id))).map(place => place.id),
      keywords: `${entry.collection} ${source.year} ${source.locator}` };
  }),
  ...memory.visuals.map(entry => ({ path: `memory.html#${entry.id}`, title: entry.title, text: entry.note, group: "الصور والخرائط",
    periods: [entry.id === "district-2013" ? "recent" : "modern"], places: [entry.place], keywords: `${entry.kind} ${entry.date}` })),
  ...memory.pairs.map(p=>({ path:"memory.html#"+p.id, title:p.title,text:p.conclusion,group:"المقارنات",
    periods:[...new Set(p.items.map(x=>byArticle.get(x.article).period))],
    places:places.filter(place=>p.items.some(x=>place.articles.includes(x.article))).map(x=>x.id),
    keywords:p.items.map(x=>x.detail).join(" ")})),
  ...memory.testimonies.map(entry => ({ path: `memory.html#${entry.id}`, title: entry.title, text: entry.summary, group: "الشهادات",
    periods: ["recent"], places: [entry.place], keywords: `${entry.published} ${entry.recalled}` })),
];
const relatedAxes = new Map();
for (const article of articles) {
  const targets = [articlePath(article.id), ...article.sections.flatMap(s => s.refs.flatMap(id => [sourcePath(id),documentPath(id)]))];
  if (article.question) targets.push(questionPath(article.question));
  for (const path of targets) {
    if (!relatedAxes.has(path)) relatedAxes.set(path, new Set());
    for (const a of [article.axis,...(article.also||[])]) relatedAxes.get(path).add(a);
  }
}
for (const record of searchRecords) {
  const linked = [...institutions.filter(o=>record.path===institutionPath(o.id)), ...places.filter(p => record.path === placePath(p.id)), ...entities.filter(e => record.path === entityPath(e.id))];
  const axes = new Set(relatedAxes.get(record.path));
  for (const id of linked.flatMap(x => x.articles)) axes.add(byArticle.get(id).axis);
  const event = events.find(e => record.path === `explore.html#event-${e.id}`);
  const memoryItem = [...memory.visuals, ...memory.testimonies].find(m => record.path === `memory.html#${m.id}`);
  if (event) axes.add(event.axis);
  const pair=memory.pairs.find(p=>record.path==="memory.html#"+p.id);
  if(pair) for(const item of pair.items) axes.add(byArticle.get(item.article).axis);
  const ref = memoryItem?.source;
  if (ref) for (const axis of relatedAxes.get(sourcePath(ref)) || []) axes.add(axis);
  record.axes = [...axes];
}
files.set("search-index.json", JSON.stringify(searchRecords));
files.set("names.json", JSON.stringify(places.map(({id,name,aliases}) => ({id,name,aliases}))));
files.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...files.keys()].filter(path => path.endsWith(".html")).map(path =>
  `  <url><loc>${siteUrl}${path === "index.html" ? "" : path}</loc></url>`).join("\n")}
</urlset>`);
files.set(".nojekyll", "");

const verify = process.argv.includes("--check");
for (const [path, content] of files) {
  if (path.endsWith(".html")) {
    for (const [, link] of content.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (link.startsWith("https://") || link === "data:,") continue;
      const url = new URL(link, siteUrl + path);
      assert.ok(url.href.startsWith(siteUrl), `Link outside archive from ${path}: ${link}`);
      const relativePath = url.pathname.slice(new URL(siteUrl).pathname.length) || "index.html";
      assert.ok(files.has(relativePath) || existsSync(resolve(root, relativePath)), `Broken link from ${path}: ${link}`);
      if (relativePath === "explore.html" && url.hash.startsWith("#place=")) {
        const place = new URLSearchParams(url.hash.slice(1)).get("place");
        assert.ok(places.some(item => item.id === place), `Unknown map place: ${link}`);
      } else if (url.hash) {
        assert.ok(files.get(relativePath)?.includes(`id="${url.hash.slice(1)}"`), `Missing anchor from ${path}: ${link}`);
      }
    }
  }
  const target = resolve(root, path);
  if (verify) {
    assert.ok(existsSync(target), `Missing generated file: ${path}`);
    assert.equal(readFileSync(target, "utf8").replace(/\r\n/g, "\n"), content, `Stale generated file: ${path}`);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}
console.log(`${verify ? "Verified" : "Generated"} ${files.size} files from ${articles.length} articles, ${sources.length} sources and ${questions.length} open questions`);
