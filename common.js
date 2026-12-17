/* =========================================================
   생활·금융 간편계산기 — 공통 스크립트 (common.js)
   내비게이션, 최근 사용한 계산기(localStorage), 검색 필터, 입력 도우미
   ========================================================= */
(function () {
  "use strict";

  var RECENT_KEY = "calcHub.recent.v1";
  var RECENT_MAX = 4;

  var CALCS = [
    { id: "loan", name: "대출 이자 계산기", href: "./loan.html", icon: "🏦" },
    { id: "jeonse", name: "전월세 전환율 계산기", href: "./jeonse.html", icon: "🏠" },
    { id: "severance", name: "퇴직금 계산기", href: "./severance.html", icon: "📄" },
    { id: "unemployment", name: "실업급여 계산기", href: "./unemployment.html", icon: "🧾" },
    { id: "salary", name: "연봉 실수령액 계산기", href: "./salary.html", icon: "💰" },
    { id: "compound", name: "예적금 복리 계산기", href: "./compound.html", icon: "📈" }
  ];

  function byId(id) { return document.getElementById(id); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- 모바일 내비게이션 ---------- */
  function initNav() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = byId("site-nav");
    if (!toggle || !nav) return;
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target && e.target.tagName === "A") {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- 현재 페이지 표시 ---------- */
  function markCurrent() {
    var path = location.pathname.split("/").pop() || "index.html";
    qsa(".site-nav a").forEach(function (a) {
      var href = (a.getAttribute("href") || "").split("/").pop();
      if (href === path) a.setAttribute("aria-current", "page");
    });
  }

  /* ---------- 최근 사용한 계산기 ---------- */
  function getRecent() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list.filter(function (item) {
        return item && calcsById(item.id);
      }).slice(0, RECENT_MAX);
    } catch (e) {
      return [];
    }
  }

  function recordRecent(id) {
    var calc = calcsById(id);
    if (!calc) return;
    try {
      var list = getRecent().filter(function (item) { return item.id !== id; });
      list.unshift({ id: id, ts: Date.now() });
      localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
    } catch (e) { /* 저장 불가 환경은 무시 */ }
  }

  function calcsById(id) {
    for (var i = 0; i < CALCS.length; i++) if (CALCS[i].id === id) return CALCS[i];
    return null;
  }

  function timeAgo(ts) {
    var diff = Date.now() - ts;
    if (!ts || diff < 0) return "";
    var min = Math.floor(diff / 60000);
    if (min < 1) return "방금 전";
    if (min < 60) return min + "분 전";
    var hour = Math.floor(min / 60);
    if (hour < 24) return hour + "시간 전";
    var day = Math.floor(hour / 24);
    return day + "일 전";
  }

  function renderRecent() {
    var box = byId("recent-list");
    if (!box) return;
    var empty = byId("recent-empty");
    var list = getRecent();
    box.innerHTML = "";
    if (!list.length) {
      if (empty) empty.classList.add("is-visible");
      return;
    }
    if (empty) empty.classList.remove("is-visible");
    list.forEach(function (item) {
      var calc = calcsById(item.id);
      if (!calc) return;
      var a = document.createElement("a");
      a.href = calc.href;
      a.innerHTML = '<span class="recent-name">' + calc.icon + " " + calc.name + "</span>" +
        '<span class="recent-time">' + timeAgo(item.ts) + "</span>";
      box.appendChild(a);
    });
  }

  /* ---------- 계산기 검색 ---------- */
  function initSearch() {
    var input = byId("calc-search");
    if (!input) return;
    var cards = qsa(".calc-card");
    var empty = byId("search-empty");
    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase().replace(/\s+/g, "");
      var shown = 0;
      cards.forEach(function (card) {
        var hay = (card.getAttribute("data-keywords") || "") + " " + (card.textContent || "");
        hay = hay.toLowerCase().replace(/\s+/g, "");
        var match = !q || hay.indexOf(q) !== -1;
        card.style.display = match ? "" : "none";
        if (match) shown++;
      });
      if (empty) empty.classList.toggle("is-visible", shown === 0);
      var grid = byId("calc-grid");
      if (grid) grid.style.display = shown === 0 ? "none" : "";
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        input.value = "";
        input.dispatchEvent(new Event("input"));
      }
    });
  }

  /* ---------- 금액 입력(천 단위 콤마) ---------- */
  function bindWonInput(el) {
    if (!el) return;
    el.addEventListener("input", function () {
      var digits = el.value.replace(/[^0-9]/g, "");
      el.value = digits ? Number(digits).toLocaleString("ko-KR") : "";
    });
    el.addEventListener("blur", function () {
      if (!el.value) return;
      el.value = Number(el.value.replace(/[^0-9]/g, "")).toLocaleString("ko-KR");
    });
  }

  function wonValue(el) {
    if (!el) return 0;
    return Number(String(el.value).replace(/[^0-9]/g, "")) || 0;
  }

  /* ---------- 표시 도우미 ---------- */
  function setText(id, text) {
    var el = typeof id === "string" ? byId(id) : id;
    if (el) el.textContent = text;
  }

  function setHTML(id, html) {
    var el = typeof id === "string" ? byId(id) : id;
    if (el) el.innerHTML = html;
  }

  function formatWon(n) {
    var v = Math.round(Number(n) || 0);
    var sign = v < 0 ? "-" : "";
    return sign + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function formatManwon(n) {
    var v = Number(n) || 0;
    if (Math.abs(v) >= 100000000) {
      return (v / 100000000).toFixed(2).replace(/\.00$/, "") + "억 원";
    }
    if (Math.abs(v) >= 10000000) {
      return (v / 10000).toFixed(0) + "만 원";
    }
    return formatWon(v) + "원";
  }

  function initYear() {
    qsa(".js-year").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNav();
    markCurrent();
    initSearch();
    renderRecent();
    initYear();
    qsa("[data-won-input]").forEach(bindWonInput);
  });

  window.CalcHub = {
    CALCS: CALCS,
    getRecent: getRecent,
    recordRecent: recordRecent,
    renderRecent: renderRecent,
    bindWonInput: bindWonInput,
    wonValue: wonValue,
    setText: setText,
    setHTML: setHTML,
    formatWon: formatWon,
    formatManwon: formatManwon
  };
})();
