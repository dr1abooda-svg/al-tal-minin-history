import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { glossaryPath, prepareGlossary, renderBacklinks, renderGlossaryPages } from "./glossary.mjs";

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
const documentsBySource = new Map(documents.map(document => [document.source, document]));
const institutions = JSON.parse(readFileSync(resolve(root,"institutions.json"),"utf8"));
const institutionPath = id=>"institution-"+id+".html";
const comparisons = JSON.parse(readFileSync(resolve(root, "comparisons.json"), "utf8"));
const memory = JSON.parse(readFileSync(resolve(root, "memory.json"), "utf8"));
const glossary = prepareGlossary(JSON.parse(readFileSync(resolve(root, "glossary.json"), "utf8")));
const siteUrl = "https://dr1abooda-svg.github.io/al-tal-minin-history/";
const siteName = "أرشيف التل وتل منين";
const sectionNames = {
  articles: "الموسوعة",
  sources: "المصادر",
  questions: "قيد التحقيق",
  explore: "الخريطة والزمن",
  people: "الأعلام والأسر",
  library: "مكتبة الوثائق",
  memory: "ذاكرة المدينة",
  glossary: "المعجم",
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
const documentTitle = source => documentsBySource.get(source.id)?.title ?? source.title;
const citedTitle = source => source.workTitle ?? source.title;
const periodsById = new Map(periods.map(period => [period.id, period]));
const sourcesById = new Map(sources.map(source => [source.id, source]));

const precisionNames = {day:"يوم محدد",month:"شهر",year:"سنة",range:"فترة",approx:"تقدير",disputed:"تاريخ مختلف عليه"};
const families=JSON.parse(readFileSync(resolve(root, "families.json"),"utf8"));
const byFamily=new Map(families.map(f=>[f.id,f]));
const familyResearch = JSON.parse(readFileSync(resolve(root, "family-research.json"), "utf8"));
const familyGrades = {
  original: "موثّق بالأصل",
  corroborated: "مؤيّد بمصادر مستقلة",
  single: "رواية من مصدر واحد",
  conflicting: "مختلف فيه",
};
const witnessTypes = {
  original: "معاينة الأصل أو صورته",
  text: "معاينة نص المصدر",
  excerpt: "مقتطف منقول",
  catalogue: "وصف فهرسي",
  oral: "شهادة شفوية",
  transcript: "نقل نصّي",
  contextual: "شاهد للسياق",
};
const familySections = {
  history: "شواهد الاسم وتواريخها",
  origins: "الموطن وروايات القدوم",
  branches: "الفروع وأخبار القرابة",
  people: "الأعلام",
  places: "مواطن الحضور والانتشار",
};
const evidenceSections = {
  history: ["historic","harna","margin","past","roll","commons","oral","index","alpha","blog","note"],
  origins: ["journey","route"],
  branches: ["branch","parent","kin"],
};
const familyGaps = {
  history: "يُطلب شاهد مؤرّخ يعيّن موضع ذكر الاسم وزمنه.",
  origins: "يبقى موطن القدوم وتاريخه قيد التحقيق.",
  branches: "يُطلب سند يسمّي طرفَي الصلة أو الجدّ المشترك.",
  people: "يُطلب شاهد يسمّي أحد الأعلام ويعيّن صلته بالأسرة.",
  places: "يبقى تحقيق مواطن الانتشار بحاجة إلى شواهد تخصّ الأسرة.",
};
const surname = name => name.replace(/^ال/,"").replace(/[أإآ]/g,"ا");
families.sort((a,b)=>surname(a.name).localeCompare(surname(b.name),"ar"));
const familyPath = id => id + ".html";
const familyLink=id=>`<a href="${familyPath(id)}">${html(byFamily.get(id).name)}</a>`;
const familyLabels={
  index:"فهرس أحيكو المعاصر",alpha:"فهرس المعجم المحلي",blog:"مدخل في يوميات التل",roll:"جدول الأسر المنقول عن المشاع",
  harna:"أسماء حرنة في عرض الدراسة",margin:"أسماء حرنة في الهامش",historic:"ذكر منقول عن سجلّ قديم",past:"أخبار الأسماء القديمة",
  oral:"موضوع في وصف لقاء إرث",commons:"قائمة مجموعات المشاع",note:"قراءة في المصدر",branch:"فروع في رواية المعجم",parent:"أُدرج تحت",kin:"قرابة مروية مع",journey:"رواية القدوم",route:"رواية الانتقال"
};
const filtersFamily={historic:"الذكر العثماني المنقول",harna:"أسماء حرنة وهوامشها",roll:"جدول الأسر المنسوب إلى ١٩٤٠",kin:"الفروع والقرابة المروية",journey:"الموطن والقدوم",index:"الدليل المعاصر",oral:"لقاءات إرث",note:"ملاحظات ومقارنات"};
function familyTags(f){
  return [...new Set(f.evidence.map(e=>({branch:"kin",parent:"kin",route:"journey",margin:"harna"})[e.kind]||e.kind))];
}
function familyText(e) {
  switch(e.kind) {
    case "note": return e.info;
    case "historic":return `تضع القائمة المحلّية الاسم في مجموعة «${e.info}». ويبقى أقدم ذكر موثّق للأسرة بحاجة إلى مقابلة الأصل.`;
    case "harna":return "أدرجه عارض الكتاب في الأسماء التي ينسبها إلى وثائق حرنة. ويبقى تاريخ ذكره في الوثيقة مطلوبًا.";
    case "margin":return "أدرجه العارض في هامش أسماء حرنة التي غابت عن الوثائق التي راجعها الباحث.";
    case "roll":return `الصفّ ${number(+e.info)} في ترتيب النقل. إجماليّ الأفراد المدوّن ${number(+e.detail)}، وفي خانة الإناث ${e.women==="-"?"شرطة":number(+e.women)} وفي خانة الذكور ${e.men==="-"?"شرطة":number(+e.men)}.`;
    case "kin":return "قرابة يرويها المصدر مع "+e.info;
    case "parent":return "فرع منسوب في المعجم إلى "+e.info;
    case "branch":return "من فروعه بحسب المعجم "+e.info;
    case "journey":case "route":return `الموطن أو محطة القدوم في الرواية المحلية · ${e.info}${e.detail?" · "+e.detail:""}.`;
    case "oral":return "يَرِد الاسم في وصف الجزء الثاني المنشور في أيّار ٢٠٢٣. ويُرجع إلى التسجيل لتعيين ما ورد فيه عن الأسرة.";
    case "past":return "أورده صاحب المشاركة ضمن أخبار الأسر القديمة. ويُطلب شاهد مستقلّ لتعيين استمرار الاسم أو حضور الذرّيّة.";
    case "commons":return "ورد الاسم في رواية قسمة الأرض ضمن مجموعة من أصحاب الحصص. ويُطلب سند الحصّة لتعيين حقّ صاحبها.";
    default:return familyLabels[e.kind]+(e.info?" · "+e.info:"");
  }
}
function familyCard(f){
  const groups=new Map();
  for(const e of f.evidence){
    const key=e.source+"-"+e.kind;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(e);
  }
  const rows=[...groups.values()].sort((a,b)=>Number(b[0].kind==="note")-Number(a[0].kind==="note")).map(items=>{
    const e=items[0],s=sourcesById.get(e.source);
    return `<li><span class="f-label">${html(familyLabels[e.kind])}</span>
      ${e.target?items.map(t=>familyLink(t.target)).join("، "):["alpha","index","blog"].includes(e.kind)?"":items.map(t=>html(familyText(t))).join(" ")}
      <a class="f-source" href="${sourcePath(e.source)}">${html(s.title)}</a></li>`;
  }).join("");
  const key=surname(f.name).charAt(0);
  const names=[f.name,...f.variants,...(f.lookupForms||[])];
  const related=f.articles.map(id=>`<a href="${articlePath(id)}">${html(byArticle.get(id).title)}</a>`);
  const arrival = f.evidence.find(e => e.kind === "journey");
  const lead = f.evidence.find(e => ["historic","harna","margin","note","parent","roll"].includes(e.kind)) ?? f.evidence[0];
  return `<details class="family-row" id="${f.id}" data-tags="${familyTags(f).join(" ")}" data-letter="${html(key)}"
    data-words="${html([...names,...f.evidence.flatMap(e=>[e.kind==="roll"?"مشاع ١٩٤٠":e.info,e.kind==="roll"?"":e.detail])].join(" "))}">
    <summary><strong>${html(f.name)}</strong><span>${html(arrival?.info ? `القدوم المرويّ من ${arrival.info}` : familyLabels[lead.kind])}</span></summary>
    <div class="family-body">
      <a class="primary-link" href="${familyPath(f.id)}">اقرأ صفحة ${html(f.name)}</a>
      ${f.variants.length?`<p>صيغ للبحث · ${f.variants.map(html).join("، ")}</p>`:""}
      ${f.lookupForms?.length?`<p>صيغ للمقابلة في البحث · ${f.lookupForms.map(html).join("، ")}</p>`:""}
      <ul>${rows}</ul>
      ${f.see.length?`<p>أسماء للمقارنة · ${f.see.map(familyLink).join("، ")}</p>`:""}
      ${related.length?`<p>للقراءة في السياق · ${related.join(" · ")}</p>`:""}
    </div></details>`;
}
const familyRecords=families.map(f=>{
  const tags=familyTags(f);
  const periods=new Set(f.articles.map(a=>byArticle.get(a).period));
  if(tags.includes("roll")||tags.includes("commons"))periods.add("modern");
  if(tags.includes("historic")||f.evidence.some(e=>e.kind==="harna"))periods.add("ottoman");
  if(tags.includes("index")||tags.includes("oral")||tags.includes("blog")||tags.includes("alpha"))periods.add("recent");
  const head=familyResearch[f.id]?.find(note=>note.section==="history") || f.evidence.find(e=>e.kind==="note")||f.evidence.find(e=>e.kind==="journey")||f.evidence[0];
  return {path:familyPath(f.id),title:f.name,text:head.text || familyText(head),group:"العائلات",periods:[...periods],places:tags.includes("harna")?["harna","al-tal"]:["al-tal"],
    keywords:[...f.variants,...(f.lookupForms||[]),"آل "+f.name,"عائلة "+f.name,"أسرة "+f.name,...f.evidence.map(e=>familyText(e)),...(familyResearch[f.id]||[]).map(note=>note.text)].join("\n")};
});

function validateContent() {
  assert.equal(byFamily.size,families.length);
  for(const [id,notes] of Object.entries(familyResearch)) {
    assert.ok(byFamily.has(id) && notes.length, id);
    const assessedIds = new Set();
    for(const note of notes){
      assert.ok(Object.hasOwn(familySections,note.section) && note.text, id);
      validateReferences(note);
      if(note.profile) assert.ok(entities.some(entity=>entity.id===note.profile),id);
      if (note.relatedFamily) {
        assert.ok(note.relatedFamily !== id && byFamily.has(note.relatedFamily), id);
      }
      if (!note.assessment) continue;
      const {grade, witnesses, gap, question} = note.assessment;
      assert.match(note.id, /^[a-z][a-z0-9-]*$/);
      assert.ok(!assessedIds.has(note.id), `${id}: duplicate claim ${note.id}`);
      assessedIds.add(note.id);
      assert.ok(Object.hasOwn(familyGrades, grade) || (grade === "unresolved" && question), id);
      assert.deepEqual(witnesses.map(witness => witness.source), note.refs, id);
      assert.equal(new Set(note.refs).size, note.refs.length, id);
      for (const witness of witnesses) {
        assert.ok(Object.hasOwn(witnessTypes, witness.type) && witness.locator?.trim(), id);
      }
      if (grade === "original") assert.ok(witnesses.some(witness => witness.type === "original"), id);
      if (grade === "corroborated" || grade === "conflicting") {
        assert.ok(witnesses.filter(witness => witness.type !== "contextual").length >= 2, id);
      }
      if (question) {
        assert.ok(questions.some(entry => entry.id === question) && gap?.trim(), id);
      }
      if (["single", "conflicting"].includes(grade)) assert.ok(question, id);
    }
  }
  const roll=families.flatMap(f=>f.evidence.filter(e=>e.kind==="roll")).sort((a,b)=>Number(a.info)-Number(b.info));
  assert.deepEqual(roll.map(e=>Number(e.info)),Array.from({length:180},(_,i)=>i+1));
  assert.equal(roll.reduce((sum,e)=>sum+Number(e.detail),0),4974);
  for(const f of families){
    assert.ok(f.evidence.length && f.articles.every(id=>byArticle.has(id)), f.id);
    assert.ok(f.see.every(id=>byFamily.has(id)&&id!==f.id),f.id);
    if (f.lookupForms) {
      assert.ok(f.lookupForms.every(form=>typeof form==="string"&&form.trim()),f.id);
      assert.equal(new Set([f.name,...f.variants,...f.lookupForms]).size,1+f.variants.length+f.lookupForms.length,f.id);
    }
    validateReferences({refs:f.evidence.map(e=>e.source)});
    for(const e of f.evidence) {
      assert.ok(Object.hasOwn(familyLabels,e.kind),f.id);
      if(e.target) assert.ok(e.target!==f.id && byFamily.has(e.target),f.id);
    }
  }
  if(data.version==="15.0.0"){
    assert.equal(articles.length,250);
    for(const a of axes)assert.equal(articles.filter(x=>x.axis===a.id).length,a.target);
  }
  for (const group of [axes, articles, sources, questions, periods, places, events, entities, institutions, families, memory.visuals, memory.testimonies, memory.pairs]) {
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
  assert.equal(documentIds.size, documents.length, "Duplicate document source ID");
  for (const source of sources) {
    if (source.workTitle !== undefined) assert.ok(typeof source.workTitle === "string" && source.workTitle.trim(), source.id);
  }
  for (const org of institutions) {
    for (const [key,group] of Object.entries({places,articles,people:entities,events})) {
      for (const ref of org[key]) assert.ok(group.some(e=>e.id===ref),org.id+" "+ref);
    }
    for (const ref of org.docs) assert.ok(documentIds.has(ref),org.id+" "+ref);
  }
  for (const document of documents) {
    assert.ok(sourcesById.has(document.source) && document.reading, document.source);
    if (document.title !== undefined) assert.ok(typeof document.title === "string" && document.title.trim(), document.source);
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
    <summary>خيارات قياس الزيارات</summary>
    <p>يستخدم الموقع Google Analytics لقياس مشاهدات الصفحات عند موافقتك. ويمكنك تغيير اختيارك من هذه القائمة.</p>
    <div class="actions">
      <button type="button" id="allow-analytics">السماح بالقياس عبر Google Analytics</button>
      <button type="button" id="deny-analytics">رفض القياس عبر Google Analytics</button>
    </div>
    <p id="analytics-status" role="status"></p>
  </details>
</div>`;

function page(path, title, description, body, { search = false, atlas = false, library = false } = {}) {
  const prefix = path.includes("/") ? "../" : "./";
  const current = path.startsWith("document-") ? "library" : (path.startsWith("profile-") || path.startsWith("family-") || path==="families.html" || path==="families-review.html") ? "people" : path.startsWith("place-") ? "explore" : path.startsWith("article-") ? "articles" :
    path.startsWith("source-") ? "sources" : path.startsWith("question-") ? "questions" :
    path.startsWith("glossary-") ? "glossary" : path.replace(".html", "");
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
  ${path === "families.html" ? '<script defer src="families.js"></script>' : ""}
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
  <main class="shell" id="main">${body}${renderBacklinks(path, glossary.backlinks, html)}</main>
  <footer class="shell site-footer">
    <div class="footer-row"><a href="${prefix}method.html">منهج الأرشيف</a><a href="https://github.com/dr1abooda-svg/al-tal-minin-history">سجلّ المشروع على GitHub</a><a href="${prefix}releases.html">سجلّ الإصدارات</a></div>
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
  const original = source.original ? " " + source.relation + " «" + citedTitle(sourcesById.get(source.original)) + "»." : "";
  return `${source.by}، «${citedTitle(source)}»، ${source.year}${edition}، ${source.locator}.${original} ${source.url}`;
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
    <button type="button" class="map-event" id="all-pairs" aria-pressed="false">اعرض جميع المقارنات</button></div>
    <div id="pair-list" aria-live="polite">
    ${memory.pairs.map(p=>`<article class="evidence-pair" id="${p.id}">
      <span class="record-meta">${html(p.type)}</span><h3>${html(p.title)}</h3>
      <div class="compare-grid">${p.items.map(item=>{
        const source=sourcesById.get(item.source);
        return `<div class="compare-col"><h4>${html(source.title)}</h4><p class="record-meta">${html(source.by)} · ${html(source.year)}</p>
          <p>${html(item.detail)}</p>
          <a href="${sourcePath(item.source)}">بطاقة المصدر</a> · <a href="${articlePath(item.article)}">اقرأ الدراسة</a></div>`;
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
  return `<div class="compare-col"><h3><a href="${documentPath(source.id)}">${html(documentTitle(source))}</a></h3>
    <p class="record-meta">${html(source.year)} · ${html(source.type)}</p>
    <p>${html(entry.finding)}</p><p class="record-meta">${html(source.locator)}</p>
    <p><a href="${sourcePath(source.id)}">بطاقة المصدر وحدود الشاهد</a></p></div>`;
}

function institutionLinks(field,id) {
  const links=institutions.filter(o=>o[field].includes(id));
  return links.length ? '<nav class="org-links" aria-label="المؤسّسات ذات الصلة"><strong>المؤسّسات ذات الصلة</strong> '+links.map(o=>'<a href="'+institutionPath(o.id)+'">'+html(o.title)+'</a>').join(' · ')+'</nav>' : "";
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
        <ul class="citations">${org.docs.map(id=>`<li><a href="${documentPath(id)}">${html(documentTitle(sourcesById.get(id)))}</a> · ${html(sourcesById.get(id).year)}</li>`).join("")}</ul>
        <h2>على الخط الزمني</h2>
        <ul class="citations">${trail.map(e=>`<li><a href="explore.html#event-${e.id}">${html(e.date)} · ${html(e.title)}</a><p>${html(e.description)}</p></li>`).join("")}</ul>
        ${periods.filter(p=>linked.some(a=>a.period===p.id)).map(p=>`<section id="era-${p.id}"><h2>${html(p.name)}</h2>${list(linked.filter(a=>a.period===p.id),articlePath)}</section>`).join("")}
      </article>
    </div>`);
}

page("library.html", "مكتبة الوثائق", "الوثائق والخرائط والجداول، مع مقارنة مصادر التاريخ المحلي وإحالات قابلة للنسخ.", `
  ${heading("مكتبة الوثائق", "اطّلع على مادة الشاهد وموضعه، وقارن ما تسجّله الوثائق عن المكان والاسم والحدث.")}
  <p><a class="primary-link" href="institutions.html">تصفّح دليل المؤسّسات</a></p>
  <section><div class="section-heading"><h2>الوثائق المتاحة</h2></div>
    ${list(documents.map(document => ({ ...sourcesById.get(document.source),
      title: documentTitle(sourcesById.get(document.source)),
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
  page(documentPath(source.id), documentTitle(source), document.reading, `
    <div class="breadcrumbs"><a href="library.html">مكتبة الوثائق</a><span>${html(document.collection)}</span></div>
    ${heading(documentTitle(source), `${source.year} · ${document.access}`)}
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
      <p><a href="${sourcePath(source.id)}">اقرأ بطاقة المصدر</a> · <a href="${html(source.url)}" rel="noreferrer">افتح النسخة لدى الجهة الناشرة</a></p>
      ${copyCitation(source)}
      ${related.length ? `<h2>مقارنات بمصادر أخرى</h2><ul class="citations">${related.map(comparison =>
        `<li><a href="library.html#${comparison.id}">${html(comparison.title)}</a></li>`).join("")}</ul>` : ""}
    </article>`, { library: true });
}

function entityLinks(items) {
  return items.length ? `<ul class="citations">${items.map(item =>
    `<li><a href="${entityPath(item.id)}">${html(item.name)}</a></li>`).join("")}</ul>` : "";
}

const familyEvidenceEntries = families.flatMap(family => family.evidence);
const familyEvidenceByKind = Object.groupBy(familyEvidenceEntries, item => item.kind);
page("families.html","فهرس أسر التلّ وحرنة","الأسماء والكنى والفروع وروايات القدوم في الكتب والوثائق المنقولة وشهادات الأهالي.",`
  <div class="breadcrumbs"><a href="people.html">الأعلام والأسر</a><span>فهرس الأسماء</span></div>
  ${heading("أسر التلّ وحرنة", "ابحث بالاسم أو اللقب أو الموطن الوارد في الشاهد. وافتح مدخل الاسم للاطّلاع على أشهر إحالاته.")}
  <div class="family-intro">
    <section><h2>الأسماء وشواهد القرابة</h2><p>يضمّ الفهرس ${number(families.length)} مدخلًا للأسماء والفروع وصيغها. وقد تَرِد للأسرة الواحدة أسماء متعدّدة. وتُرجع القرابة إلى سند يسمّي طرفَيها ويعيّن وجه الصلة.</p>
    <a href="question-family-links.html">ما الذي يثبت اتصال فرعين؟</a></section>
    <section><h2>جدول الأسر وأرباع المشاع</h2>
      <p>يبدأ العدّ المنقول بصفّ سنجاب وينتهي بصفّ قداح. وعُيّنت أرقام الصفوف لمقابلة اختلاف المجاميع في الجدول المنسوب إلى سنة ١٩٤٠.</p>
      <a href="document-town-families.html">فروق حساب جدول الأسر</a> · <a href="article-household-counts.html">أثر الزواج في العدّ</a> · <a href="document-commons-1940.html">حصص الأرباع</a> · <a href="question-court-originals.html">البحث عن أصول الحجج</a>
    </section>
  </div>
  <details class="family-help"><summary>المصادر وحدود التغطية</summary>
    <p><a href="method.html#family-documentation">درجات توثيق أخبار الأسر</a> · <a href="families-review.html">حصيلة مراجعة صفحات الأسر</a></p>
    <p>في الفهرس ${number(familyEvidenceByKind.historic?.length ?? 0)} اسمًا من القوائم المنسوبة إلى سجلات قديمة، و${number(familyEvidenceByKind.harna?.length ?? 0)} اسمًا من قائمة حرنة و${number(familyEvidenceByKind.margin?.length ?? 0)} من هامشها، و${number(familyEvidenceByKind.roll?.length ?? 0)} صفًّا من جدول الأسر المنسوب إلى المشاع، و${number(familyEvidenceByKind.index?.length ?? 0)} إحالة إلى دليل أحيكو. وتتكرّر أسماء في الجدول، وقد يَرِد الاسم الواحد في أكثر من قائمة.</p>
    <p>أُدرجت صيغ متقاربة في الهمزة والتعريف لتيسير البحث. ويُرجع في إثبات رسم الاسم وتاريخ ذكره إلى الشاهد المعيّن في صفحته.</p>
    <p>تتقارب مادّتا المعجم المحلّي و«يوميات التلّ»، وتتكرّر إحالات عرض كتاب العلاوي في أكثر من موقع. وتبيّن بطاقات الشواهد ما عُوين من النصّ أو الصورة أو الوصف الفهرسيّ.</p>
    <p>${[...new Set(familyEvidenceEntries.map(e=>e.source))].map(id=>`<a href="${sourcePath(id)}">${html(sourcesById.get(id).title)}</a>`).join(" · ")}</p>
  </details>
  <p>قراءات مختارة · <a href="article-yusuf-faraj.html">فرج في حرنة</a> · <a href="article-jamous-digital.html">شجرة آل جاموس</a> · <a href="article-erth-series.html">لقاءات إرث</a> · <a href="article-asaad-branches.html">أسعد والشلبي واللاذقاني</a> · <a href="institution-family-council.html">مجلس عائلات التل</a></p>
  <div id="family-tools" hidden>
    <div class="family-fields"><label>الاسم أو الموطن أو تاريخ الذكر<input id="f-name" type="search" maxlength="100" autocomplete="off" placeholder="جرّب السوادي أو حلبون"></label>
    <label>نوع الشاهد<select id="f-kind"><option value="">كلّ الشواهد</option>${Object.entries(filtersFamily).map(([id,v])=>`<option value="${id}">${v}</option>`).join("")}</select></label>
    <button type="button" id="f-reset">عرض الجميع</button></div>
    <div id="f-letters" aria-label="أوائل الأسماء">${[...new Set(families.map(f=>surname(f.name).charAt(0)))].map(x=>`<button type="button" aria-pressed="false">${html(x)}</button>`).join("")}</div>
    <output id="f-count" aria-live="polite"></output>
  </div>
  <section id="families" aria-label="أسماء العائلات">${families.map(familyCard).join("")}</section>
  <p><a href="families.html">العودة إلى بداية الفهرس</a></p>`);

function familyPageEvidence(family, section) {
  const items = family.evidence.filter(evidence => evidenceSections[section]?.includes(evidence.kind));
  if(!items.length)return "";
  return `<ul class="family-proof">${items.map(evidence => {
    const source = sourcesById.get(evidence.source);
    const value = evidence.target ? familyLink(evidence.target) : html(familyText(evidence));
    const title = evidence.kind === "note" ? "" : `<strong>${html(familyLabels[evidence.kind])}</strong> `;
    return `<li>${title}${evidence.kind === "index" || evidence.kind === "alpha" || evidence.kind === "blog" ? "" : value}
      <a class="f-source" href="${sourcePath(source.id)}">${html(source.title)}</a></li>`;
  }).join("")}</ul>`;
}

function familyPlaceEvidence(family) {
  const harna = family.evidence.find(e => e.kind === "harna" || e.kind === "margin");
  const tal = family.evidence.find(e => ["roll","commons","historic","index","alpha"].includes(e.kind));
  const items = [];
  if(tal)items.push({place:"al-tal",source:tal.source,
    text:tal.kind==="roll"?"ورد الاسم في جدول الأسر المنسوب إلى مشاع التلّ.":"أورده المصدر في عداد أسماء التلّ."});
  if(harna)items.push({place:"harna",source:harna.source,
    text:harna.kind==="margin"?"ورد الاسم في هامش قائمة حرنة.":"أورده عرض الكتاب في عداد أسماء حرنة."});
  return items.map(item => {
    const place = places.find(entry=>entry.id===item.place);
    return `<p><a href="${placePath(item.place)}">${html(place.name)}</a> · ${item.text}
      <a class="f-source" href="${sourcePath(item.source)}">${html(sourcesById.get(item.source).title)}</a></p>`;
  }).join("");
}
function renderFamilySection(family, id, title) {
  const notes = (familyResearch[family.id] || []).filter(note => note.section === id);
  const evidence = id === "places" ? familyPlaceEvidence(family) : familyPageEvidence(family, id);
  const references = notes.map(note => `<div class="family-reading"${note.id ? ` id="claim-${html(note.id)}"` : ""}><p>${html(note.text)}
    ${note.profile ? ` <a href="${entityPath(note.profile)}">بطاقة الشخصية</a>` : ""}
    ${note.relatedFamily ? ` · ${familyLink(note.relatedFamily)}` : ""}</p>
    ${note.assessment ? familyAssessment(note.assessment) : `<div class="proof">${citations(note.refs)}</div>`}</div>`).join("");
  return `<section id="${id}"><h2>${title}</h2>${references}${evidence}
    ${!references && (!evidence || id === "places") && familyGaps[id] ? `<p class="family-gap">${familyGaps[id]}</p>` : ""}</section>`;
}

function familyAssessment({grade, witnesses, gap, question}) {
  return `<div class="family-assessment">
    <p class="family-grade"><strong>${familyGrades[grade] || "قيد التحقيق"}</strong></p>
    <ul class="citations" aria-label="شواهد هذه المعلومة">${witnesses.map(({source, locator, type}) => {
      const witness = sourcesById.get(source);
      const witnessLabel = type === "transcript" && witness.type === "شهادة شفوية موقّتة"
        ? "تفريغ موقّت للتسجيل" : witnessTypes[type];
      return `<li>
        <a href="${sourcePath(source)}">${html(witness.title)}</a>
        <span> · ${witnessLabel} · ${html(locator)}</span></li>`;
    }).join("")}</ul>
    ${gap ? `<p class="family-limitation"><strong>حدود الشاهد وموضع التحقيق</strong><br>${html(gap)}
      ${question ? ` <a href="${questionPath(question)}">قيد التحقيق</a>` : ""}</p>` : ""}
  </div>`;
}
for (const family of families) {
  const recorded = (familyResearch[family.id] || []).length;
  const description = familyRecords.find(record => record.path === familyPath(family.id)).text;
  const indexLink = "families.html#" + family.id;
  const refs = [...new Set([...family.evidence.map(e => e.source), ...(familyResearch[family.id] || []).flatMap(n => n.refs)])];
  const periodNote = recorded
    ? "شواهد الاسم وروايات القدوم والفروع بحسب ما ورد في المصادر."
    : "مواضع ذكر الاسم في الشواهد المتاحة.";
  page(familyPath(family.id), family.name + " · أسر التلّ وحرنة", description, `
    <div class="breadcrumbs"><a href="families.html">أسر التلّ وحرنة</a><span>${html(family.name)}</span></div>
    <header class="page-heading family-heading">
      <h1>${html(family.name)}</h1><p>${periodNote}</p>
      ${family.variants.length ? `<p>صيغ الفهرسة والبحث · ${family.variants.map(html).join("، ")}</p>` : ""}
      ${family.lookupForms?.length ? `<p>صيغ للمقابلة في البحث · ${family.lookupForms.map(html).join("، ")}</p>` : ""}
    </header>
    <div class="study-layout family-layout">
      <aside aria-label="دليل الصفحة">
        <nav aria-label="أقسام الصفحة"><ul>
          ${Object.entries(familySections).map(([section,title])=>`<li><a href="#${section}">${title}</a></li>`).join("")}
          <li><a href="#family-refs">المراجع</a></li></ul>
        </nav>
        <a href="${indexLink}">موضع الاسم في الفهرس</a>
      </aside>
      <article class="reading family-study" aria-label="مواد الصفحة وشواهدها">
        ${Object.entries(familySections).map(([id,title])=>renderFamilySection(family,id,title)).join("")}
        <section id="family-refs"><h2>المراجع</h2>${citations(refs)}
          ${family.see.length ? `<p>أسماء للمقارنة · ${family.see.map(familyLink).join("، ")}</p>` : ""}
          ${family.articles.length ? `<h3>دراسات ذات صلة</h3><ul class="citations">${family.articles.map(id => `<li><a href="${articlePath(id)}">${html(byArticle.get(id).title)}</a></li>`).join("")}</ul>` : ""}
        </section>
      </article>
    </div>`);
}

const familyReviewNotes = Object.values(familyResearch).flat();
const assessedFamilyNotes = familyReviewNotes.filter(note => note.assessment);
const familyReadingSources = new Set(familyReviewNotes.flatMap(note => note.refs));
const familyReviewEditions = [
  [25, "معيار توثيق الخبر ومراجعة العينة", 0],
  [26, "حجج دمشق والذكر العثماني", 34],
  [27, "المشاع وجدول الأهالي", 74],
  [28, "قائمة حرنة وأسماء الهامش", 32],
  [29, "الفروع والألقاب المركبة", 47],
  [30, "القرابات والمصاهرات", 20],
  [31, "القدوم والهجرات والانتشار", 56],
  [32, "الشهادات الشفوية وأسماء الماضي", 19],
  [33, "الأسماء قليلة الشواهد والرسوم المتشابهة", 29],
  [34, "مراجعة التغطية ومواضع الأصول المطلوبة", 0],
];
const additionalFamilyReviews = releases.filter(release => release.familyReviewed > 0);
const lastFamilyReviewEdition = additionalFamilyReviews.at(-1)?.edition ?? 34;
const familyReviewDescription = "حصيلة تصنيف قراءات أسر التلّ وحرنة ومواضع البحث عن الأصول.";
const familyReviewGrades = [...Object.entries(familyGrades), ["unresolved", "قيد التحقيق"]];
const familyGradeCounts = Object.groupBy(assessedFamilyNotes, note => note.assessment.grade);
page("families-review.html", "حصيلة تصنيف شواهد أسر التلّ وحرنة", familyReviewDescription, `
  ${heading("حصيلة تصنيف شواهد أسر التلّ وحرنة", "الإصدارات ٢٥–" + number(lastFamilyReviewEdition))}
  <article class="reading">
    <p>يضمّ فهرس الأسر ${number(families.length)} صفحة، وفيها ${number(familyReviewNotes.length)} قراءة مرتبطة بـ${number(familyReadingSources.size)} بطاقة مصدر. وقد أُثبتت درجة التوثيق أو حالة التحقيق في ${number(assessedFamilyNotes.length)} قراءة. ${assessedFamilyNotes.length < familyReviewNotes.length ? `وتبقى ${number(familyReviewNotes.length - assessedFamilyNotes.length)} قراءة لتعيين درجتها وشواهدها. ` : ""}وقد تُحيل بطاقتان إلى أصل واحد أو تُذكر الصلة في صفحتَي طرفيها.</p>
    <ul class="citations" aria-label="عدد القراءات بحسب درجة التوثيق">${familyReviewGrades.map(([grade,label]) => `<li>${label} · ${number(familyGradeCounts[grade]?.length ?? 0)}</li>`).join("")}</ul>
    <p><a href="families.html">تصفّح فهرس الأسر</a> · <a href="method.html#family-documentation">درجات توثيق أخبار الأسر</a></p>
    <section id="review-editions"><h2>الدفعات</h2>
      <ul>${familyReviewEditions.map(([edition,title,count])=>`<li><a href="releases.html#edition-${edition}">${number(edition)} · ${title}</a>${count ? ` · ${number(count)} صفحة في الدفعة الأساسية` : ""}</li>`).join("")}
      ${additionalFamilyReviews.map(({edition, familyReviewTitle, familyReviewed})=>`<li><a href="releases.html#edition-${edition}">${number(edition)} · ${html(familyReviewTitle)}</a> · ${number(familyReviewed)} قراءة</li>`).join("")}</ul>
    </section>
    <section id="originals"><h2>الأصول المطلوبة للتحقيق</h2>
      <ul>
        <li>تُحيل النقول إلى السجلّ ٥ والحجّة ٢٥٦، وإلى السجلّ ٦٣ والحجّة ٢٠٢، وإلى موضع خبر دار البخاش في عرض كتاب العلاوي. وعُيّنت إحالات إلى فهارس دمشق وإسام. وتبقى أرقام الأوراق وصور الحجج مطلوبَة. <a href="question-court-originals.html">حجج المحاكم</a> · <a href="document-isam-damascus-registers.html">مجموعة سجلات دمشق</a></li>
        <li>قوبلت رواية قسمة المشاع وجدول الأسر بفهرس المساحة وأرقام الجرد. ويُرجع إلى البند ٤٤٨ في طلب أسماء قرى القسمة، وإلى ٤٥١ في حساب المساحات، وإلى ٤٥٥ في رسوم حدود القضاء. ويبقى أصل دفتر التلّ وغلافه للمعاينة. <a href="question-commons-original.html">أصل الدفتر</a> · <a href="document-duraffourd-cadastre.html">جرد المسح العقاري</a></li>
        <li>عُوينت ص ١٠ من دليل التقسيمات الإدارية لسنة ١٩٥٢ لأسماء التلّ وحرنة ومَنِين، وص ١٥ من الجزء الثاني من «معجم المؤلّفين» في ترجمة أحمد المنينيّ في طبعة سنة ١٩٥٧. <a href="document-syria-admin-1952.html">الدليل الإداريّ</a> · <a href="document-kahlala-minini-1957.html">الترجمة المصوّرة</a></li>
        <li>تذكر بعض روايات القدوم والقرابة إقليمًا واسعًا أو صلة مجملة. ويُطلب لتعيينها شاهد مؤرّخ يسمّي الشخص وموطنه، أو وثيقة تصرّح بوجه القرابة. <a href="question-family-migration-routes.html">مسارات الهجرة</a> · <a href="question-family-branch-records.html">وثائق الفروع</a> · <a href="question-kinship-type.html">نوع القرابة</a></li>
        <li>تؤرّخ التراجم والمقابلات والبلاغات لذكر الأشخاص والمهن في مناسباتها. ويُرجع إلى قرارات التعيين والسجلات المهنيّة والأعمال الموقّعة حين يغيب تاريخ الوظيفة أو اسم صاحب العمل الكامل. <a href="question-family-public-roles.html">المهن والوظائف العامة</a></li>
      </ul>
    </section>
  </article>`);

page("people.html", "الأعلام والأسر", "بطاقات للأعلام والأسر وشواهد ذكرهم في أرشيف التلّ.", `
  ${heading("الأعلام والأسر", "تُحيل بطاقات الأسماء إلى المواضع والأحداث والمصادر التي ورد ذكرهم فيها.")}
  <section class="f-feature"><h2><a href="families.html">فهرس أسر التلّ وحرنة</a></h2>
  <p>${number(families.length)} مدخلًا للأسماء والكنى والفروع، مع شواهدها في روايات القدوم وقوائم حرنة وجدول المشاع والأدلّة المعاصرة.</p></section>
  <div class="profile-filter" hidden><label for="person-name">ابحث في الأسماء والمهن والمؤسسات</label>
    <input type="search" id="person-name" autocomplete="off"><output id="person-count"></output></div>
  ${["شخص", "عائلة"].map(type => `<section class="period"><div class="section-heading"><h2>${type === "شخص" ? "الأعلام" : "العائلات"}</h2></div>
    ${list(entities.filter(entity => entity.type === type).map(entity => ({
      ...entity, title: entity.name, type: periodsById.get(entity.period).name, lookup: [entity.name,...entity.aliases, entity.summary, entity.relation,...(entity.roles||[]).map(t=>t.label+" "+t.detail)].join(" "),
    })), entityPath)}</section>`).join("")}`);

for (const entity of entities) {
  page(entityPath(entity.id), entity.name, entity.summary, `
    <div class="breadcrumbs"><a href="people.html">الأعلام والأسر</a><span>${html(entity.type)}</span></div>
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
      ${event.article ? `<li><a href="${articlePath(event.article)}">اقرأ الدراسة</a></li>` : ""}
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
        <span>الدراسات · ${number(place.articles.length)}</span>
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
        ? `<h2>أعلام وأسر</h2>${entityLinks(entities.filter(entity => entity.places.includes(place.id)))}` : ""}
      <h2>مراجع الدراسات المرتبطة بالمكان</h2>
      <p>تشمل هذه القائمة شواهد المقارنة. قد يتناول المرجع موضعًا آخر في الدراسة نفسها. اتبع إحالة الفقرة لمعرفة ما يوثّقه مباشرة.</p>${citations(place.sources)}
      ${[...memory.visuals, ...memory.testimonies].some(entry => entry.place === place.id) ? `<h2>ذاكرة المكان</h2>
        <ul class="citations">${[...memory.visuals, ...memory.testimonies].filter(entry => entry.place === place.id).map(entry =>
          `<li><a href="memory.html#${entry.id}">${html(entry.title)}</a></li>`).join("")}</ul>` : ""}
    </div>`);
}

page("index.html", siteName, "موسوعة تاريخيّة عن التلّ ومَنِين وجوارهما في ريف دمشق.", `
  <section class="hero">
    <div class="hero-copy">
      <p class="place-label">ريف دمشق، سوريا</p>
      <h1>أرشيف التل <br>وتل منين</h1>
      <p class="intro">موسوعة تاريخيّة عن التلّ ومَنِين وجوارهما، تجمع الدراسات وقراءات الوثائق وشواهد الأسماء والمواضع.</p>
      <p><a href="families.html">فهرس أسر التلّ وحرنة</a> · <a href="explore.html">الخريطة والخط الزمني</a></p>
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
  <div class="axis-bar"><a href="topics.html">تصفّح المحاور العشرة</a><span>دراسات الموسوعة · ${number(articles.length)}</span><a href="releases.html">الإصدار <bdi>${data.version}</bdi></a></div>
  <div class="home-sections">
    <section><div class="section-heading"><h2>مواد من الموسوعة</h2><a href="articles.html">جميع الدراسات</a></div>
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

renderGlossaryPages({ entries: glossary.entries, page, heading, html });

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
    <label>نوع المادّة<select id="search-kind"><option value="">كلّ الموادّ</option>${["المقالات","الأماكن","الأحداث","الأعلام","العائلات","المؤسسات","المصادر","الوثائق","الصور والخرائط","الشهادات","المقارنات","المعجم","قيد التحقيق"].map(name => `<option>${name}</option>`).join("")}</select></label>
    <label>الفترة<select id="search-period"><option value="">كل الفترات</option>${periods.map(period => `<option value="${period.id}">${html(period.name)}</option>`).join("")}</select></label>
    <label>المكان<select id="search-place"><option value="">جميع الأماكن</option>${places.map(place => `<option value="${place.id}">${html(place.name)}</option>`).join("")}</select></label>
    <label>المحور<select id="search-axis"><option value="">كل المحاور</option>${axes.map(axis => `<option value="${axis.id}">${html(axis.title)}</option>`).join("")}</select></label>
    <label>المطابقة<select id="search-mode"><option value="">بالاسم وصِيَغه</option><option value="exact">العبارة الحرفية</option></select></label>
    <button id="clear-search" class="map-event" type="button">امسح البحث والمرشّحات</button>
  </div>
  <noscript><p>يمكن تصفّح المقالات حسب الحقبة أدناه. يتطلب البحث النصي تشغيل JavaScript.</p></noscript>
  <div id="search-results" hidden><p id="search-status" role="status"></p><div id="search-groups"></div></div>
  <div id="article-directory">
    <p><a class="primary-link" href="topics.html">تصفّح الدراسات بحسب المحور</a></p>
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
  ${heading("قيد التحقيق", "مسائل مفتوحة، تُبيّن كلّ بطاقة ما تدلّ عليه الشواهد وما يُطلب لمواصلة التحقيق.")}
  ${list(questions, questionPath)}`);

page("method.html", "عن الأرشيف", "منهج البحث والتوثيق والخصوصية في أرشيف التل.", `
  ${heading("عن الأرشيف", "موسوعة عربية عن مدينة التل في ريف دمشق، من أقدم العصور إلى اليوم.")}
  <article class="reading">
    <section id="editorial-language"><h2>لغة الأرشيف وتحرير مواده</h2>
      <p>يكتب الأرشيف بالفصحى التاريخية السورية الرصينة. تُرتّب الأخبار في الدراسات بحسب زمنها ووجه الاستدلال بها، وتُوجز العبارة في المعجم والبطاقات والفهارس. وتُصاغ عبارات التصفّح بما يدلّ القارئ على العمل الذي يستطيع فعله.</p>
      <p>يصف عنوان المحرّر موضوع الدراسة أو القراءة، ويُحفظ اسم المصدر في الإحالة. تُنقل ألفاظ الشواهد على رسمها، وتُبيَّن زيادة المحرّر أو خلاصة الرواية. وإذا تعذّرت معاينة الأصل بقي الخبر منسوبًا إلى الشاهد المتاح، مع بيان مرتبة توثيقه وما يحتاج إلى مقابلة.</p>
      <p>يبيّن <a href="glossary.html">معجم الأرشيف</a> معاني الألفاظ وصيغ الأسماء، ويصل القارئ من المدخل إلى الشاهد. ويُراعى عند اختلاف رسم الاسم موضعه في المصدر وزمنه ومدلوله.</p>
    </section>
    <section id="family-documentation"><h2>توثيق أخبار الأسر</h2>
      <p>تُقدّر درجة التوثيق لكل خبر. قد يثبت موقع سكن شخص وتبقى صلته بفرع من العائلة قيد البحث.</p>
      <dl>
        <dt>${familyGrades.original}</dt><dd>عُوين نص الوثيقة الأصلية أو صورتها، ويدل الموضع المحدد فيها على المعلومة.</dd>
        <dt>${familyGrades.corroborated}</dt><dd>تتفق مصادر مستقلة على المعلومة نفسها. يُنسب تكرار النقل في مواقع عدة إلى مصدره المشترك.</dd>
        <dt>${familyGrades.single}</dt><dd>ترد المعلومة في شاهد واحد. يظهر اسم المصدر وموضع الخبر والفجوة التي تبقى بعد قراءته.</dd>
        <dt>${familyGrades.conflicting}</dt><dd>تتباين الشواهد. تُعرض مواضع الاختلاف وما يمكن الرجوع إليه لحسمه.</dd>
        <dt>قيد التحقيق</dt><dd>تورد القراءة شواهد على أجزاء من الخبر، أو تعرض صلة أو مطابقة تحتاج إلى شاهد إضافي. توضّح حدود التوثيق ما بقي مفتوحًا.</dd>
        <dt>مسألة مرتبطة</dt><dd>يحيل الرابط إلى الشاهد المطلوب والقرينة التي قد تحسم الخبر.</dd>
      </dl>
      <p>تبيّن بطاقة الشاهد ما قوبل من أصلٍ أو صورة أو نصّ منقول أو وصفٍ فهرسيّ. وتُراجع قراءة كلّ أسرة بحسب الشواهد المتاحة.</p>
    </section>
    <section><h2>كيف نقرأ الشاهد؟</h2><p>تُحيل الدراسة إلى موضع الاستشهاد في الوثيقة أو الكتاب أو الجدول. وتُبيّن بطاقة المصدر ما عُوين وما نُقل وتاريخ كلٍّ من الواقعة والشاهد. ويُضبط رسم الأسماء على ما تدلّ عليه جغرافيّة الموضع وتقسيمه الإداريّ وزمن الاستعمال.</p></section>
    <section><h2>نطاق المدينة والجوار</h2><p>تُقرأ الأسماء بحسب استعمالها في كل مصدر. قد يُراد باسم «التلّ» المدينة أو الناحية أو المنطقة. ويُذكر مَنِين وما جاورها حيث تعيّن الشواهد صلتها بتاريخ التلّ. وتَرِد صيغة «تل منين» في البحث وفي مسألةٍ عن استعمال الاسم.</p></section>
    <section><h2>الحقوق وخصوصية الأفراد</h2><p>نعرض المواد التي تسمح شروطها بالعرض ونحيل إلى الجهة الحافظة عندما يكون الأصل مقيّدًا. تُراجع الروايات والأسماء بعناية، وتُميّز الإشارات المحتملة من العلاقات الموثقة.</p></section>
    <section><h2>دفعة الإطلاق</h2><p>تشمل الدفعة الأولى مقالات عن أسماء المواضع والتعداد والخدمات وذكر منين في كتب البلدان ومراسلات الإغاثة. يستمر البحث في الحقب والمصادر التي تظهر في <a href="questions.html">قيد التحقيق</a>.</p></section>
    <section><h2>تطوّر الأرشيف</h2><p>توسعت الموسوعة لتضمّ <a href="explore.html">الخريطة والخط الزمني</a> و<a href="people.html">الأعلام والأسر</a> و<a href="institutions.html">المؤسسات</a> و<a href="library.html">مكتبة الوثائق</a> و<a href="memory.html">ذاكرة المدينة</a>. تزداد التغطية عبر الإصدارات مع فحص مصادر جديدة.</p></section>
  </article>`);

page("topics.html", "محاور الموسوعة", "فهرس دراسات التلّ ومَنِين وجوارهما بحسب الموضوع.", `
  ${heading("محاور الموسوعة", "تُحسب الدراسة مرة واحدة في محورها الرئيسي. وتظهر روابط إضافية تحت المحاور المتصلة بها.")}
  <p>حصيلة الجولة الأولى · ${number(articles.length)} دراسة من ${number(axes.reduce((s,a)=>s+a.target,0))} مستهدفة. تعرض الأرقام عدد الدراسات مقابل هدف كل محور. تبقى <a href="families.html">مداخل العائلات</a> و<a href="questions.html">أسئلة التحقيق</a> خارج هذا العدّ.</p>
  <div class="axis-grid">${axes.map(axis => {
    const items = articles.filter(a => a.axis === axis.id);
    const connected = articles.filter(a=>a.also?.includes(axis.id));
    return `<section id="${axis.id}"><h2>${html(axis.title)} <small>${number(items.length)} من ${number(axis.target)}</small></h2>
      ${items.length ? `<ul>${items.map(a => `<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul>` : "<p>البحث جارٍ في هذا المحور.</p>"}
      ${connected.length?`<details><summary>من محاور أخرى · ${number(connected.length)}</summary><ul>${connected.map(a=>`<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul></details>`:""}</section>`;
  }).join("")}</div>`);

page("releases.html", "سجلّ الإصدارات", "دراسات الأرشيف وإضافاته منذ الإصدار السادس.", `
  ${heading("سجلّ الإصدارات", "يبيّن السجلّ موادّ كلّ إصدار منذ بدء التوسّع الموسوعي في الإصدار السادس. ويُحصى ما أُدرج في الدفعة من دراسات، وتُفهرس بطاقات المصادر والأماكن على حدة.")}
  <article class="reading">${[...releases].reverse().map(r => `<section id="edition-${r.edition}">
    <h2>الإصدار ${number(r.edition)}${r.title ? ` · ${html(r.title)}` : ""}</h2><p>${html(r.notes)}</p>
    ${r.count ? `<p class="record-meta">عدد الدراسات في الدفعة ${number(r.count)}</p>` : ""}
    ${r.edition === 34 ? '<p><a href="families-review.html">حصيلة توثيق الأسر وما بقي قيد التحقيق</a></p>' : ""}
    ${r.edition === 15 ? `<p><a href="topics.html">حصيلة المحاور العشرة</a> و<a href="families.html">فهرس الأسر وفروعها</a>.</p>
    <p>عُيّنت <a href="article-shalabi-cyprus.html#section-years">سنوات عمل زهير الشلبي</a> من بطاقة الكاتب، وأُضيفت رواية الجدّين إلى <a href="article-jamous-memory.html#section-brothers">دراسة آل جاموس</a>. وقوبل <a href="article-counting-shares.html#section-sum">حساب المشاع</a> بجدول الأسر عند ظهور اختلاف المجاميع. وفُتح سؤال أقدم ذكر للتلّ بعد العثور على إحالات وقفية تسبق تاريخ الرحلة المتداول.</p>` : ""}
    ${r.edition === 14 ? `<h3>مراجعة موادّ الإغاثة والجغرافيا والذاكرة</h3>
    <p>أُضيف إلى <a href="article-aid-letter-2016.html#section-delivery">دراسة مراسلات الإغاثة</a> <a href="source-icrc-feb.html">بيان اللجنة الدولية للصليب الأحمر</a> عن بدء التلقّي. وبقي <a href="article-delivery-dispute.html">مقدار الحمولة</a> قيد التحقيق.</p>
    <p>أُضيف <a href="source-geo-tal.html">المعجم الجغرافي</a> إلى شواهد موقع المدينة في <a href="article-qalamun-flints.html#section-p3">دراسة الواديين</a>. وأُلحق ملفّ لوحة البانوراما بمحور التاريخ المعاصر لورودها في ذكرى سنة ٢٠٢٥، وأُلحقت دراسة اسم مَنِين بمحور الجغرافيا. وأُبقيت لهما إحالتان في فهرس التراث.</p>` : ""}
    ${r.count ? `<ul>${articles.filter(a => a.edition === r.edition).map(a => `<li><a href="${articlePath(a.id)}">${html(a.title)}</a></li>`).join("")}</ul>` : `<p><a href="families.html">تصفّح صفحات الأسر</a></p>`}
    </section>`).join("")}</article>`);

for (const article of articles) {
  const axis = byAxis.get(article.axis);
  const question = questions.find(q => q.id === article.question);
  const familyRefs=families.filter(f=>f.articles.includes(article.id));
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
        ${familyRefs.length?`<details class="family-help"><summary>أسماء ذات صلة في فهرس العائلات · ${number(familyRefs.length)}</summary><p>${familyRefs.map(f=>familyLink(f.id)).join(" · ")}</p></details>`:""}
        ${entities.some(entity => entity.articles.includes(article.id)) ? `<h2>أعلام وأسر</h2>${entityLinks(entities.filter(entity => entity.articles.includes(article.id)))}` : ""}
        ${events.some(e=>e.article===article.id) ? `<h2>في الخط الزمني</h2><ul>${orderedEvents.filter(e=>e.article===article.id).map(e=>`<li><a href="explore.html#event-${e.id}">${html(e.date)} · ${html(e.title)}</a></li>`).join("")}</ul>` : ""}
        ${memory.pairs.filter(p=>p.items.some(s=>s.article===article.id)).map(p=>`<p class="research-link">قارن الشواهد · <a href="memory.html#${p.id}">${html(p.title)}</a></p>`).join("")}
        ${institutionLinks("articles",article.id)}
        <h2>دراسات ذات صلة</h2>${list(article.related.map(id => byArticle.get(id)), articlePath)}
      </article>
    </div>`);
}

for (const source of sources) {
  page(sourcePath(source.id), source.title, source.note, `
    <div class="breadcrumbs"><a href="sources.html">المصادر</a><span>${html(source.type)}</span></div>
    ${heading(source.title, source.by)}
    ${families.some(f=>(f.evidence.some(e=>e.source===source.id)||familyResearch[f.id]?.some(n=>n.refs.includes(source.id))))?`<details class="family-help"><summary>الأسماء المرتبطة بهذا الشاهد في فهرس العائلات</summary><p>${families.filter(f=>f.evidence.some(e=>e.source===source.id)||familyResearch[f.id]?.some(n=>n.refs.includes(source.id))).map(f=>familyLink(f.id)).join(" · ")}</p></details>`:""}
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
          <div class="return-note">موضع الشاهد · ${html(source.locator)} <a href="${html(source.url)}" rel="noreferrer">افتح المصدر لدى الجهة الناشرة</a></div></li>`).join("")}
        ${questions.filter(question => question.refs.includes(source.id)).map(question =>
          `<li><a href="${questionPath(question.id)}">${html(question.title)}</a></li>`).join("")}
      </ul>
      ${entities.some(entity => entity.refs.includes(source.id)) ? `<h2>أعلام وأسر في الفهرس</h2>${entityLinks(entities.filter(entity => entity.refs.includes(source.id)))}` : ""}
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
  { path:"families-review.html", title:"حصيلة توثيق عائلات التل وحرنة", text:familyReviewDescription,
    group:"العائلات", periods:[], places:["al-tal","harna"], keywords:"دفعات التحقيق حجج المحاكم دفتر المشاع مراجعة الأنساب" },
  ...familyRecords,
  ...articles.map(entry => ({ path: articlePath(entry.id), title: entry.title, text: entry.summary, group: "المقالات",
    periods: [entry.period], places: places.filter(place => place.articles.includes(entry.id)).map(place => place.id),
    keywords: [entry.topic, entry.scope, entry.focus, periodsById.get(entry.period).name].join("\n"),
    editorial: entry.sections.flatMap(section => [section.title, section.text].map(text => ({
      text, path: `${articlePath(entry.id)}#section-${section.id}`,
    }))) })),
  ...sources.map(entry => ({ path: sourcePath(entry.id), title: entry.title, text: entry.note, group: "المصادر",
    periods: [...new Set([...articles.filter(a => a.sections.some(s => s.refs.includes(entry.id))), ...events.filter(e => e.source === entry.id)].map(item => item.period))],
    places: places.filter(place => place.sources.includes(entry.id)).map(place => place.id),
    keywords: `${entry.by} ${entry.year} ${entry.edition || ""} ${entry.locator}` })),
  ...questions.map(entry => ({ path: questionPath(entry.id), title: entry.title, text: entry.summary, group: "قيد التحقيق",
    periods: [entry.period], places: places.filter(place => place.questions.includes(entry.id)).map(place => place.id),
    keywords: entry.next })),
  ...places.map(entry => ({ path: placePath(entry.id), title: entry.name, text: entry.description, group: "الأماكن",
    periods: [...new Set(articles.filter(article => entry.articles.includes(article.id)).map(article => article.period))], places: [entry.id],
    keywords: "", aliases: entry.aliases })),
  ...institutions.map(o=>({path:institutionPath(o.id),title:o.title,text:o.summary,group:"المؤسسات",
    periods:[...new Set(o.articles.map(id=>byArticle.get(id).period))],places:o.places,
    keywords:[o.type,...o.people.map(id=>entities.find(e=>e.id===id).name)].join(" ")})),
  ...entities.map(entry => ({ path: entityPath(entry.id), title: entry.name, text: entry.summary,
    group: entry.type === "شخص" ? "الأعلام" : "العائلات", periods: [entry.period], places: entry.places,
    keywords: [entry.relation,...(entry.roles||[]).map(t=>t.label+" "+t.detail)].join(" "), aliases: entry.aliases })),
  ...events.map(entry => ({ path: `explore.html#event-${entry.id}`, title: entry.title, text: entry.description,
    group: "الأحداث", periods: entry.periods || [entry.period], places: entry.places, keywords: `${entry.date} ${entry.topic} ${entry.where} ${sourcesById.get(entry.source).year} ${precisionNames[entry.precision]}` })),
  ...documents.map(entry => {
    const related = articles.filter(article => article.sections.some(section => section.refs.includes(entry.source)));
    const source = sourcesById.get(entry.source);
    return { path: documentPath(entry.source), title: documentTitle(source), text: entry.reading, group: "الوثائق",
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
  ...glossary.entries.map(entry => ({ path: glossaryPath(entry.id), title: entry.lemma, text: entry.definition,
    group: "المعجم", periods: [], places: [], keywords: "",
    editorial: [{text: entry.usage}], aliases: entry.variants?.map(variant => variant.text),
  })),
];
const recordsByPath = new Map(searchRecords.map(record => [record.path, record]));
for (const [pagePath, attestations] of glossary.attestations) {
  for (const attestation of attestations) {
    const record = recordsByPath.get(attestation.path) ?? recordsByPath.get(pagePath);
    if (!record) continue;
    record.witnesses ??= [];
    if (!record.witnesses.some(item => item.text === attestation.text && item.path === attestation.path)) {
      record.witnesses.push(attestation);
    }
  }
}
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
  if(record.path.startsWith("family-"))axes.add("people");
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

if (process.argv.includes("--manifest")) {
  console.log(JSON.stringify([...files.keys()].sort()));
  process.exit(0);
}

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
