/* 行き先の天気予報（欄の data-lat・data-lon・data-tz で場所を決める。無ければモルディブのマレ周辺）。データ：MET Norway Locationforecast（CC BY 4.0・鍵なし・無料・広告のあるサイトでも可）。
   決まり：同じ人の画面では期限（最低1時間）まで取り直さない／座標は小数2桁／欄が見えてから読む。取れないときは季節の案内だけにする */
(function () {
  var box = document.getElementById('weather'); if (!box) return;
  var LAT = box.dataset.lat || '4.18', LON = box.dataset.lon || '73.51', HOUR = 36e5, TZ = +(box.dataset.tz || 5) * HOUR;
  var URL_ = 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + LAT + '&lon=' + LON, KEY = 'cg-weather-' + LAT + ',' + LON;
  var WD = ['日', '月', '火', '水', '木', '金', '土'];
  function look(code) {
    code = String(code || '').replace(/_(day|night|polartwilight)$/, '');
    if (/thunder/.test(code)) return ['⛈️', '雷雨'];
    if (/heavyrain/.test(code)) return ['🌧️', '強い雨'];
    if (/showers/.test(code)) return ['🌦️', 'にわか雨'];
    if (/rain|sleet|snow/.test(code)) return ['🌧️', '雨'];
    return { clearsky: ['☀️', '晴れ'], fair: ['🌤️', 'おおむね晴れ'], partlycloudy: ['⛅', '晴れ時々くもり'], cloudy: ['☁️', 'くもり'], fog: ['🌫️', '霧'] }[code] || ['・', '—'];
  }
  function days(json) {
    var out = {}, order = [];
    json.properties.timeseries.forEach(function (e) {
      var d = new Date(Date.parse(e.time) + TZ), k = d.toISOString().slice(0, 10), h = d.getUTCHours();
      if (!out[k]) { out[k] = { k: k, t: [], noon: null, gap: 99 }; order.push(k); }
      var t = e.data.instant.details.air_temperature; if (typeof t === 'number') out[k].t.push(t);
      var n = e.data.next_6_hours; // 現地の昼（11〜17時）にいちばん近い6時間の空
      if (n && Math.abs(h - 11) < out[k].gap) { out[k].gap = Math.abs(h - 11); out[k].noon = n.summary.symbol_code; }
    });
    return order.map(function (k) { return out[k]; }).filter(function (d) { return d.noon && d.gap <= 4 && d.t.length >= 3; }).slice(0, 7);
  }
  function show(json) {
    var ds = days(json); if (!ds.length) throw new Error('no days');
    var row = document.createElement('div'); row.className = 'wx-row';
    ds.forEach(function (d) {
      var l = look(d.noon), dt = new Date(d.k + 'T00:00:00Z'), c = document.createElement('div'); c.className = 'wx-day';
      [['wx-date', (dt.getUTCMonth() + 1) + '/' + dt.getUTCDate() + '（' + WD[dt.getUTCDay()] + '）'], ['wx-icon', l[0]], ['wx-name', l[1]],
       ['wx-temp', Math.round(Math.max.apply(null, d.t)) + '℃ / ' + Math.round(Math.min.apply(null, d.t)) + '℃']].forEach(function (p) {
        var s = document.createElement('div'); s.className = p[0]; s.textContent = p[1]; if (p[0] === 'wx-icon') s.setAttribute('aria-hidden', 'true'); c.appendChild(s);
      });
      row.appendChild(c);
    });
    var b = box.querySelector('.wx-body'); b.textContent = ''; b.appendChild(row);
    var up = new Date(Date.parse(json.properties.meta.updated_at) + 9 * HOUR);
    box.querySelector('.wx-up').textContent = '予報の更新：' + (up.getUTCMonth() + 1) + '/' + up.getUTCDate() + ' ' + up.getUTCHours() + '時ごろ（日本時間）。';
  }
  function fail() { box.querySelector('.wx-body').textContent = 'いまは予報を読み込めませんでした。出発の前に、最新の予報を確かめてください。'; }
  function load() {
    try { var c = JSON.parse(localStorage.getItem(KEY)); if (c && c.until > Date.now()) { show(c.json); return; } } catch (e) { /* 保存が使えない・壊れているときは取り直す */ }
    fetch(URL_).then(function (r) { if (!r.ok) throw new Error(r.status);
      var until = Math.max(Date.parse(r.headers.get('expires')) || 0, Date.now() + HOUR);
      return r.json().then(function (j) { show(j); try { localStorage.setItem(KEY, JSON.stringify({ until: until, json: j })); } catch (e) { /* 保存できなくても表示はする */ } });
    }).catch(fail);
  }
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '200px' }); io.observe(box); } else load();
})();
