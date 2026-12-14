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

  // 入口：作品の動画を流し、いま映っている作品の名前と進み具合を下に出す
  //       動画が流せないとき（動きを減らす設定・自動再生が止められている・読めない）は、画を10秒ずつ切り替える
  var slides = window.KILT_SLIDES;
  if (slides && slides.length) {
    var DUR = 10000;
    var els = document.querySelectorAll(".slide");
    var segs = document.querySelectorAll(".seg i");
    var link = document.querySelector(".now-link");
    var title = document.querySelector(".now-title");
    var num = document.querySelector(".now-num");
    var vid = document.querySelector(".top-video");
    var V = window.KILT_VIDEO;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var cur = -1;
    var timer = null;
    var z = 1;
    var stills = false;
    var nameTimer = null;

    function pad(n) { return (n < 10 ? "0" : "") + n; }

    function label(i, first) {        // NOW PLAYING の名前・番号・行き先
      clearTimeout(nameTimer);        // 前の書きかえが残っていたら止める（あとから古い名前で上書きしない）
      link.href = slides[i].href;
      num.textContent = pad(i + 1);
      if (first) {                    // 最初はふわっとさせずに、すぐ書く
        title.textContent = slides[i].title + " ／ " + slides[i].client;
        title.style.opacity = "1";
        return;
      }
      title.style.opacity = "0";
      nameTimer = setTimeout(function () {
        title.textContent = slides[i].title + " ／ " + slides[i].client;
        title.style.opacity = "1";
      }, 250);
    }

    // --- 画の切り替え（代わり） ---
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
      label(cur, prev < 0);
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

    function startStills() {
      if (stills) { return; }
      stills = true;
      if (vid) { vid.pause(); vid.hidden = true; }
      els.forEach(function (el) { el.style.backgroundImage = "url(" + el.dataset.img + ")"; });
      cur = -1;
      go(0);
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) { go(cur); }
      });
    }

    // --- 動画 ---
    if (vid && V && !reduce) {
      var saver = navigator.connection && navigator.connection.saveData;
      var pick = function () {        // 画面の形に合う動画: 縦長なら縦の版、横長は幅で大・小
        if (V.files.tate && window.innerHeight > window.innerWidth) { return "tate"; }
        return (saver || window.matchMedia("(max-width: 900px)").matches) ? "720" : "1080";
      };
      var key = pick();
      vid.addEventListener("error", startStills);
      vid.src = V.files[key];
      var pr = vid.play();
      if (pr && pr.catch) {
        pr.catch(function (e) { if (e && e.name === "NotAllowedError") { startStills(); } });
      }
      var tick = function () {
        if (stills) { return; }
        var t = vid.currentTime;
        var i = 0;
        for (var k = 0; k < V.starts.length; k++) { if (t >= V.starts[k]) { i = k; } }
        if (i !== cur) { label(i, cur < 0); cur = i; }
        var a = V.starts[i];
        var b = i + 1 < V.starts.length ? V.starts[i + 1] : V.duration;
        var w = Math.min(100, Math.max(0, (t - a) / (b - a) * 100));
        segs.forEach(function (sg, k) {
          sg.style.transition = "none";
          sg.style.width = (k < i ? 100 : k > i ? 0 : w) + "%";
        });
        window.requestAnimationFrame(tick);
      };
      window.requestAnimationFrame(tick);
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden && !stills && vid.paused) { vid.play().catch(function () {}); }
      });
      // 画面の向きが変わったら（縦⇄横）、同じ時刻のまま動画を入れかえる（どの版も作品の切りかわりの秒は同じ）
      var rz = null;
      window.addEventListener("resize", function () {
        clearTimeout(rz);
        rz = setTimeout(function () {
          var k = pick();
          if (stills || (k === "tate") === (key === "tate")) { return; }
          var t = vid.currentTime;
          key = k;
          vid.src = V.files[k];
          vid.addEventListener("loadedmetadata", function () {
            try { vid.currentTime = t; } catch (e) { /* 頭から流す */ }
            vid.play().catch(function () {});
          }, { once: true });
        }, 300);
      });
    } else {
      startStills();
    }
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
