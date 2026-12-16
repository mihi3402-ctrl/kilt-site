/* KILT Creative Agency — 作品一覧と作品ページの鍵
   中身は暗号の形（KLT1: iv 16 + AES-256-CBC + HMAC-SHA256 32）。パスワードから PBKDF2 で鍵を作って戻す。
   一度通ったら、そのタブを閉じるまでだけ鍵を覚えておく（一覧と作品ページを行き来できるように）。閉じたら忘れる。 */
(function () {
  "use strict";
  var G = window.KILT_GATE;
  var STORE = "kilt_works_key";
  var gate = document.querySelector(".gate");
  var listEl = document.querySelector(".works");
  var workEl = document.querySelector(".work");
  var isList = !!listEl;
  var target = listEl || workEl;
  var id = new URLSearchParams(location.search).get("id") || "";
  var src = isList ? "list.enc" : "../d/" + encodeURIComponent(id) + ".enc";

  function hex(s) { return new Uint8Array(s.match(/../g).map(function (h) { return parseInt(h, 16); })); }
  function b64(u) { var s = ""; u.forEach(function (c) { s += String.fromCharCode(c); }); return btoa(s); }
  function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function derive(pw) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"])
      .then(function (base) {
        return crypto.subtle.deriveBits({ name: "PBKDF2", salt: hex(G.salt), iterations: G.iter, hash: "SHA-256" }, base, 512);
      })
      .then(function (bits) { return new Uint8Array(bits); });
  }

  function open(dk) {
    return fetch(src, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) { var e = new Error("notfound"); throw e; }
      return r.arrayBuffer();
    }).then(function (buf) {
      var u = new Uint8Array(buf);
      var body = u.slice(4, u.length - 32), tag = u.slice(u.length - 32);
      return crypto.subtle.importKey("raw", dk.slice(32), { name: "HMAC", hash: "SHA-256" }, false, ["verify"])
        .then(function (mk) { return crypto.subtle.verify("HMAC", mk, tag, body); })
        .then(function (ok) {
          if (!ok) { throw new Error("key"); }
          return crypto.subtle.importKey("raw", dk.slice(0, 32), { name: "AES-CBC" }, false, ["decrypt"]);
        })
        .then(function (ek) { return crypto.subtle.decrypt({ name: "AES-CBC", iv: body.slice(0, 16) }, ek, body.slice(16)); })
        .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
    });
  }

  // 前の作り（30日覚える・12/16 まで）で端末に残った鍵を消す
  try { localStorage.removeItem(STORE); } catch (e) { /* なし */ }

  function saved() {
    try {
      var o = JSON.parse(sessionStorage.getItem(STORE) || "null");
      if (o && o.salt === G.salt) { return unb64(o.k); }
    } catch (e) { /* 覚えていない */ }
    return null;
  }
  function remember(dk) {
    try { sessionStorage.setItem(STORE, JSON.stringify({ k: b64(dk), salt: G.salt })); } catch (e) { /* 覚えられなくても見られる */ }
  }

  function show(data) {
    gate.hidden = true;
    target.hidden = false;
    if (isList) { renderList(data); } else { renderWork(data); }
  }

  function notFound() {
    gate.hidden = false;
    gate.querySelector(".gate-form").hidden = true;
    gate.querySelector(".gate-lead").textContent = "作品が見つかりませんでした。";
    gate.querySelector(".gate-note").innerHTML = '<a href="../">作品一覧へもどる</a>';
  }

  // ---------- 作品一覧 ----------
  function renderList(d) {
    listEl.querySelector(".count").textContent = d.works.length + " FILMS";
    var fl = listEl.querySelector(".filters");
    var grid = listEl.querySelector(".grid");
    fl.innerHTML = d.tags.map(function (t) {
      return '<button type="button" role="tab" data-tag="' + esc(t) + '"><span>' + esc(t) + "</span></button>";
    }).join("");
    grid.innerHTML = d.works.map(function (w) {
      return '<li data-tags="' + esc(w.tags.join("|")) + '"><a href="view/?id=' + encodeURIComponent(w.id) + '">' +
        '<div class="thumb"><img src="' + w.thumb + '" alt="' + esc(w.title) + '" loading="lazy"></div>' +
        '<p class="g-title">' + esc(w.title) + '</p><p class="g-client">' + esc(w.client) + "</p></a></li>";
    }).join("");
    function pick(tag) {
      fl.querySelectorAll("button").forEach(function (b) {
        var on = b.dataset.tag === tag;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-selected", String(on));
      });
      var n = 0;
      grid.querySelectorAll("li").forEach(function (li) {
        var hit = tag === "ALL" || li.dataset.tags.split("|").indexOf(tag) >= 0;
        li.hidden = !hit;
        if (hit) { li.style.animationDelay = (n++ * 40) + "ms"; }
      });
      listEl.querySelector(".count").textContent = n + " FILMS";
    }
    fl.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) { return; }
      pick(b.dataset.tag);
      history.replaceState(null, "", b.dataset.tag === "ALL" ? location.pathname : "#" + encodeURIComponent(b.dataset.tag));
    });
    var start = decodeURIComponent(location.hash.slice(1));
    pick(d.tags.indexOf(start) >= 0 ? start : "ALL");
  }

  // ---------- 作品1本 ----------
  function renderWork(d) {
    document.title = d.title + " | KILT Creative Agency";
    var ph = function (t) { return '<span class="ph">' + esc(t) + "</span>"; };
    var hero = d.youtube
      ? '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(d.youtube) +
        '?rel=0&playsinline=1" title="' + esc(d.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'
      : '<img src="' + d.hero + '" alt="' + esc(d.title) + '">' +   // 動画が無いうちは、本番では再生の印を出さない
        (G.trial ? '<span class="play" aria-hidden="true"></span><p class="hero-note">動画は YouTube に上げたら、ここで再生できます（試作）</p>' : "");
    var approach = d.approach.length ? d.approach : (G.trial ? ["", "", ""] : []);
    var credits = d.credits.slice();
    if (G.trial && credits.length < 2) { credits.push(["Director", ""], ["Cinematographer", ""], ["Editor", ""]); }
    var role = d.role || (G.trial ? "" : null);
    var h = "", sec = 0;
    var no = function () { sec += 1; return '<span class="en num"><span>0' + sec + "</span></span>"; };   // 出す欄だけで番号をふる
    h += '<div class="work-hero' + (d.vertical ? " v" : "") + '">' + hero + "</div>";
    h += '<div class="wrap">';
    h += '<div class="work-meta"><div><p class="en work-tags"><span>' + esc(d.tags.join(" / ")) + "</span></p>" +
      '<h1 class="work-title">' + esc(d.title) + '</h1><p class="work-client">' + esc(d.client) + "</p></div>";
    if (role !== null) {
      h += '<div class="work-role"><small>担当</small><p>' + (role ? esc(role) : ph("（本人に聞いて書く）")) + "</p></div>";
    }
    h += "</div>";
    if (approach.length) {
      h += '<h2 class="label">' + no() + '<span class="en"><span>APPROACH</span></span><span class="jp">なぜこう作ったか</span></h2><ol class="approach">';
      approach.forEach(function (t, i) {
        h += '<li><span class="en n"><span>0' + (i + 1) + "</span></span><p>" +
          (t ? esc(t) : ph("ここに1行。なぜこう作ったか（作品ごとに本人に聞いて書く）")) + "</p></li>";
      });
      h += "</ol>";
    }
    h += '<h2 class="label">' + no() + '<span class="en"><span>CREDITS</span></span></h2><dl class="credits">';
    credits.forEach(function (c) {
      h += "<div><dt>" + esc(c[0]) + "</dt><dd>" + (c[1] ? esc(c[1]) : ph("（本人に聞いて書く）")) + "</dd></div>";
    });
    h += "</dl>";
    h += '<h2 class="label">' + no() + '<span class="en"><span>STILLS</span></span><span class="jp">場面写真</span></h2>';
    h += '<div class="stills' + (d.vertical ? " v" : "") + '">' + d.stills.map(function (s, i) {
      return '<img src="' + s + '" alt="' + esc(d.title) + " 場面" + (i + 1) + '" loading="lazy">';
    }).join("") + "</div>";
    h += '<a class="next" href="?id=' + encodeURIComponent(d.next.id) + '"><div><p class="en next-en"><span>NEXT WORK</span></p>' +
      '<p class="next-title">' + esc(d.next.title) + '</p><p class="next-client">' + esc(d.next.client) + "</p></div>" +
      '<div class="thumb"><img src="' + d.next.thumb + '" alt="' + esc(d.next.title) + '" loading="lazy"></div></a>';
    h += '<a class="back en" href="../"><span>← ALL WORKS</span></a>';
    h += "</div>";
    workEl.innerHTML = h;
    window.scrollTo(0, 0);
  }

  // ---------- 入口 ----------
  var form = gate.querySelector(".gate-form");
  var msg = gate.querySelector(".gate-msg");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var pw = form.pw.value;
    msg.textContent = "確かめています…";
    derive(pw).then(function (dk) {
      return open(dk).then(function (data) { remember(dk); msg.textContent = ""; show(data); });
    }).catch(function (err) {
      if (err && err.message === "notfound") { notFound(); return; }
      msg.textContent = "パスワードがちがいます。";
      form.pw.select();
    });
  });

  if (!isList && !/^[a-z0-9]+$/.test(id)) { notFound(); return; }
  var dk = saved();
  if (dk) {
    open(dk).then(show).catch(function (err) {
      if (err && err.message === "notfound") { notFound(); return; }
      try { sessionStorage.removeItem(STORE); } catch (e) { /* なし */ }
      gate.hidden = false;
    });
  } else {
    gate.hidden = false;
  }
})();
