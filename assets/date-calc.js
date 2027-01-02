/* 만나이·D-day·날짜 차이·영업일 계산기 페이지 스크립트
 *  - 계산 로직은 assets/calc-core.js 의 FC.manAge·FC.dday·FC.dateDiff·FC.addBusinessDays·FC.businessDaysBetween.
 *  - 사용자 입력·결과는 textContent로만 표시합니다.
 */
(function () {
  "use strict";

  function byId(id) { return document.getElementById(id); }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function val(node, fallback) { return node && node.value ? String(node.value) : (fallback || ""); }

  document.addEventListener("DOMContentLoaded", function () {
    var form = byId("date-form");
    if (!form || !window.FC || !FC.manAge) return;

    var el = {
      form: form,
      birthDate: byId("birth-date"), ageBase: byId("age-base"),
      ddayTarget: byId("dday-target"), ddayBase: byId("dday-base"),
      diffStart: byId("diff-start"), diffEnd: byId("diff-end"),
      bizStart: byId("biz-start"), bizN: byId("biz-n"), bizEnd: byId("biz-end"),
      panelAge: byId("panel-age"), panelDday: byId("panel-dday"),
      panelDiff: byId("panel-diff"), panelBiz: byId("panel-biz"),
      resetBtn: byId("reset-btn"), sectionBadge: byId("section-badge"),
      verdictCard: byId("verdict-card"), verdictTitle: byId("verdict-title"), verdictSub: byId("verdict-sub"),
      heroLabel: byId("hero-label"), heroValue: byId("hero-value"), heroUnit: byId("hero-unit"), heroSub: byId("hero-sub"),
      sk1: byId("stat-k1"), sv1: byId("stat-v1"), sk2: byId("stat-k2"), sv2: byId("stat-v2"),
      sk3: byId("stat-k3"), sv3: byId("stat-v3"), sk4: byId("stat-k4"), sv4: byId("stat-v4"),
      detailBody: byId("detail-body")
    };

    function getTab() {
      var r = form.querySelector('input[name="dateTab"]:checked');
      var v = r && r.value ? r.value : "age";
      if (["age", "dday", "diff", "biz"].indexOf(v) < 0) v = "age";
      return v;
    }
    function row(label, value) {
      var tr = document.createElement("tr");
      var th = document.createElement("td");
      th.textContent = label;
      var td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(th); tr.appendChild(td);
      el.detailBody.appendChild(tr);
    }
    function setStats(k1, v1, k2, v2, k3, v3, k4, v4) {
      el.sk1.textContent = k1; el.sv1.textContent = v1;
      el.sk2.textContent = k2; el.sv2.textContent = v2;
      el.sk3.textContent = k3; el.sv3.textContent = v3;
      el.sk4.textContent = k4; el.sv4.textContent = v4;
    }
    function verdict(level, title, sub) {
      el.verdictCard.classList.remove("is-good", "is-bad");
      if (level === "good") el.verdictCard.classList.add("is-good");
      else if (level === "bad") el.verdictCard.classList.add("is-bad");
      el.verdictTitle.textContent = title;
      el.verdictSub.textContent = sub;
    }

    function render() {
      var tab = getTab();
      el.panelAge.classList.toggle("hidden", tab !== "age");
      el.panelDday.classList.toggle("hidden", tab !== "dday");
      el.panelDiff.classList.toggle("hidden", tab !== "diff");
      el.panelBiz.classList.toggle("hidden", tab !== "biz");
      clear(el.detailBody);

      if (tab === "age") {
        el.sectionBadge.textContent = "만나이";
        el.heroLabel.textContent = "만나이";
        if (!val(el.birthDate) || !val(el.ageBase)) {
          verdict("plain", "생년월일과 기준일을 입력해 주세요", "두 날짜를 입력하면 만나이와 다음 생일까지 남은 날을 계산합니다.");
          el.heroValue.textContent = "–"; el.heroUnit.textContent = "세"; el.heroSub.textContent = "날짜를 고르면 만나이가 표시됩니다.";
          setStats("연", "–", "월", "–", "일", "–", "총 일수", "–");
          return;
        }
        var r = FC.manAge(val(el.birthDate), val(el.ageBase));
        if (!r) {
          verdict("bad", "생년월일과 기준일을 확인해 주세요", "기준일이 생년월일보다 앞서면 만나이를 계산할 수 없습니다.");
          el.heroValue.textContent = "0"; el.heroUnit.textContent = "세"; el.heroSub.textContent = "";
          setStats("연", "0", "월", "0", "일", "0", "총 일수", "0일");
          return;
        }
        el.heroValue.textContent = String(r.years);
        el.heroUnit.textContent = "세";
        el.heroSub.textContent = r.months + "개월 " + r.days + "일 · 생후 " + CalcHub.formatWon(r.totalDays) + "일" + (r.isBirthday ? " · 오늘 생일!" : "");
        verdict("good", "만 " + r.years + "세 " + r.months + "개월 " + r.days + "일",
          "다음 생일 " + r.nextBirthday + "(" + r.nextBirthdayWeekday + ")까지 " + (r.daysToNextBirthday === 0 ? "오늘 (D-day)" : "D-" + r.daysToNextBirthday) + " · 태어난 요일 " + r.birthWeekday + "요일");
        setStats("연", r.years + "세", "월", r.months + "개월", "일", r.days + "일", "총 일수", CalcHub.formatWon(r.totalDays) + "일");
        row("생년월일", val(el.birthDate) + " (" + r.birthWeekday + ")");
        row("기준일", val(el.ageBase));
        row("다음 생일", r.nextBirthday + " (" + r.nextBirthdayWeekday + ") · D-" + r.daysToNextBirthday);
        row("생후 총 일수", CalcHub.formatWon(r.totalDays) + "일");
      } else if (tab === "dday") {
        el.sectionBadge.textContent = "D-day";
        el.heroLabel.textContent = "D-day";
        if (!val(el.ddayTarget) || !val(el.ddayBase)) {
          verdict("plain", "목표일과 기준일을 입력해 주세요", "두 날짜를 입력하면 목표일까지 남은 일수(D-day)를 계산합니다.");
          el.heroValue.textContent = "–"; el.heroUnit.textContent = ""; el.heroSub.textContent = "날짜를 고르면 D-day가 표시됩니다.";
          setStats("남은 일", "–", "목표일 요일", "–", "기준일", "–", "상태", "–");
          return;
        }
        var d = FC.dday(val(el.ddayTarget), val(el.ddayBase));
        if (!d) {
          verdict("bad", "목표일과 기준일을 확인해 주세요", "날짜를 모두 입력하면 D-day를 계산합니다.");
          el.heroValue.textContent = "0"; el.heroUnit.textContent = ""; el.heroSub.textContent = "";
          setStats("남은 일", "0일", "목표일 요일", "-", "기준일", "-", "상태", "-");
          return;
        }
        el.heroValue.textContent = d.label;
        el.heroUnit.textContent = "";
        el.heroSub.textContent = "목표일 " + d.targetDate + "(" + d.targetWeekday + ") · 기준일 " + d.baseDate;
        verdict(d.days >= 0 ? "good" : "bad", d.label,
          d.days > 0 ? "목표일까지 " + d.days + "일 남았습니다." : (d.days === 0 ? "오늘이 목표일입니다." : "목표일이 " + (-d.days) + "일 지났습니다."));
        setStats("남은 일", d.days + "일", "목표일 요일", d.targetWeekday + "요일", "기준일", d.baseDate, "표시", d.label);
        row("목표일", d.targetDate + " (" + d.targetWeekday + ")");
        row("기준일", d.baseDate);
        row("남은 일수", d.days + "일");
      } else if (tab === "diff") {
        el.sectionBadge.textContent = "날짜 차이";
        el.heroLabel.textContent = "날짜 차이";
        if (!val(el.diffStart) || !val(el.diffEnd)) {
          verdict("plain", "시작일과 종료일을 입력해 주세요", "두 날짜를 입력하면 그 사이의 일수와 주를 계산합니다.");
          el.heroValue.textContent = "–"; el.heroUnit.textContent = "일"; el.heroSub.textContent = "날짜를 고르면 차이가 표시됩니다.";
          setStats("일", "–", "주", "–", "남은 일", "–", "방향", "–");
          return;
        }
        var f = FC.dateDiff(val(el.diffStart), val(el.diffEnd));
        if (!f) {
          verdict("bad", "시작일과 종료일을 입력해 주세요", "두 날짜를 모두 입력하면 차이를 계산합니다.");
          el.heroValue.textContent = "0"; el.heroUnit.textContent = "일"; el.heroSub.textContent = "";
          setStats("일", "0일", "주", "0주", "남은 일", "0일", "방향", "-");
          return;
        }
        el.heroValue.textContent = CalcHub.formatWon(f.absDays);
        el.heroUnit.textContent = "일";
        el.heroSub.textContent = f.sign >= 0
          ? f.startDate + "(" + f.startWeekday + ") → " + f.endDate + "(" + f.endWeekday + ")"
          : f.startDate + "(" + f.startWeekday + ") ← " + f.endDate + "(" + f.endWeekday + ") (종료일이 앞)";
        verdict("good", f.absDays + "일 차이" + (f.sign < 0 ? " (종료일이 시작일보다 " + f.absDays + "일 앞)" : ""),
          f.weeks + "주 " + f.remDays + "일 · 시작일 " + f.startWeekday + "요일 · 종료일 " + f.endWeekday + "요일");
        setStats("일", f.absDays + "일", "주", f.weeks + "주", "남은 일", f.remDays + "일", "방향", f.sign < 0 ? "역방향" : "정방향");
        row("시작일", f.startDate + " (" + f.startWeekday + ")");
        row("종료일", f.endDate + " (" + f.endWeekday + ")");
        row("차이", f.days + "일 (" + f.weeks + "주 " + f.remDays + "일)");
      } else {
        el.sectionBadge.textContent = "영업일";
        if (!val(el.bizStart) || !val(el.bizN)) {
          verdict("plain", "기준일과 영업일 수를 입력해 주세요", "기준일과 영업일 수(예: 5)를 입력하면 그만큼 뒤의 영업일 날짜를 계산합니다.");
          el.heroLabel.textContent = "영업일 계산";
          el.heroValue.textContent = "–"; el.heroUnit.textContent = ""; el.heroSub.textContent = "날짜와 영업일 수를 입력하면 결과가 표시됩니다.";
          setStats("결과 요일", "–", "사이 영업일", "–", "사이 총일", "–", "기준일", "–");
          return;
        }
        var nRaw = el.bizN ? Number(el.bizN.value) : 0;
        var n = isFinite(nRaw) ? Math.round(nRaw) : 0;
        var a = FC.addBusinessDays(val(el.bizStart), n);
        var b = FC.businessDaysBetween(val(el.bizStart), val(el.bizEnd));
        el.heroLabel.textContent = "영업일 " + (n >= 0 ? n + "일 뒤" : Math.abs(n) + "일 전") + " 날짜";
        if (!a) {
          verdict("bad", "기준일과 영업일 수를 확인해 주세요", "영업일 수는 -3650~3650 사이로 입력하세요.");
          el.heroValue.textContent = "0"; el.heroUnit.textContent = ""; el.heroSub.textContent = "";
          setStats("결과 요일", "-", "사이 영업일", "-", "사이 총일", "-", "기준일", "-");
          return;
        }
        el.heroValue.textContent = a.date;
        el.heroUnit.textContent = "(" + a.weekday + ")";
        el.heroSub.textContent = "토·일요일 제외 · 법정공휴일 미반영" + (b ? " · " + val(el.bizStart) + "~" + val(el.bizEnd) + " 사이 영업일 " + b.absDays + "일" : "");
        verdict("good", a.date + " (" + a.weekday + ")",
          (n >= 0 ? "기준일 다음날부터 " + n + "번째 영업일" : "기준일 전날부터 " + Math.abs(n) + "번째 영업일") +
          (b ? " · 두 날짜 사이 영업일 " + b.absDays + "일(총 " + b.totalDays + "일)" : ""));
        setStats("결과 요일", a.weekday + "요일", "사이 영업일", b ? b.absDays + "일" : "-", "사이 총일", b ? b.totalDays + "일" : "-", "기준일", val(el.bizStart));
        row("기준일", val(el.bizStart));
        row("영업일 " + n + "일 후", a.date + " (" + a.weekday + ")");
        if (b) row(val(el.bizStart) + " ~ " + val(el.bizEnd) + " 영업일", b.absDays + "일 (총 " + b.totalDays + "일, " + b.startWeekday + "~" + b.endWeekday + ")");
        row("안내", "토·일요일만 제외 · 공휴일 미반영");
      }
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (el.resetBtn) el.resetBtn.addEventListener("click", function () { form.reset(); render(); });
    render();
  });
})();
