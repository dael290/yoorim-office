/**
 * 유림 오피스 · 협업 API (유림 ↔ 똑똑이(뮤즈) ↔ 다니엘)
 *
 * 배포: 배포 > 새 배포 > 유형 '웹 앱'
 *       · 다음 사용자로 실행 = 나
 *       · 액세스 권한 = 모든 사용자
 *       → 나온 /exec 주소 뒤에 ?action=init&key=<COLLAB_KEY> 를 한 번 열면 키 등록
 * 저장: 이 스크립트가 만드는 스프레드시트 「유림 오피스 협업 DB」 (messages / tasks)
 * 인증: 요청 파라미터 key 가 스크립트 속성 KEY 와 같아야 응답.
 *       에이전트(똑똑이·뮤즈·기타)는 KEY 대신 AGENT_TOKEN 을 key 로 넘겨도 된다.
 *       AGENT_TOKEN 등록: ?action=initAgent&key=KEY&token=AGENT_TOKEN (KEY 필요, 1회)
 *       ※ Apps Script 는 요청 헤더를 읽을 수 없어 토큰은 쿼리 파라미터로만 받는다
 *
 * use: GET <exec>?action=ping&key=KEY
 *      GET <exec>?action=list&key=KEY
 *      GET <exec>?action=post&key=KEY&data=<encodeURIComponent(JSON)>
 *      GET <exec>?action=del&key=KEY&id=<메시지 id>
 *          JSON = {type:'message', id, author, text, tag, at}
 *               | {type:'task', id, title, owner, status, note, updated}
 *      JSONP 폴백: &callback=함수명  → 함수명({...})
 */
var MH = ['id', 'author', 'text', 'tag', 'at'];
var TH = ['id', 'title', 'owner', 'status', 'note', 'updated'];

function doGet(e) { return H_(e); }
function doPost(e) { return H_(e); }

function H_(e) {
  var p = (e && e.parameter) || {};
  var b = null;
  if (e && e.postData && e.postData.contents) {
    try { b = JSON.parse(e.postData.contents); } catch (x) {}
  }
  var P = PropertiesService.getScriptProperties();
  var sk = P.getProperty('KEY');
  var ag = P.getProperty('AGENT_TOKEN');
  var k = p.key || (b && b.key) || '';
  var okKey = !!k && (k === sk || (!!ag && k === ag));
  var r;
  try {
    if (!sk && p.action === 'init') {
      if (!k || k.length < 12) r = { ok: false, error: 'key_too_short' };
      else { P.setProperty('KEY', k); r = { ok: true, init: true }; }
    } else if (p.action === 'initAgent') {
      if (k !== sk) r = { ok: false, error: 'bad_key' };
      else if (!p.token || ('' + p.token).length < 16) r = { ok: false, error: 'token_too_short' };
      else { P.setProperty('AGENT_TOKEN', '' + p.token); r = { ok: true, agent: true }; }
    } else if (!okKey) {
      r = { ok: false, error: 'bad_key' };
    } else {
      var a = p.action || (b && b.action) || 'list';
      if (a === 'ping') r = { ok: true, now: new Date().toISOString() };
      else if (a === 'list') r = L_();
      else if (a === 'post') r = W_(p.data ? J_(p.data) : b);
      else if (a === 'del') r = D_(p.id ? ('' + p.id) : '');
      else r = { ok: false, error: 'bad_action' };
    }
  } catch (x) {
    r = { ok: false, error: String((x && x.message) || x) };
  }
  return O_(r, e);
}

function O_(o, e) {
  var j = JSON.stringify(o);
  var c = e && e.parameter && e.parameter.callback;
  if (c && /^[A-Za-z_$][\w$]{0,60}$/.test(c)) {
    return ContentService.createTextOutput(c + '(' + j + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(j).setMimeType(ContentService.MimeType.JSON);
}

function J_(s) {
  if (s && typeof s === 'object') return s;
  try { return JSON.parse(s); } catch (x) { return null; }
}

function B_() {
  var P = PropertiesService.getScriptProperties();
  var id = P.getProperty('SHEET_ID');
  var ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (x) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('유림 오피스 협업 DB');
    P.setProperty('SHEET_ID', ss.getId());
  }
  var defs = [['messages', MH], ['tasks', TH]];
  for (var i = 0; i < defs.length; i++) {
    if (!ss.getSheetByName(defs[i][0])) {
      var sh = ss.insertSheet(defs[i][0]);
      sh.appendRow(defs[i][1]);
    }
  }
  var ex = ss.getSheetByName('시트1') || ss.getSheetByName('Sheet1');
  if (ex && ss.getSheets().length > 2) ss.deleteSheet(ex);
  return ss;
}

function R_(sh) {
  var v = sh.getDataRange().getValues();
  if (v.length < 2) return [];
  var h = v[0], out = [];
  for (var i = 1; i < v.length; i++) {
    var o = {};
    for (var j = 0; j < h.length; j++) {
      o[String(h[j])] = (v[i][j] instanceof Date) ? v[i][j].toISOString() : v[i][j];
    }
    if (o.id) out.push(o);
  }
  return out;
}

function L_() {
  var ss = B_();
  var m = R_(ss.getSheetByName('messages')).map(function (x) {
    return { id: '' + x.id, author: '' + (x.author || ''), text: '' + (x.text || ''),
             tag: '' + (x.tag || ''), at: '' + (x.at || '') };
  });
  var t = R_(ss.getSheetByName('tasks')).map(function (x) {
    return { id: '' + x.id, title: '' + (x.title || ''), owner: '' + (x.owner || ''),
             status: '' + (x.status || '대기'), note: '' + (x.note || ''), updated: '' + (x.updated || '') };
  });
  if (m.length > 3000) m = m.slice(m.length - 3000);
  return { ok: true, messages: m, tasks: t, count: m.length, now: new Date().toISOString() };
}

function W_(d) {
  if (!d || !d.type) return { ok: false, error: 'bad_payload' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = B_();
    if (d.type === 'message') return M_(ss, d);
    if (d.type === 'task') return T_(ss, d);
    return { ok: false, error: 'bad_type' };
  } finally {
    lock.releaseLock();
  }
}

function M_(ss, d) {
  var sh = ss.getSheetByName('messages');
  var text = ('' + (d.text || '')).slice(0, 4000);
  if (!text) return { ok: false, error: 'empty_text' };
  var id = ('' + (d.id || '')).slice(0, 60) || Utilities.getUuid();
  var rows = R_(sh);
  for (var i = 0; i < rows.length; i++) if ('' + rows[i].id === id) return L_();
  sh.appendRow([id, ('' + (d.author || '유림')).slice(0, 20), text,
                ('' + (d.tag || '')).slice(0, 40), '' + (d.at || new Date().toISOString())]);
  return L_();
}

function T_(ss, d) {
  var sh = ss.getSheetByName('tasks');
  var id = ('' + (d.id || '')).slice(0, 60) || Utilities.getUuid();
  var row = [id, ('' + (d.title || '')).slice(0, 200), ('' + (d.owner || '대기')).slice(0, 20),
             ('' + (d.status || '대기')).slice(0, 20), ('' + (d.note || '')).slice(0, 500),
             '' + (d.updated || new Date().toISOString())];
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if ('' + v[i][0] === id) {
      if (!row[1]) row[1] = v[i][1];
      sh.getRange(i + 1, 1, 1, 6).setValues([row]);
      return L_();
    }
  }
  sh.appendRow(row);
  return L_();
}

/** 메시지 한 줄 지우기 (관리용) */
function D_(id) {
  if (!id) return { ok: false, error: 'bad_id' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = B_();
    var sh = ss.getSheetByName('messages');
    var v = sh.getDataRange().getValues();
    for (var i = 1; i < v.length; i++) {
      if ('' + v[i][0] === id) { sh.deleteRow(i + 1); return L_(); }
    }
    return L_();
  } finally {
    lock.releaseLock();
  }
}
