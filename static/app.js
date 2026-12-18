// Подтверждение опасных действий
document.addEventListener("submit", function (e) {
  var form = e.target;
  if (form.dataset.confirm && !window.confirm(form.dataset.confirm)) {
    e.preventDefault();
  }
});

// Фильтры с автоотправкой при смене значения
document.addEventListener("change", function (e) {
  if (e.target.matches("[data-autosubmit]") && e.target.form) {
    e.target.form.submit();
  }
});

// Автоскрытие уведомлений
window.setTimeout(function () {
  document.querySelectorAll(".flash").forEach(function (el) {
    el.style.opacity = "0";
    window.setTimeout(function () { el.remove(); }, 400);
  });
}, 6000);
