(() => {
  "use strict";

  for (const button of document.querySelectorAll("button[data-copy]")) {
    button.hidden = false;
    button.addEventListener("click", async () => {
      const field = document.getElementById(button.dataset.copy);
      const status = button.parentElement.querySelector(".copy-status");
      try {
        await navigator.clipboard.writeText(field.value);
        status.textContent = "نُسخت الإحالة العلمية.";
      } catch {
        field.focus();
        field.select();
        status.textContent = "حُدّد نص الإحالة. يمكنك نسخه من حقل النص.";
      }
    });
  }
})();
