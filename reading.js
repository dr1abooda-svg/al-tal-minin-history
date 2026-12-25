(() => {
  "use strict";
  const byId = id=>document.getElementById(id);
  const input=byId("person-name");
  if (input) {
    const clean=s=>s.toLowerCase().normalize("NFKC").replace(/[\u064b-\u065fـ]/g,"").replace(/[أإآ]/g,"ا").trim();
    const cards=Array.from(document.querySelectorAll("[data-lookup]"));
    input.parentElement.hidden=false;
    input.oninput=()=>{
      const terms=clean(input.value).split(/\s+/);
      let n=0;
      for (const row of cards) {
        const match=terms.every(q=>clean(row.dataset.lookup).includes(q));
        row.hidden=!match;
        if (match) n++;
      }
      for(const section of document.querySelectorAll("section.period"))
        section.hidden=!section.querySelector("[data-lookup]:not([hidden])");
      byId("person-count").textContent=n?"البطاقات · "+n.toLocaleString("ar-EG"):"لا توجد أسماء مطابقة";
    };
    input.oninput();
    return;
  }
  const key="al-tal-minin:reading:v1", toggle=byId("save-file"),info=byId("saved-info"),saved=byId("saved");
  let ids=[],available=true;
  const blocked="يتعذّر استخدام التخزين المحلي. يظلّ تصفّح الملفات متاحًا.";
  function read(){
    try{
      const value=JSON.parse(localStorage.getItem(key)||"[]");
      ids=Array.isArray(value)?[...new Set(value.filter(v=>typeof v==="string" && /^[a-z][a-z0-9-]*$/.test(v)))]:[];
      available=true;
    }catch{ available=false; }
  }
  function change(id){
    read();
    const next=ids.includes(id)?ids.filter(x=>x!==id):[id,...ids];
    try {
      if(available) {
        localStorage.setItem(key,JSON.stringify(next));
        ids=next;
      }
    } catch { available=false; }
    render();
  }
  function render(){
    if(!info)return;
    info.textContent=available?"محفوظة على هذا المتصفح فقط.":blocked;
    if(toggle){
      const on=ids.includes(toggle.dataset.save);
      toggle.parentElement.hidden=false;
      toggle.disabled=!available;
      toggle.setAttribute("aria-pressed",String(on));
      toggle.textContent=on?"أزل من المفضّلة":"أضف إلى المفضّلة";
      return;
    }
    if(!saved)return;
    saved.hidden=false;
    const list=byId("saved-items");
    list.replaceChildren();
    byId("saved-count").textContent="· "+ids.length.toLocaleString("ar-EG");
    if(available && !ids.length)info.textContent="اختر «أضف إلى المفضّلة» من أيّ ملف لقراءته لاحقًا على هذا المتصفح.";
    for(const id of ids){
      const row=document.createElement("li");
      const link=document.querySelector('.period .record-title[href="article-'+id+'.html"]');
      if(link)row.append(link.cloneNode(true));
      else row.textContent="هذا الملف غير متاح في الإصدار الحالي.";
      const remove=document.createElement("button");
      remove.className="map-event";
      remove.type="button";
      remove.textContent="إزالة";
      remove.setAttribute("aria-label","إزالة "+(link?.textContent||id));
      remove.disabled=!available;
      remove.onclick=()=>{
        const i=ids.indexOf(id);
        change(id);
        (list.children[Math.min(i,ids.length-1)]?.querySelector("button")||saved.querySelector("summary")).focus();
      };
      row.append(remove);
      list.append(row);
    }
  }
  if(toggle)toggle.onclick=()=>change(toggle.dataset.save);
  function refresh(){read();render()}
  function openList(){if(saved && location.hash==="#saved"){saved.open=true;saved.scrollIntoView()}}
  refresh();
  openList();
  window.addEventListener("pageshow",refresh);
  window.addEventListener("storage",refresh);
  window.addEventListener("hashchange",openList);
})();
