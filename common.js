/* =========================================================
   생활·금융 간편계산기 — 공통 스크립트 (common.js)
   내비게이션, 입력 도우미
   ========================================================= */
(function () {
  "use strict";

  var CALCS = [
    { id: "loan", name: "대출 이자 계산기", href: "./loan.html", icon: "🏦" },
    { id: "jeonse", name: "전월세 전환율 계산기", href: "./jeonse.html", icon: "🏠" },
    { id: "severance", name: "퇴직금 계산기", href: "./severance.html", icon: "📄" },
    { id: "unemployment", name: "실업급여 계산기", href: "./unemployment.html", icon: "🧾" },
    { id: "salary", name: "연봉 실수령액 계산기", href: "./salary.html", icon: "💰" },
    { id: "compound", name: "예적금 복리 계산기", href: "./compound.html", icon: "📈" },
    { id: "car", name: "자동차 취득세·월 유지비 계산기", href: "./car.html", icon: "🚗" },
    { id: "card", name: "카드 소득공제 계산기", href: "./card.html", icon: "💳" },
    { id: "refinance", name: "대환 손익분기 계산기", href: "./refinance.html", icon: "🔁" },
    { id: "overseas-stock-tax", name: "해외주식 양도소득세 계산기", href: "./overseas-stock-tax.html", icon: "🌎" }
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
    initYear();
    qsa("[data-won-input]").forEach(bindWonInput);
  });

  window.CalcHub = {
    CALCS: CALCS,
    bindWonInput: bindWonInput,
    wonValue: wonValue,
    setText: setText,
    setHTML: setHTML,
    formatWon: formatWon,
    formatManwon: formatManwon
  };
})();
