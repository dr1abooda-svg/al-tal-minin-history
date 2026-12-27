(() => {
  "use strict";
  const tools = document.getElementById("ref-tools");
  if (tools) {
    tools.hidden = false;
    const input = document.getElementById("ref-q");
    const kind = document.getElementById("ref-kind");
    const clean = value => value.normalize("NFKC").toLowerCase().replace(/[\u064b-\u065f\u0640]/g,"")
      .replace(/[أإآ]/g,"ا").replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16));
    const records = Array.from(document.querySelectorAll(".reference-directory section"),
      node => ({node,text:clean(node.textContent)}));
    function filter() {
      const words = clean(input.value).trim().split(/\s+/);
      let n = 0;
      for (const {node,text} of records) {
        node.hidden = Boolean(kind.value && node.dataset.type !== kind.value) || !words.every(w=>text.includes(w));
        if (!node.hidden) n++;
      }
      document.getElementById("ref-count").textContent = n ? "عدد البطاقات · " + n.toLocaleString("ar-EG") : "لم تظهر بطاقاتٌ مطابقة. جرّب رقمًا أو اسمًا آخر.";
    }
    input.oninput = kind.onchange = filter;
    document.getElementById("ref-clear").onclick=()=>{input.value=kind.value="";filter();input.focus()};
    window.addEventListener("pageshow",filter);
  }

  for (const button of document.querySelectorAll("button[data-copy]")) {
    button.hidden = false;
    button.addEventListener("click", async () => {
      const field = document.getElementById(button.dataset.copy);
      const status = button.parentElement.querySelector(".copy-status");
      try {
        await navigator.clipboard.writeText(field.value);
        status.textContent = "نُسخت الإحالة إلى الحافظة.";
      } catch {
        field.focus();
        field.select();
        status.textContent = "حُدّد نصّ الإحالة لتنسخه من الحقل.";
      }
    });
  }
})();
