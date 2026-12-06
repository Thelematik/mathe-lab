/* Easter Egg: führt zum geheimen Mathe-Meme-Archiv (memes/).
   Auslöser auf der Startseite:
   - im Suchfeld „meme“, „memes“, „π“, „pi“, „3,14“ oder „42“ eintippen
   - Konami-Code: ↑ ↑ ↓ ↓ ← → ← → B A
   - Klick auf das unscheinbare π in der Fußzeile
   Lädt nichts von fremden Servern und speichert nichts. */
(function () {
  "use strict";
  var ZIEL = "memes/";
  var WOERTER = ["meme", "memes", "π", "pi", "3,14", "3.14", "42"];
  var KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  var unterwegs = false;

  function los() {
    if (unterwegs) return;
    unterwegs = true;
    var ruhig = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (ruhig) { location.href = ZIEL; return; }
    var o = document.createElement("div");
    o.setAttribute("aria-hidden", "true");
    o.textContent = "π";
    o.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;" +
      "background:rgba(251,250,246,0);color:#d9534f;font:700 1px 'Source Serif 4',Georgia,serif;" +
      "transition:background .5s ease,font-size .5s cubic-bezier(.3,1.6,.5,1),transform .5s ease;pointer-events:none";
    document.body.appendChild(o);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        o.style.background = "rgba(251,250,246,1)";
        o.style.fontSize = "40vmin";
        o.style.transform = "rotate(360deg)";
      });
    });
    setTimeout(function () { location.href = ZIEL; }, 650);
  }

  var pos = 0;
  document.addEventListener("keydown", function (e) {
    var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    pos = (k === KONAMI[pos]) ? pos + 1 : (k === KONAMI[0] ? 1 : 0);
    if (pos === KONAMI.length) { pos = 0; los(); }
  });

  function einbauen() {
    var such = document.getElementById("search");
    if (such) such.addEventListener("input", function () {
      if (WOERTER.indexOf(such.value.trim().toLowerCase()) >= 0) los();
    });
    var fuss = document.querySelector("footer .wrap") || document.querySelector("footer");
    if (fuss) {
      var p = document.createElement("a");
      p.href = ZIEL;
      p.textContent = "π";
      p.setAttribute("aria-label", "Überraschung");
      p.style.cssText = "text-decoration:none;color:inherit;opacity:.3;margin-left:.4rem";
      p.addEventListener("mouseenter", function () { p.style.opacity = "1"; });
      p.addEventListener("mouseleave", function () { p.style.opacity = ".3"; });
      p.addEventListener("click", function (e) { e.preventDefault(); los(); });
      fuss.appendChild(p);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", einbauen); else einbauen();
})();
