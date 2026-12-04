"use strict";

const STORAGE_KEY = "ziya-quant-demo-v1";
const TOTAL_VALUE = 24860;
const assetColors = ["#236353", "#ee765d", "#d9a94f", "#6d91aa", "#b9c1b3"];
const defaultAssets = [
  { id: "world", symbol: "WORLD", name: "全球股票 ETF", kind: "股票", weight: 42, day: 0.52, month: 2.1, role: "长期增长", description: "一篮子全球公司" },
  { id: "us", symbol: "USA", name: "美国股票 ETF", kind: "股票", weight: 18, day: -0.74, month: 1.4, role: "增长补充", description: "偏向美国大公司" },
  { id: "bond", symbol: "BOND", name: "欧元区债券 ETF", kind: "债券", weight: 18, day: 0.16, month: 0.7, role: "降低波动", description: "一篮子政府与公司债" },
  { id: "gold", symbol: "GOLD", name: "黄金", kind: "实物资产", weight: 12, day: 1.08, month: 2.9, role: "分散风险", description: "与公司盈利关系较弱" },
  { id: "cash", symbol: "CASH", name: "现金", kind: "现金", weight: 10, day: 0, month: 0.1, role: "缓冲与备用", description: "几乎不随市场摇晃" }
];
const terms = [
  { title: "收益率", en: "RETURN", plain: "钱相对于原来增加或减少了多少。", detail: "计算方式是（现在价值 − 原来价值）÷ 原来价值。€100 变成 €105，收益率为 5%；变成 €95，则为 −5%。" },
  { title: "风险", en: "RISK", plain: "事情偏离你预期、让你无法按计划用钱的可能性。", detail: "金融中没有唯一的风险数字。价格波动、永久损失、流动性不足、货币贬值和集中持仓都属于不同风险。" },
  { title: "回撤", en: "DRAWDOWN", plain: "从最近爬到的山顶，往下走了多远。", detail: "从某个历史最高价值到后来低点的跌幅。€120 跌到 €90，是 −25% 的回撤。它用来描述持有过程中可能感受到的痛苦。" },
  { title: "波动率", en: "VOLATILITY", plain: "价格平时摇晃得有多厉害。", detail: "通常根据一段时间内收益率的分散程度计算。波动率高不保证会亏，但意味着短期结果更难预测、持有体验更颠簸。" },
  { title: "ETF", en: "EXCHANGE-TRADED FUND", plain: "把许多资产装进一个篮子，再让你一次买下这个篮子。", detail: "ETF 是可以像股票一样交易的基金。它可能持有数百家公司、债券、商品或其他资产；具体风险取决于篮子里装了什么。" },
  { title: "资产配置", en: "ASSET ALLOCATION", plain: "决定钱分别放在股票、债券、黄金和现金等地方。", detail: "资产配置关注各类资产的比例。它的目的不是猜中下一只热门股票，而是让整体组合与使用资金的时间、目标和承受能力相匹配。" },
  { title: "组合总值", en: "PORTFOLIO VALUE", plain: "把账户里所有资产按当前价值加在一起。", detail: "通常等于每项资产的数量乘以当前价格后求和，再加现金。这里显示的是虚构的演示总值。" },
  { title: "基准", en: "BENCHMARK", plain: "一把用来比较的尺子。", detail: "例如用一个简单的全球股票 ETF，比较复杂策略是否真的带来额外价值。基准应当与策略承担的风险和投资范围大致可比。" },
  { title: "仓位", en: "POSITION / WEIGHT", plain: "某项资产占你全部资金的比例。", detail: "一项资产价值除以组合总值就是它的仓位比例。仓位越大，它的涨跌对整个组合影响通常越大。" },
  { title: "分散", en: "DIVERSIFICATION", plain: "不要把所有鸡蛋放在同一个篮子里。", detail: "持有驱动因素不同的资产，可以减少单一公司、行业或地区出问题时的影响。但危机中资产之间的关系可能改变，所以分散不能消除所有风险。" },
  { title: "再平衡", en: "REBALANCING", plain: "定期把已经偏离计划的比例拨回原位。", detail: "如果计划股票占 50%，上涨后变成 60%，再平衡会卖出或少买一部分股票，使比例回到目标。它是风险控制，不保证提高收益。" },
  { title: "量化信号", en: "QUANT SIGNAL", plain: "把一个投资想法压缩成可以重复计算的数字。", detail: "例如过去十二个月的涨幅可以作为趋势信号。信号提供排序或倾向，不是对未来的保证，必须经过样本外检验和成本检验。" }
];
const series = {
  "1M": { labels: ["8/14", "8/19", "8/24", "8/29", "9/3", "9/8", "9/14"], portfolio: [100, 100.4, 99.8, 100.9, 101.5, 101.1, 101.7], benchmark: [100, 100.2, 99.6, 100.5, 101, 100.6, 101.2] },
  "3M": { labels: ["6/14", "6/29", "7/14", "7/29", "8/14", "8/29", "9/14"], portfolio: [100, 101.5, 100.8, 103.1, 102.6, 105, 104.4], benchmark: [100, 100.8, 100.2, 102, 102.9, 103.5, 103.8] },
  "1Y": { labels: ["9月", "11月", "1月", "3月", "5月", "7月", "9月"], portfolio: [100, 104, 102, 108, 105, 111, 113], benchmark: [100, 103, 101, 106, 104, 109, 111] }
};

function cloneDefaults() { return defaultAssets.map(asset => ({ ...asset })); }
function loadAssets() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(stored) || stored.length !== defaultAssets.length) return cloneDefaults();
    return defaultAssets.map(asset => ({ ...asset, weight: Number(stored.find(item => item.id === asset.id)?.weight ?? asset.weight) }));
  } catch (_) { return cloneDefaults(); }
}

let assets = loadAssets();
let selectedPeriod = "3M";
const money = value => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value).replace(/\s/g, "\u202f");
const signed = value => `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}%`;
const weighted = key => assets.reduce((sum, asset) => sum + asset.weight * asset[key] / 100, 0);

function updateAll() {
  const day = weighted("day");
  const month = weighted("month");
  const dayEuro = TOTAL_VALUE * day / 100;
  const monthEuro = TOTAL_VALUE * month / 100;
  const equity = assets.filter(a => a.kind === "股票").reduce((s, a) => s + a.weight, 0);
  document.querySelector("#total-value").textContent = money(TOTAL_VALUE);
  const dailyChange = document.querySelector("#daily-change");
  dailyChange.innerHTML = `${dayEuro >= 0 ? "+" : "−"}${money(Math.abs(dayEuro))} <span>今天 · ${signed(day)}</span>`;
  dailyChange.className = `metric-change ${day >= 0 ? "positive" : "negative"}`;
  document.querySelector("#month-return").textContent = signed(month);
  document.querySelector("#month-return").style.color = month >= 0 ? "var(--forest)" : "var(--coral)";
  const monthEuroEl = document.querySelector("#month-euro");
  monthEuroEl.innerHTML = `约 ${monthEuro >= 0 ? "+" : "−"}${money(Math.abs(monthEuro))} <span>本月</span>`;
  monthEuroEl.className = `metric-change ${month >= 0 ? "positive" : "negative"}`;
  document.querySelector("#asset-count").textContent = assets.filter(a => a.weight > 0).length;
  document.querySelector("#equity-share").textContent = `${equity}%`;
  document.querySelector("#defensive-share").textContent = `${100 - equity}%`;
  document.querySelector("#weight-total").textContent = `${assets.reduce((s, a) => s + a.weight, 0)}%`;
  document.querySelector("#donut-center").textContent = `${equity}%`;
  renderAllocation(); renderHoldings(); renderAlerts(); updateBrief(day, equity);
}

function renderAllocation() {
  let cursor = 0;
  const stops = assets.map((asset, index) => { const start = cursor; cursor += asset.weight; return `${assetColors[index]} ${start}% ${cursor}%`; });
  document.querySelector("#allocation-donut").style.background = `conic-gradient(${stops.join(",")})`;
  document.querySelector("#allocation-list").innerHTML = assets.map((asset, i) => `<li><i style="background:${assetColors[i]}"></i><span>${asset.name}</span><strong>${asset.weight}%</strong></li>`).join("");
}
function renderHoldings() {
  document.querySelector("#holdings-body").innerHTML = assets.map((asset, i) => `<tr><td><div class="asset-name"><i style="background:${assetColors[i]}">${asset.symbol.slice(0, 2)}</i><span><strong>${asset.name}</strong><small>${asset.symbol}</small></span></div></td><td>${asset.description}</td><td><strong>${asset.weight}%</strong></td><td>${money(TOTAL_VALUE * asset.weight / 100)}</td><td class="${asset.day >= 0 ? "positive" : "negative"}">${signed(asset.day)}</td><td class="${asset.month >= 0 ? "positive" : "negative"}">${signed(asset.month)}</td><td><span class="role-pill">${asset.role}</span></td></tr>`).join("");
}
function getAlerts() {
  const alerts = [];
  const largest = [...assets].sort((a, b) => b.weight - a.weight)[0];
  const equity = assets.filter(a => a.kind === "股票").reduce((s, a) => s + a.weight, 0);
  const mover = [...assets].sort((a, b) => Math.abs(b.day) - Math.abs(a.day))[0];
  if (largest.weight > 45) alerts.push({ warning: true, icon: "!", title: "单项资产比较集中", text: `${largest.name}占 ${largest.weight}%，超过演示警戒线 45%。` });
  else alerts.push({ icon: "✓", title: "没有单项资产过度集中", text: `目前最大一项是${largest.name}，占 ${largest.weight}%。` });
  if (equity > 70) alerts.push({ warning: true, icon: "↗", title: "股票比例较高", text: `股票类合计 ${equity}%，组合可能更容易随股市摇晃。` });
  if (Math.abs(mover.day) > 2) alerts.push({ warning: true, icon: "≈", title: "出现明显的单日变化", text: `${mover.name}今天变化 ${signed(mover.day)}，值得检查原因。` });
  else alerts.push({ icon: "○", title: "没有异常的单日变化", text: `变化最大的是${mover.name}（${signed(mover.day)}），仍低于 ±2% 观察线。` });
  return alerts;
}
function renderAlerts() {
  const alerts = getAlerts();
  const warnings = alerts.filter(a => a.warning).length;
  const badge = document.querySelector("#alert-count");
  badge.textContent = warnings ? `${warnings} 项提醒` : "状态正常";
  badge.style.background = warnings ? "rgba(238,118,93,.13)" : "rgba(35,99,83,.1)";
  badge.style.color = warnings ? "#b64f3b" : "var(--green)";
  document.querySelector("#alert-list").innerHTML = alerts.map(a => `<div class="alert-item ${a.warning ? "warning" : ""}"><span class="alert-icon">${a.icon}</span><div><h3>${a.title}</h3><p>${a.text}</p></div></div>`).join("");
}
function updateBrief(day, equity) {
  const warnings = getAlerts().filter(a => a.warning).length;
  const safeShare = assets.filter(a => ["债券", "现金"].includes(a.kind)).reduce((s, a) => s + a.weight, 0);
  if (warnings) {
    document.querySelector("#brief-title").textContent = "组合出现需要留意的集中风险。";
    document.querySelector("#brief-text").textContent = `股票类目前占 ${equity}%；今天组合模拟变化为 ${signed(day)}。提醒只是请你检查配置是否仍符合原计划，并不等于应该立刻卖出。`;
    document.querySelector(".brief-action").innerHTML = `<span aria-hidden="true">!</span><strong>今日建议：检查原计划</strong><small>先理解提醒原因，不根据单日涨跌冲动交易。</small>`;
  } else {
    document.querySelector("#brief-title").textContent = "组合小幅波动，风险仍在正常范围。";
    document.querySelector("#brief-text").textContent = `今天的模拟变化为 ${signed(day)}。债券和现金合计占 ${safeShare}%，降低了股票波动对整体的影响。目前没有触发需要行动的规则。`;
    document.querySelector(".brief-action").innerHTML = `<span aria-hidden="true">✓</span><strong>今日建议：无需操作</strong><small>保持原有配置，继续观察。</small>`;
  }
}

function renderChart(period = selectedPeriod) {
  selectedPeriod = period;
  const data = series[period], svg = document.querySelector("#line-chart");
  const W = 720, H = 280, left = 42, right = 18, top = 18, bottom = 34;
  const all = [...data.portfolio, ...data.benchmark], min = Math.floor(Math.min(...all) - 1), max = Math.ceil(Math.max(...all) + 1);
  const x = i => left + i * (W - left - right) / (data.labels.length - 1);
  const y = v => top + (max - v) * (H - top - bottom) / (max - min);
  const path = values => values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${path(data.portfolio)} L${x(data.portfolio.length - 1)},${H - bottom} L${x(0)},${H - bottom} Z`;
  let grid = "";
  for (let i = 0; i <= 4; i++) { const v = min + (max - min) * i / 4, yy = y(v); grid += `<line class="grid-line" x1="${left}" x2="${W-right}" y1="${yy}" y2="${yy}"/><text class="axis-label" x="2" y="${yy+3}">${v.toFixed(0)}</text>`; }
  const labels = data.labels.map((label, i) => `<text class="axis-label" text-anchor="middle" x="${x(i)}" y="${H-9}">${label}</text>`).join("");
  svg.innerHTML = `<defs><linearGradient id="area-gradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#236353"/><stop offset="1" stop-color="#236353" stop-opacity="0"/></linearGradient></defs>${grid}${labels}<path class="area-fill" d="${area}"/><path class="benchmark-line" d="${path(data.benchmark)}"/><path class="portfolio-line" d="${path(data.portfolio)}"/><circle class="chart-endpoint" cx="${x(data.portfolio.length-1)}" cy="${y(data.portfolio.at(-1))}" r="5"/>`;
}
function renderTerms(filter = "") {
  const query = filter.trim().toLowerCase();
  const shown = terms.filter(term => `${term.title}${term.en}${term.plain}${term.detail}`.toLowerCase().includes(query));
  document.querySelector("#term-grid").innerHTML = shown.map(term => `<article class="term-card"><span class="term-en">${term.en}</span><h2>${term.title}</h2><p class="term-analogy">${term.plain}</p><p class="term-formal">${term.detail}</p></article>`).join("");
  document.querySelector("#empty-search").hidden = shown.length > 0;
}
function showView(name) {
  document.querySelectorAll("[data-view-panel]").forEach(panel => { panel.hidden = panel.dataset.viewPanel !== name; panel.classList.toggle("active", panel.dataset.viewPanel === name); });
  document.querySelectorAll(".nav-item").forEach(button => { const active = button.dataset.view === name; button.classList.toggle("active", active); active ? button.setAttribute("aria-current", "page") : button.removeAttribute("aria-current"); });
  document.body.classList.remove("menu-open"); document.querySelector(".menu-button").setAttribute("aria-expanded", "false"); window.scrollTo({ top: 0, behavior: "smooth" });
}
function openTerm(title) {
  const term = terms.find(item => item.title === title) || terms.find(item => item.title.includes(title));
  if (!term) return;
  document.querySelector("#dialog-term-title").textContent = term.title;
  document.querySelector("#dialog-term-plain").textContent = term.plain;
  document.querySelector("#dialog-term-detail").textContent = term.detail;
  document.querySelector("#term-dialog").showModal();
}
function openEditor() {
  document.querySelector("#weight-editor").innerHTML = assets.map(asset => `<div class="weight-row"><label for="weight-${asset.id}">${asset.name}<small>${asset.kind}</small></label><input id="weight-${asset.id}" type="range" min="0" max="70" step="1" value="${asset.weight}" data-asset="${asset.id}"><output class="weight-output" for="weight-${asset.id}">${asset.weight}%</output></div>`).join("");
  document.querySelector("#editor-error").textContent = ""; updateEditorTotal(); document.querySelector("#portfolio-dialog").showModal();
}
function updateEditorTotal() {
  const inputs = [...document.querySelectorAll("#weight-editor input")];
  const total = inputs.reduce((sum, input) => sum + Number(input.value), 0);
  const output = document.querySelector("#editor-total"); output.textContent = `${total}%`; output.style.color = total === 100 ? "var(--green)" : "var(--coral)";
  inputs.forEach(input => { input.nextElementSibling.textContent = `${input.value}%`; }); return total;
}
function savePortfolio(event) {
  event.preventDefault();
  if (updateEditorTotal() !== 100) { document.querySelector("#editor-error").textContent = "比例合计必须正好是 100%。请继续调整。"; return; }
  document.querySelectorAll("#weight-editor input").forEach(input => { assets.find(item => item.id === input.dataset.asset).weight = Number(input.value); });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(assets.map(({ id, weight }) => ({ id, weight }))));
  document.querySelector("#portfolio-dialog").close(); updateAll();
  const toast = document.querySelector("#toast"); toast.classList.add("show"); setTimeout(() => toast.classList.remove("show"), 2200);
}

document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelector(".menu-button").addEventListener("click", event => { const open = document.body.classList.toggle("menu-open"); event.currentTarget.setAttribute("aria-expanded", String(open)); });
document.querySelectorAll("#open-editor-overview, #open-editor-allocation, #open-editor-portfolio").forEach(button => button.addEventListener("click", openEditor));
document.querySelector("#weight-editor").addEventListener("input", updateEditorTotal);
document.querySelector("#save-portfolio").addEventListener("click", savePortfolio);
document.querySelectorAll(".term-button").forEach(button => button.addEventListener("click", () => openTerm(button.dataset.term)));
document.querySelector("#close-term").addEventListener("click", () => document.querySelector("#term-dialog").close());
document.querySelector("[data-jump-term]").addEventListener("click", event => { showView("learn"); document.querySelector("#term-search").value = event.currentTarget.dataset.jumpTerm; renderTerms(event.currentTarget.dataset.jumpTerm); });
document.querySelector("#term-search").addEventListener("input", event => renderTerms(event.target.value));
document.querySelectorAll(".period-switch button").forEach(button => button.addEventListener("click", () => { document.querySelectorAll(".period-switch button").forEach(b => b.classList.remove("active")); button.classList.add("active"); renderChart(button.dataset.period); }));
document.querySelector("#explain-toggle").addEventListener("click", event => { const hidden = document.body.classList.toggle("hide-explanations"); event.currentTarget.classList.toggle("active", !hidden); event.currentTarget.setAttribute("aria-pressed", String(!hidden)); });

document.querySelector("#date-line").textContent = new Intl.DateTimeFormat("zh-CN", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Paris" }).format(new Date());
renderTerms(); renderChart(); updateAll();
