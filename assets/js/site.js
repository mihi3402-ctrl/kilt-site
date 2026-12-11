/* KILT Creative Agency — メニュー・入口の切り替え・お問い合わせ */
(function () {
  "use strict";

  // メニュー（スマホ）
  var btn = document.querySelector(".menu-btn");
  var menu = document.querySelector(".menu");
  if (btn && menu) {
    btn.addEventListener("click", function () {
      var open = menu.hidden;
      menu.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      document.body.classList.toggle("menu-open", open);
    });
  }

  // 入口：作品を10秒ずつ切り替える
  var slides = window.KILT_SLIDES;
  if (slides && slides.length) {
    var DUR = 10000;
    var els = document.querySelectorAll(".slide");
    var segs = document.querySelectorAll(".seg i");
    var link = document.querySelector(".now-link");
    var title = document.querySelector(".now-title");
    var num = document.querySelector(".now-num");
    var cur = -1;
    var timer = null;
    var z = 1;
    slides.forEach(function (s) { var im = new Image(); im.src = s.img; });

    function pad(n) { return (n < 10 ? "0" : "") + n; }

    function go(i) {
      var prev = cur;
      cur = (i + slides.length) % slides.length;
      if (prev >= 0 && prev !== cur) {
        var p = els[prev];
        setTimeout(function () { p.classList.remove("is-on"); }, 1700);
      }
      var el = els[cur];
      el.classList.remove("is-on");
      void el.offsetWidth;            // 動きを頭から
      if (prev < 0) { el.style.transition = "none"; }   // 1枚目はすぐ出す
      el.classList.add("is-on");
      if (prev < 0) { void el.offsetWidth; el.style.transition = ""; }
      el.style.zIndex = String(++z);
      title.style.opacity = "0";
      setTimeout(function () {
        title.textContent = slides[cur].title + " ／ " + slides[cur].client;
        title.style.opacity = "1";
      }, 250);
      link.href = slides[cur].href;
      num.textContent = pad(cur + 1);
      segs.forEach(function (sg, k) {
        sg.style.transition = "none";
        sg.style.width = k < cur ? "100%" : "0";
      });
      var bar = segs[cur];
      void bar.offsetWidth;
      bar.style.transition = "width " + DUR + "ms linear";
      bar.style.width = "100%";
      clearTimeout(timer);
      timer = setTimeout(function () { go(cur + 1); }, DUR);
    }
    go(0);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) { go(cur); }
    });
  }

  // お問い合わせ
  var form = document.querySelector("form.contact");
  if (form) {
    var msg = form.querySelector(".form-msg");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.dataset.ready !== "1") {
        msg.textContent = "試作のため、まだ送れません（公開の前につなぎます）。";
        return;
      }
      msg.textContent = "送っています…";
      fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then(function (r) {
          if (r.ok) {
            form.reset();
            msg.textContent = "お送りいただき、ありがとうございます。内容を確かめて、ご連絡します。";
          } else {
            msg.textContent = "送れませんでした。時間をおいて、もう一度お試しください。";
          }
        })
        .catch(function () { msg.textContent = "送れませんでした。通信の状態をお確かめください。"; });
    });
  }
})();
