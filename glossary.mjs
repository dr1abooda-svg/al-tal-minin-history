import assert from "node:assert/strict";

export const glossaryCategories = {
  "historical-writing": "ألفاظ التأليف التاريخيّ",
  evidence: "ألفاظ الرواية والتحقيق",
  administration: "المصطلحات التاريخيّة والإداريّة",
  biography: "ألفاظ التراجم والأنساب",
  geography: "مصطلحات العمران والجغرافيا",
  "local-life": "ألفاظ الحياة السوريّة المحلّية",
  usage: "ألفاظ وأساليب تُراجع في سياقها",
  names: "أسماء الأعلام والأسر والمواضع",
};

export const glossaryPath = id => `glossary-${id}.html`;
const relationLabels = {
  witness: "ورد في الشاهد",
  editorial: "ورد في صياغة الأرشيف",
  related: "مادّة ذات صلة",
};
const arabicOrder = new Intl.Collator("ar", { sensitivity: "base" });
const withoutMarks = value => value.replace(/[\p{Mark}\u0640]/gu, "");
const sortWord = word => withoutMarks(word).replace(/^ال(?=\p{Letter}{2})/u, "");
const firstLetter = word => sortWord(word).charAt(0).replace(/[أإآٱ]/g, "ا");
const letterId = letter => `letter-${letter.codePointAt(0)}`;
const categoryId = category => `category-${category}`;

function validText(value) {
  return typeof value === "string" && Boolean(value.trim());
}

export function prepareGlossary(entries) {
  assert.ok(Array.isArray(entries), "Glossary entries must be an array");
  const ids = new Set();
  const backlinks = new Map();
  const attestations = new Map();
  function addTo(map, key, value) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(value);
  }
  for (const entry of entries) {
    assert.match(entry.id, /^[a-z][a-z0-9-]*$/);
    assert.ok(!ids.has(entry.id), `Duplicate glossary ID: ${entry.id}`);
    ids.add(entry.id);
    assert.ok(Object.hasOwn(glossaryCategories, entry.category), entry.id);
    for (const value of [entry.lemma, entry.definition, entry.usage]) assert.ok(validText(value), entry.id);
    assert.match(firstLetter(entry.lemma), /^\p{Script=Arabic}$/u, entry.id);
    assert.ok(Array.isArray(entry.links) && entry.links.length, `No references for ${entry.id}`);
    const paths = new Set();
    for (const link of entry.links) {
      assert.match(link.path, /^[a-z0-9-]+\.html(?:#[a-z0-9-]+)?$/, entry.id);
      assert.ok(!link.path.startsWith("glossary-") && link.path !== "glossary.html", entry.id);
      assert.ok(Object.hasOwn(relationLabels, link.relation) && validText(link.locator), entry.id);
      assert.ok(!paths.has(link.path), `Duplicate reference for ${entry.id}: ${link.path}`);
      paths.add(link.path);
      addTo(backlinks, link.path.split("#")[0], { entry, link });
      if (link.relation === "witness") {
        assert.ok(validText(link.form) && link.form.length <= 100, `Missing attested form for ${entry.id}`);
        addTo(attestations, link.path.split("#")[0], { text: link.form, path: link.path, locator: link.locator });
      }
    }
    if (entry.variants !== undefined) {
      assert.ok(Array.isArray(entry.variants), entry.id);
      for (const variant of entry.variants) {
        assert.ok(validText(variant.text) && validText(variant.note), entry.id);
      }
    }
  }
  const sorted = [...entries].sort((a, b) => arabicOrder.compare(sortWord(a.lemma), sortWord(b.lemma)));
  return { entries: sorted, backlinks, attestations };
}

export function renderBacklinks(path, backlinks, html) {
  const links = backlinks.get(path);
  if (!links?.length) return "";
  return `<aside class="glossary-cross-references" aria-label="مداخل المعجم ذات الصلة">
    <h2>في المعجم</h2><ul>${links.map(({entry, link}) => {
      const anchor = link.path.split("#")[1];
      return `<li><a href="${glossaryPath(entry.id)}">${html(entry.lemma)}</a>
        ${anchor ? `<a class="record-meta" href="#${anchor}">${html(link.locator)}</a>` :
          `<span class="record-meta">${html(relationLabels[link.relation])}</span>`}</li>`;
    }).join("")}</ul></aside>`;
}

export function renderGlossaryPages({ entries, page, heading, html }) {
  function termList(list) {
    return `<ul class="glossary-term-list">${list.map(entry => `<li>
      <h4><a href="${glossaryPath(entry.id)}">${html(entry.lemma)}</a></h4>
      <p>${html(entry.definition)}</p></li>`).join("")}</ul>`;
  }
  const letters = [...new Set(entries.map(entry => firstLetter(entry.lemma)))].sort(arabicOrder.compare);
  const description = "مصطلحات التأليف والتحقيق وتاريخ المدن السوريّة، وأسماء التلّ ومَنِين وجوارهما، مع مواضع استعمالها في الشواهد.";
  page("glossary.html", "معجم الأرشيف", description, `
    ${heading("معجم الأرشيف", description)}
    <p>تُستعمل التعريفات العامّة في قراءة تاريخ مدنٍ أخرى. وتُراجع الأسماء والمعاني المحلّية في شواهد كلّ مدينة وزمنها.</p>
    <form class="search-box directory-search" data-group="المعجم" role="search" action="glossary.html" method="get">
      <label for="archive-search">ابحث في المعجم</label>
      <div><input type="search" id="archive-search" name="q" placeholder="مثل مَنِين أو الناحية"><button>بحث</button></div>
    </form>
    <div id="search-filters" hidden class="glossary-tools"><button id="clear-search" type="button" class="map-event">امسح البحث</button></div>
    <noscript><p>تصفّح المداخل بحسب الباب أو الحرف. يتطلّب البحث النصّي تشغيل JavaScript.</p></noscript>
    <div id="search-results" hidden><p id="search-status" role="status"></p><div id="search-groups"></div></div>
    <div id="article-directory" class="glossary-directory">
      <nav class="glossary-index-jump" aria-label="فهارس المعجم">
        <a href="#glossary-topics">الفهرس الموضوعيّ</a><a href="#glossary-letters">الفهرس الهجائيّ</a>
      </nav>
      <section id="glossary-topics" aria-labelledby="glossary-topics-title">
        <h2 id="glossary-topics-title">الفهرس الموضوعيّ</h2>
        <nav class="glossary-topic-index" aria-label="أبواب المعجم">${Object.entries(glossaryCategories)
          .map(([id, label]) => `<a href="#${categoryId(id)}">${label}</a>`).join("")}</nav>
        ${Object.entries(glossaryCategories).map(([id, label]) => {
          const list = entries.filter(entry => entry.category === id);
          return `<section id="${categoryId(id)}" class="glossary-group">
            <h3>${label}</h3>${list.length ? termList(list) : "<p>لا مداخل في هذا الباب بعد.</p>"}</section>`;
        }).join("")}
      </section>
      <section id="glossary-letters" aria-labelledby="glossary-letters-title">
        <h2 id="glossary-letters-title">الفهرس الهجائيّ</h2>
        <nav class="glossary-letter-index" aria-label="حروف المعجم">${letters.map(letter =>
          `<a href="#${letterId(letter)}" aria-label="حرف ${html(letter)}">${html(letter)}</a>`).join("")}</nav>
        ${letters.map(letter => `<section id="${letterId(letter)}" class="glossary-group">
          <h3>${html(letter)}</h3>${termList(entries.filter(entry => firstLetter(entry.lemma) === letter))}</section>`).join("")}
      </section>
    </div>`, { search: true });

  for (const entry of entries) {
    const category = glossaryCategories[entry.category];
    page(glossaryPath(entry.id), entry.lemma, entry.definition, `
      <div class="breadcrumbs"><a href="glossary.html">معجم الأرشيف</a>
        <a href="glossary.html#${categoryId(entry.category)}">${category}</a></div>
      <article class="glossary-entry">
        <header class="page-heading"><h1>${html(entry.lemma)}</h1><p>${html(entry.definition)}</p></header>
        <section><h2>في الاستعمال</h2><p>${html(entry.usage)}</p></section>
        ${entry.variants?.length ? `<section><h2>صيغ اللفظ أو الاسم</h2><dl>${entry.variants.map(variant =>
          `<dt><bdi>${html(variant.text)}</bdi></dt><dd>${html(variant.note)}</dd>`).join("")}</dl></section>` : ""}
        <section><h2>الشواهد والموادّ ذات الصلة</h2><ul class="glossary-references">${entry.links.map(link =>
          `<li><span class="record-meta">${relationLabels[link.relation]}</span>
            ${link.form ? `<bdi class="glossary-form">«${html(link.form)}»</bdi>` : ""}
            <a href="${link.path}">${html(link.locator)}</a></li>`).join("")}</ul></section>
      </article>`);
  }
}
