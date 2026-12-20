/* Präsentationsmodus mit großer Schrift für alle Tools.
   Im Präsentationsmodus (Vollbild, Klasse "present" am <html> oder Ersatzmodus ohne Vollbild)
   wächst die Schrift mit der Bildschirmbreite, mit Obergrenze. Dann steht weniger auf einmal
   auf dem Bildschirm, ist am Beamer aber auch aus der letzten Reihe lesbar.
   - Schriftgrößen in rem/em wachsen über die Grundschrift am <html> mit.
   - Feste Schriftgrößen in px und feste Breiten von Inhaltsspalten in px werden um denselben
     Faktor vergrößert, damit sich Zeilenlänge und Aufteilung nicht verschieben.
   - Grafiken (Canvas, SVG) behalten ihre eigene Logik, sie passen sich wie bisher der Breite an.
   Tools ohne eigenen Präsentationsknopf bekommen einen Knopf „Präsentation“ neben „Übersicht“.
   Er schaltet Vollbild und Hell ein; beim Beenden kehrt die vorherige Hell/Dunkel-Wahl zurück. */
(function () {
  if (window.__labPraes) return;
  window.__labPraes = true;

  var root = document.documentElement;
  var BREITE = 1200;      /* ab dieser Fensterbreite wächst die Schrift */
  var MIN = 1.15;         /* Mindestvergrößerung im Präsentationsmodus */
  var MAX = 1.6;          /* Obergrenze, damit Grafiken und Rechner nicht zerfallen */
  var MAX_PX = 31;        /* Obergrenze für die Grundschrift in px */
  var EIGENE = ["#btnPresent", "#presBtn", "#full", "#fs"];

  var an = false, gesetzt = [], basisInline = null, eigenesResize = false, plan = 0, planResize = false;

  function istPraes() {
    return !!document.fullscreenElement || root.classList.contains("present") || root.classList.contains("lab-praes-ersatz");
  }

  function faktor(basis) {
    var f = Math.min(MAX, Math.max(MIN, window.innerWidth / BREITE));
    return Math.min(f, Math.max(1, MAX_PX / basis));
  }

  function px(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function inSvg(el) { return el.namespaceURI === "http://www.w3.org/2000/svg"; }

  /* Spaltenbreiten aus den Stylesheets (z. B. grid-template-columns: 1fr 350px) mitwachsen lassen.
     Berechnete Werte unterscheiden px nicht von fr, darum werden die Regeln selbst gelesen. */
  var SPALTEN = ["grid-template-columns", "grid-auto-columns", "flex-basis"];
  function spaltenCss(f) {
    var out = [];
    var skal = function (v) { return v.replace(/(\d*\.?\d+)px/g, function (m, n) { return (n * f).toFixed(1) + "px"; }); };
    function lauf(regeln, huelle) {
      for (var i = 0; i < regeln.length; i++) {
        var r = regeln[i];
        if (r.selectorText && r.style) {
          var d = [];
          for (var k = 0; k < SPALTEN.length; k++) {
            var v = r.style.getPropertyValue(SPALTEN[k]);
            if (v && /\dpx/.test(v)) d.push(SPALTEN[k] + ":" + skal(v) + (r.style.getPropertyPriority(SPALTEN[k]) ? " !important" : ""));
          }
          if (d.length) out.push(huelle(r.selectorText + "{" + d.join(";") + "}"));
        } else if (r.cssRules && r.conditionText !== undefined) {
          var kopf = (typeof CSSMediaRule !== "undefined" && r instanceof CSSMediaRule ? "@media " : "@supports ") + r.conditionText;
          lauf(r.cssRules, (function (h, k2) { return function (t) { return h(k2 + "{" + t + "}"); }; })(huelle, kopf));
        }
      }
    }
    for (var i = 0; i < document.styleSheets.length; i++) {
      var sh = document.styleSheets[i];
      if (sh.ownerNode && sh.ownerNode.id === "lab-praes-css") continue;
      try { lauf(sh.cssRules, function (t) { return t; }); } catch (_) {}
    }
    return out.join("\n");
  }

  function zuruecksetzen() {
    var st = document.getElementById("lab-praes-css");
    if (st) st.parentNode.removeChild(st);
    for (var i = 0; i < gesetzt.length; i++) {
      var g = gesetzt[i];
      g.el.style.setProperty(g.prop, g.alt, g.prio);
    }
    gesetzt = [];
    if (basisInline !== null) { root.style.fontSize = basisInline; basisInline = null; }
    root.classList.remove("lab-praes");
    an = false;
  }

  function setze(el, prop, wert) {
    gesetzt.push({ el: el, prop: prop, alt: el.style.getPropertyValue(prop), prio: el.style.getPropertyPriority(prop) });
    el.style.setProperty(prop, wert, "important");
  }

  function anwenden() {
    var basis = px(getComputedStyle(root).fontSize) || 16;
    var f = faktor(basis);
    if (f <= 1.01) { an = true; root.classList.add("lab-praes"); return; }

    /* 1. Ausgangswerte merken */
    var els = document.body ? document.body.getElementsByTagName("*") : [];
    var liste = [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (inSvg(el) || el.tagName === "SCRIPT" || el.tagName === "STYLE") continue;
      var cs = getComputedStyle(el);
      if (cs.display === "none") continue;
      liste.push({ el: el, fs: px(cs.fontSize), mw: cs.maxWidth, eltern: el.parentElement });
    }

    /* 2. Grundschrift vergrößern */
    basisInline = root.style.fontSize;
    root.style.fontSize = (basis * f).toFixed(2) + "px";
    root.classList.add("lab-praes");
    var css = spaltenCss(f);
    if (css) {
      var st = document.createElement("style");
      st.id = "lab-praes-css";
      st.textContent = css;
      document.body.appendChild(st);
    }

    /* 3. Was nicht mitgewachsen ist, steht fest in px: um denselben Faktor vergrößern */
    var fest = new Map(), neu = [], vielleicht = [];
    for (var j = 0; j < liste.length; j++) {
      var e = liste[j], cs2 = getComputedStyle(e.el);
      var fsNeu = px(cs2.fontSize);
      if (e.fs > 0 && Math.abs(fsNeu - e.fs) < 0.05) {
        /* geerbt von einem Element, das ohnehin vergrößert wird? Dann nicht doppelt */
        var p = e.eltern;
        var geerbt = !!p && fest.has(p) && Math.abs(fest.get(p) - e.fs) < 0.05;
        if (geerbt) vielleicht.push(e); else neu.push([e.el, "font-size", (e.fs * f).toFixed(2) + "px"]);
        fest.set(e.el, e.fs);
      }
      /* feste Spaltenbreiten (z. B. max-width: 1000px) mitwachsen lassen */
      if (/px$/.test(e.mw) && e.mw === cs2.maxWidth && px(e.mw) >= 360) {
        neu.push([e.el, "max-width", Math.round(px(e.mw) * f) + "px"]);
      }
    }
    for (var m = 0; m < neu.length; m++) setze(neu[m][0], neu[m][1], neu[m][2]);
    /* Gleich groß wie das Elternelement heißt nicht immer geerbt: wer nach dem Vergrößern
       der Eltern noch die alte Größe hat, steht selbst fest in px */
    for (var runde = 0; runde < 4 && vielleicht.length; runde++) {
      var weiter = [], jetzt = [];
      for (var v = 0; v < vielleicht.length; v++) {
        var x = vielleicht[v];
        if (Math.abs(px(getComputedStyle(x.el).fontSize) - x.fs) < 0.05) jetzt.push(x); else weiter.push(x);
      }
      if (!jetzt.length) break;
      for (var w = 0; w < jetzt.length; w++) setze(jetzt[w].el, "font-size", (jetzt[w].fs * f).toFixed(2) + "px");
      vielleicht = weiter;
    }
    an = true;
  }

  function aktualisieren() {
    var meldeResize = planResize;
    plan = 0; planResize = false;
    var soll = istPraes();
    if (an) zuruecksetzen();
    if (soll) anwenden();
    knopfText();
    if (meldeResize) {
      /* Grafiken neu zeichnen lassen, die sich nach der Fenstergröße richten */
      eigenesResize = true;
      try { window.dispatchEvent(new Event("resize")); } catch (_) {}
      eigenesResize = false;
    }
  }

  function bald(meldeResize) {
    planResize = planResize || !!meldeResize;
    if (!plan) plan = requestAnimationFrame(aktualisieren);
  }

  /* ---------- Knopf „Präsentation“ für Tools ohne eigenen ---------- */
  var knopf = null, themaGeklickt = false;

  function themaKnopf() {
    var sel = ["#themeBtn", "#theme", "#themeToggle", "#btnTheme", "#darkToggle"];
    for (var i = 0; i < sel.length; i++) { var e = document.querySelector(sel[i]); if (e) return e; }
    var bs = document.querySelectorAll("button");
    for (var j = 0; j < bs.length; j++) {
      if (/^(☾|☀|🌙)?\s*(Dunkel|Hell)/i.test((bs[j].textContent || "").trim())) return bs[j];
    }
    return null;
  }

  function istDunkel() {
    var t = root.getAttribute("data-theme");
    if (t) return t === "dark";
    return !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) &&
      getComputedStyle(document.body).backgroundColor.replace(/[^\d,]/g, "").split(",").slice(0, 3)
        .reduce(function (s, v) { return s + (+v); }, 0) < 300;
  }

  function hellAn() {
    if (!istDunkel()) return;
    var t = themaKnopf();
    if (t) { t.click(); themaGeklickt = true; }
    if (istDunkel()) root.setAttribute("data-theme", "light");
  }
  function hellAus() {
    if (themaGeklickt) { var t = themaKnopf(); if (t) t.click(); themaGeklickt = false; }
  }

  function ersatzUmschalten() {
    var on = root.classList.toggle("lab-praes-ersatz");
    if (on) hellAn(); else hellAus();
    bald(true);
  }

  function knopfText() {
    /* Eigene Knöpfe der Tools heißen einheitlich „Präsentation“ bzw. „Präsentation beenden“ */
    for (var i = 0; i < EIGENE.length; i++) {
      var e = document.querySelector(EIGENE[i]);
      if (e && /^Präsentation( beenden)?$/.test((e.textContent || "").trim())) {
        e.textContent = istPraes() ? "Präsentation beenden" : "Präsentation";
        e.setAttribute("aria-pressed", String(istPraes()));
      }
    }
    if (!knopf) return;
    var on = istPraes();
    knopf.querySelector(".lab-praes-text").textContent = on ? "Präsentation beenden" : "Präsentation";
    knopf.setAttribute("aria-pressed", String(on));
  }

  function knopfEinbauen() {
    for (var i = 0; i < EIGENE.length; i++) if (document.querySelector(EIGENE[i])) return;
    if (window.matchMedia && matchMedia("(pointer: coarse)").matches && window.innerWidth < 900) return;
    var home = document.getElementById("lab-home");
    var b = document.createElement("button");
    b.type = "button";
    b.id = "lab-praes";
    b.title = "Vollbild mit großer Schrift für Beamer und Activeboard, schaltet auf Hell";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;vertical-align:-2px;margin-right:5px"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8"/></svg><span class="lab-praes-text">Präsentation</span>';
    b.addEventListener("click", function () {
      if (!document.fullscreenEnabled || !root.requestFullscreen) { ersatzUmschalten(); return; }
      if (document.fullscreenElement) { document.exitFullscreen().catch(function () {}); return; }
      hellAn();
      root.requestFullscreen().catch(function () { hellAus(); ersatzUmschalten(); });
    });
    if (home && home.parentNode && home.parentNode.classList.contains("lab-nav")) {
      b.className = home.className;
      b.style.cssText = "display:inline-flex;align-items:center;white-space:nowrap;margin:0;order:0";
      home.parentNode.insertBefore(b, home);
    } else if (home) {
      b.style.cssText = home.style.cssText;
      document.body.appendChild(b);
      var setzen = function () { b.style.right = (window.innerWidth - home.getBoundingClientRect().left + 8) + "px"; };
      setzen();
      window.addEventListener("resize", setzen);
    } else {
      /* ohne „Übersicht“ (z. B. im Claude-Artefakt): vor den Hell/Dunkel-Knopf setzen */
      var t = themaKnopf();
      if (!t || !t.parentNode) return;
      b.className = t.className;
      b.style.cssText = "display:inline-flex;align-items:center;white-space:nowrap";
      t.parentNode.insertBefore(b, t);
    }
    /* Auf schmalen Bildschirmen (Handy) braucht es keinen Präsentationsknopf */
    var st = document.createElement("style");
    st.textContent = "@media (max-width:699px){#lab-praes{display:none!important}}";
    document.head.appendChild(st);
    knopf = b;
    knopfText();
  }

  /* Eigene Präsentationsknöpfe ohne Vollbild-Möglichkeit (z. B. in einer eingebetteten Vorschau):
     dann wenigstens die große Schrift zeigen */
  function ersatzFuerEigene() {
    if (document.fullscreenEnabled) return;
    ["#presBtn", "#full", "#fs"].forEach(function (s) {
      var e = document.querySelector(s);
      if (e) e.addEventListener("click", ersatzUmschalten);
    });
  }

  function start() {
    knopfEinbauen();
    ersatzFuerEigene();
    document.addEventListener("fullscreenchange", function () {
      if (!document.fullscreenElement) hellAus();
      bald(true);
    });
    new MutationObserver(function () {
      if (root.classList.contains("lab-praes") !== istPraes() || (istPraes() && !an)) bald(true);
    }).observe(root, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", function () { if (!eigenesResize && istPraes()) bald(false); });
    if (istPraes()) bald(true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
