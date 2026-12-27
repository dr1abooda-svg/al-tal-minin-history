(() => {
  const select=document.getElementById("pair-choice");
  const toggle=document.getElementById("all-pairs");
  const list=Array.from(document.querySelectorAll("#pair-list .evidence-pair"));
  function render(all=false) {
    for (const pair of list) pair.hidden=!all && pair.id!==select.value;
    toggle.setAttribute("aria-pressed",String(all));
    toggle.textContent=all?"اعرض المقارنة المختارة":"اعرض جميع المقارنات";
  }
  function sync(){
    const active=list.find(p=>"#"+p.id===location.hash);
    if(active)select.value=active.id;
    render();
    if(active)active.scrollIntoView();
  }
  select.parentElement.hidden=false;
  select.onchange=()=>{
    history.replaceState(null,"","#"+select.value);
    render();
  };
  toggle.onclick=()=>render(toggle.getAttribute("aria-pressed")!=="true");
  window.addEventListener("hashchange",sync);
  sync();
  for(const img of document.querySelectorAll(".visual-entry img")){
    const fallback=()=>{
      const note=document.createElement("p");
      note.className="pair-result";
      note.textContent="تعذّر تحميل الصورة. "+img.alt;
      img.closest("a").replaceWith(note);
    };
    if(img.complete && !img.naturalWidth)fallback();
    else img.addEventListener("error",fallback,{once:true});
  }
})();
