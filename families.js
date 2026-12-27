(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const fold = s => s.normalize("NFKC").replace(/[ـً-ٰٟ]/g,"").replace(/[إأآٱ]/g,"ا")
    .replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16)
    .replace(/(^|\s)(?:عائله|اسره|ال)(?=\s)/g," ").replace(/\s+/g," ").trim();
  const input = get("f-name"), selector = get("f-kind");
  const entries = Array.from(document.querySelectorAll(".family-row"), el => ({
    el, words:fold(el.dataset.words), tags:el.dataset.tags.split(" "), letter:el.dataset.letter
  }));
  let letter = "";
  const alphabet = [...get("f-letters").querySelectorAll("button")];
  const num = new Intl.NumberFormat("ar-EG");
  const filter = () => {
    let count=0;
    const terms=fold(input.value).split(" ").filter(Boolean);
    for(const r of entries){
      r.el.hidden=Boolean((selector.value && !r.tags.includes(selector.value)) ||
        (letter && letter!==r.letter) || terms.some(t=>!r.words.includes(t)));
      if(!r.el.hidden) count++;
    }
    for(const b of alphabet)b.setAttribute("aria-pressed",String(b.textContent===letter));
    get("f-count").textContent=count ? "عدد المداخل المطابِقة "+num.format(count)+" من "+num.format(entries.length)
      : "تعذّرت مطابقة البحث. جرّب صيغة أخرى للاسم أو عدّل المرشّحات.";
  };
  function reset(){
    input.value=""; selector.value=""; letter=""; filter();
  }
  function reveal(){
    const target=get(location.hash.slice(1));
    if(!target?.matches(".family-row"))return;
    if(target.hidden)reset();
    target.open=true;
    requestAnimationFrame(()=>{
      target.querySelector("summary").focus({preventScroll:true});
      target.scrollIntoView({block:"start"});
    });
  }
  for(const button of alphabet)button.onclick=()=>{
    letter=letter===button.textContent?"":button.textContent;
    filter();
  };
  get("f-reset").onclick=()=>{
    if(location.hash)history.replaceState(null,"",location.pathname);
    reset();
    for(const r of entries) r.el.open=false;
    input.focus();
  };
  input.oninput=filter;
  selector.onchange=filter;
  get("family-tools").hidden=false;
  addEventListener("hashchange",reveal);
  addEventListener("pageshow",()=>{filter();reveal()});
  document.addEventListener("click",e=>{
    const a=e.target.closest("a");
    if(a && a.pathname===location.pathname && a.hash===location.hash && a.hash)reveal();
  });
  filter();reveal();
})();
