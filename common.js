/* =========================================================
   생활·금융 간편계산기 — 공통 스크립트 (common.js)
   내비게이션, 입력 도우미
   ========================================================= */
(function () {
  "use strict";

  var CALCS = [
    { id: "dsr", name: "스트레스 DSR · 주담대 한도 계산기", href: "./dsr.html", icon: "📊" },
    { id: "loan", name: "대출 이자 계산기", href: "./loan.html", icon: "🏦" },
    { id: "refinance", name: "대환 손익분기 계산기", href: "./refinance.html", icon: "🔁" },
    { id: "realestate-tax", name: "부동산 취득세 · 중개보수(복비) 계산기", href: "./realestate-tax.html", icon: "🏘️" },
    { id: "gift-tax", name: "증여세 · 면제한도 계산기", href: "./gift-tax.html", icon: "🎁" },
    { id: "freelance-tax", name: "프리랜서 원천징수 환급 · 종합소득세 계산기 (3.3%·2.2%)", href: "./freelance-tax.html", icon: "💼" },
    { id: "card", name: "연말정산 카드 소득공제 계산기", href: "./card.html", icon: "💳" },
    { id: "yearend-card", name: "연말정산 카드 25% 황금비율 · 공제 체크기", href: "./yearend-card.html", icon: "🎯" },
    { id: "rent-deduction", name: "월세 세액공제 계산기", href: "./rent-deduction.html", icon: "🏠" },
    { id: "yearend-checklist", name: "연말정산 간소화 누락 서류 체크리스트", href: "./yearend-checklist.html", icon: "✅" },
    { id: "overtime-pay", name: "연장·야간·휴일근로수당 계산기", href: "./overtime-pay.html", icon: "⏱️" },
    { id: "overseas-stock-tax", name: "해외주식 양도소득세 계산기", href: "./overseas-stock-tax.html", icon: "🌎" },
    { id: "duty-calc", name: "해외직구 관세·부가세 계산기", href: "./duty-calc.html", icon: "📦" },
    { id: "jeonse", name: "전월세 전환율 계산기", href: "./jeonse.html", icon: "🏠" },
    { id: "car", name: "자동차 취득세·월 유지비 계산기", href: "./car.html", icon: "🚗" },
    { id: "salary", name: "연봉 실수령액 계산기", href: "./salary.html", icon: "💰" },
    { id: "severance", name: "퇴직금 계산기", href: "./severance.html", icon: "📄" },
    { id: "unemployment", name: "실업급여 계산기", href: "./unemployment.html", icon: "🧾" },
    { id: "weekly-holiday-pay", name: "주휴수당 · 최저임금 계산기", href: "./weekly-holiday-pay.html", icon: "🗓️" },
    { id: "annual-leave", name: "연차 일수 · 연차수당 계산기", href: "./annual-leave.html", icon: "🌴" },
    { id: "char-counter", name: "글자수 세기", href: "./char-counter.html", icon: "✏️" },
    { id: "subscription-score", name: "주택청약 가점 계산기", href: "./subscription-score.html", icon: "🔑" },
    { id: "electricity-bill", name: "전기요금 누진세 계산기", href: "./electricity-bill.html", icon: "⚡" },
    { id: "isa-tax-compare", name: "ISA 절세 계산기", href: "./isa-tax-compare.html", icon: "📈" },
    { id: "severance-irp-compare", name: "퇴직금 vs IRP 연금 비교 계산기", href: "./severance-irp-compare.html", icon: "💵" },
    { id: "car-finance-compare", name: "자동차 할부·리스·장기렌트 비교 계산기", href: "./car-finance-compare.html", icon: "🚙" },
    { id: "salary-table", name: "연봉별 실수령액 표 (2027년)", href: "./salary-table.html", icon: "📋" },
    { id: "report", name: "내 상황 한 장 리포트 (A4 PDF)", href: "./report.html", icon: "🧾" },
    { id: "payslip-check", name: "급여명세서 역검증기 (2027·2026 4대보험·소득세 대조)", href: "./payslip-check.html", icon: "🧾" },
    { id: "date-calc", name: "만나이·D-day·날짜 차이·영업일 계산기", href: "./date-calc.html", icon: "📅" },
    { id: "percent", name: "퍼센트·증감률·할인율 계산기", href: "./percent.html", icon: "％" },
    { id: "vat", name: "부가세(VAT) 계산기", href: "./vat.html", icon: "🧮" },
    { id: "unit-convert", name: "평수·단위 변환기 (평↔㎡·길이·무게·온도·CBM)", href: "./unit-convert.html", icon: "📐" },
    { id: "bmi", name: "BMI·기초대사량(BMR)·하루 권장 칼로리(TDEE) 계산기", href: "./bmi.html", icon: "⚖️" },
    { id: "gpa", name: "학점(GPA) 계산기·변환기 (4.5·4.3·100점)", href: "./gpa.html", icon: "🎓" }
  ];

  function byId(id) { return document.getElementById(id); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- 헤더 내비게이션: '전체 도구' 드롭다운 + 모바일 ≡ 계산기 시트 ----------
     - 데스크톱: 전체 도구 details 드롭다운 하나만 있어요. (헤더에 '계산기 26종·28종' 버튼 없음)
     - 모바일: 전체 도구 버튼 + ≡ 버튼만 보이고, ≡ 가 계산기 28종 목록·가이드·소개 시트(#calc-menu)를 연다.
     - 한 번에 하나만 열리고, 바깥 클릭·Escape 로 닫힌다. */
  function initNav() {
    var tools = document.querySelector("details.nav-tools");
    var sheet = byId("calc-menu");
    var mobileBtn = byId("navMobileToggle");
    if (!tools && !sheet) return;

    function sheetOpen() { return !!(sheet && !sheet.hidden); }

    function setSheet(open) {
      if (!sheet) return;
      sheet.hidden = !open;
      if (mobileBtn) mobileBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }

    if (mobileBtn && sheet) {
      mobileBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var open = !sheetOpen();
        setSheet(open);
        if (open && tools && tools.open) tools.open = false;
      });
    }

    if (tools) {
      tools.addEventListener("toggle", function () {
        if (tools.open && sheetOpen()) setSheet(false);
      });
    }

    document.addEventListener("click", function (e) {
      var t = e.target;
      if (mobileBtn && t && mobileBtn.contains && mobileBtn.contains(t)) return;
      if (tools && tools.open && !(t && tools.contains && tools.contains(t))) tools.open = false;
      if (sheetOpen() && !(t && sheet.contains && sheet.contains(t))) setSheet(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (tools && tools.open) {
        tools.open = false;
        var s = tools.querySelector("summary");
        if (s) s.focus();
      }
      if (sheetOpen()) {
        setSheet(false);
        if (mobileBtn) mobileBtn.focus();
      }
    });
  }

  /* ---------- 현재 페이지 표시 ---------- */
  function markCurrent() {
    var path = location.pathname.split("/").pop() || "index.html";
    qsa(".site-nav a").forEach(function (a) {
      var href = (a.getAttribute("href") || "").split("/").pop();
      if (href !== path) return;
      a.setAttribute("aria-current", "page");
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
    if (!isFinite(v)) v = 0;
    var sign = v < 0 ? "-" : "";
    var abs = Math.abs(v);
    /* 1e21 이상은 String() 이 지수 표기(e+)로 바뀌므로 소수점 없는 정수 문자열로 먼저 편다 */
    var plain = abs < 1e21 ? String(abs) : abs.toLocaleString("en-US", { maximumFractionDigits: 0, useGrouping: false });
    if (plain.indexOf("e") >= 0) plain = abs.toFixed(0);
    return sign + plain.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  /* 공제·차감 항목 표기: 0이면 "-0원"이 아니라 "0원"으로 (음의 영 정규화) */
  function negWon(n) {
    var v = Math.round(Number(n) || 0);
    if (v > 0) return "-" + formatWon(v);
    if (v < 0) return formatWon(v);
    return "0";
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

  /* ---------- 라벨 옆 ? 인라인 도움말 툴팁 ----------
     - .tip 안의 .tip-btn 을 누르면 .tip-pop 이 열린다 (aria-expanded 토글).
     - 모바일은 탭으로 여닫고, 데스크톱은 클릭 고정 + 마우스 hover + 키보드 focus 로 연다.
     - 화면 좌우 가장자리에서 잘리지 않게 열고 나서 위치를 자동 보정한다.
     - 바깥 클릭 · Esc · 다른 ? 클릭 시에는 열려 있던 툴팁이 닫힌다. */
  function initTips() {
    var all = qsa(".tip").map(function (wrap) {
      var btn = wrap.querySelector(".tip-btn");
      var pop = wrap.querySelector(".tip-pop");
      if (!btn || !pop) return null;
      return { wrap: wrap, btn: btn, pop: pop, pinned: false, closeTimer: 0 };
    }).filter(function (t) { return !!t; });
    if (!all.length) return;

    var current = null;
    var lastPointerDown = 0;

    function clearTimer(t) {
      if (t.closeTimer) { clearTimeout(t.closeTimer); t.closeTimer = 0; }
    }

    function place(t) {
      /* 기본 위치(left:-8px, ? 아래)에서 재고, 좌우로 넘치면 뷰포트 안으로 민다 */
      t.pop.style.left = "";
      t.pop.classList.remove("is-up");
      var pr = t.pop.getBoundingClientRect();
      var br = t.btn.getBoundingClientRect();
      var margin = 12;
      var vw = document.documentElement.clientWidth || window.innerWidth || 0;
      var vh = document.documentElement.clientHeight || window.innerHeight || 0;
      var shift = 0;
      if (pr.right > vw - margin) shift -= pr.right - (vw - margin);
      if (pr.left + shift < margin) shift += margin - (pr.left + shift);
      shift = Math.round(shift);
      if (shift) t.pop.style.left = "calc(-8px + " + shift + "px)";
      /* 아래에 자리가 부족하고 위에 더 있으면 ? 위로 띄운다 */
      var isUp = false;
      if (pr.bottom > vh - 8 && (br.top - 8) > (vh - br.bottom)) {
        isUp = true;
        t.pop.classList.add("is-up");
        pr = t.pop.getBoundingClientRect();
      }
      /* 화살표는 ? 버튼 가운데를 가리키되 말풍선 밖으로 나가지 않게 */
      var arrow = br.left + br.width / 2 - (pr.left + shift);
      arrow = Math.max(16, Math.min(pr.width - 16, arrow));
      t.pop.style.setProperty("--tip-arrow", Math.round(arrow) + "px");
      return isUp;
    }

    function close(t) {
      if (!t) return;
      clearTimer(t);
      t.pinned = false;
      t.btn.setAttribute("aria-expanded", "false");
      t.pop.hidden = true;
      if (current === t) current = null;
    }

    function open(t, pin) {
      if (current && current !== t) close(current);
      clearTimer(t);
      t.pop.hidden = false;
      t.btn.setAttribute("aria-expanded", "true");
      if (pin) t.pinned = true;
      current = t;
      place(t);
    }

    all.forEach(function (t) {
      t.btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (current === t) {
          if (t.pinned) close(t);
          else t.pinned = true; /* hover로 열려 있으면 누를 때 고정 */
        } else {
          open(t, true);
        }
      });

      /* 데스크톱 마우스 hover (터치 pointerType은 무시) */
      t.wrap.addEventListener("pointerenter", function (e) {
        if (e.pointerType !== "mouse") return;
        open(t, false);
      });
      t.wrap.addEventListener("pointerleave", function (e) {
        if (e.pointerType !== "mouse" || t.pinned) return;
        clearTimer(t);
        t.closeTimer = setTimeout(function () { if (!t.pinned) close(t); }, 140);
      });

      /* 키보드 Tab focus: 방금 포인터로 누른 게 아니면 연다 */
      t.btn.addEventListener("focus", function () {
        if (lastPointerDown && Date.now() - lastPointerDown < 600) return;
        if (current !== t) open(t, false);
      });
      t.wrap.addEventListener("focusout", function () {
        setTimeout(function () {
          if (!t.wrap.contains(document.activeElement)) close(t);
        }, 0);
      });
    });

    document.addEventListener("pointerdown", function () {
      lastPointerDown = Date.now();
    }, true);

    document.addEventListener("click", function (e) {
      if (current && !current.wrap.contains(e.target)) close(current);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !current) return;
      var t = current;
      var inTip = t.wrap.contains(document.activeElement);
      close(t);
      if (inTip) t.btn.focus();
    });

    window.addEventListener("resize", function () {
      if (current && !current.pop.hidden) place(current);
    });
  }

  /* ---------- 상세 해설 아코디언: 앵커로 이동하면 해당 <details> 열기 ---------- */
  function openDetailsForHash(hash) {
    if (!hash || hash.length < 2 || typeof document.getElementById !== "function") return;
    var target;
    try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch (_) { return; }
    if (!target) return;
    var p = target;
    while (p && p !== document.body) {
      if (p.tagName === "DETAILS" && !p.open) p.open = true;
      p = p.parentNode;
    }
  }

  function initDeepLinkDetails() {
    openDetailsForHash(location.hash);
    if (typeof window.addEventListener === "function") {
      window.addEventListener("hashchange", function () { openDetailsForHash(location.hash); });
    }
    document.addEventListener("click", function (e) {
      var t = e.target;
      var a = t && t.closest ? t.closest('a[href^="#"]') : null;
      if (!a) return;
      openDetailsForHash(a.getAttribute("href"));
    });
  }

  /* ---------- 쿠키·맞춤형 광고 안내 — 첫 방문 1회, 화면 아래 슬림 고지 ----------
     닫으면 다시 표시하지 않으며 화면을 가로막지 않습니다. (modudot.com 홈과 동일한 문구·스타일) */
  function initCookieNotice() {
    var KEY = "modudot_cookie_notice_v1";
    var acked = false;
    try { acked = window.localStorage.getItem(KEY) === "1"; } catch (err) {}
    if (acked || document.getElementById("cookieNotice")) return;
    var bar = document.createElement("aside");
    bar.id = "cookieNotice";
    bar.className = "ck-note";
    bar.setAttribute("role", "note");
    bar.setAttribute("aria-label", "쿠키 및 맞춤형 광고 안내");
    bar.innerHTML = '<p class="ck-text">모두닷은 사이트 운영·광고 측정을 위해 Google 애드센스 쿠키를 사용할 수 있습니다. 맞춤형 광고는 <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">Google 광고 설정</a>에서 끌 수 있고, 자세한 내용은 <a href="./privacy.html#cookies">개인정보 처리방침</a>에 있습니다.</p><button type="button" class="ck-ok" id="cookieNoticeOk">확인</button>';
    document.body.appendChild(bar);
    var okBtn = document.getElementById("cookieNoticeOk");
    if (okBtn) {
      okBtn.addEventListener("click", function () {
        try { window.localStorage.setItem(KEY, "1"); } catch (err) {}
        if (bar.parentNode) bar.parentNode.removeChild(bar);
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initCookieNotice();
    initNav();
    markCurrent();
    initYear();
    initDeepLinkDetails();
    initTips();
    qsa("[data-won-input]").forEach(bindWonInput);
  });

  window.CalcHub = {
    CALCS: CALCS,
    bindWonInput: bindWonInput,
    wonValue: wonValue,
    setText: setText,
    setHTML: setHTML,
    formatWon: formatWon,
    negWon: negWon,
    formatManwon: formatManwon
  };
})();
