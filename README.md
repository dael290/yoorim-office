# 유림 오피스 · Yoorim Office

다니엘 님의 채널·3대 목표·12월 일정·연구 메모를 한 화면에서 보는 모바일 대시보드(PWA).
하단 탭은 **🏠 홈 · 📅 일정 · ✅ 체크 · 📚 연구** 4개.

- 📚 연구 탭 = `studies` 배열(채널별 `learned` 공부한 것 / `apply` 적용할 것) + `study_meta`(기준일·부제)

- 라이브: https://dael290.github.io/yoorim-office/
- 홈 화면 추가: Safari 공유 → 홈 화면에 추가 / Chrome → 앱 설치

## 잠금 (PIN 6자리)

접속하면 연분홍 `ㄴ` 잠금 화면이 먼저 뜨고, PIN `970722`를 넣으면 화면이 열립니다.
한 번 열면 이 기기(localStorage)에 기억해서 다음부터는 바로 열리고, 상단 `🔒` 버튼을 누르면 다시 잠깁니다.

## 데이터 갱신

평문은 저장소에 올리지 않습니다.

1. `data_plain.json` 수정 (`.gitignore`에 등록됨 — 커밋 금지)
2. `python3 encrypt.py` → `data.enc.json` 재생성 (PBKDF2-HMAC-SHA256 10만 회 → AES-GCM-256)
3. `data.enc.json` 만 커밋·푸시

복호화는 브라우저 Web Crypto API(`crypto.subtle`)가 PIN으로 수행합니다.

## 파일

- `index.html` — 잠금 화면 + 대시보드(홈·일정·체크·연구 4탭)
- `data.enc.json` — 암호화된 데이터 (`{salt, iv, ct}`)
- `encrypt.py` — 암호화 도구 (`--decrypt`로 검증)
- `sw.js` / `manifest.json` / `icon-512.png` — PWA 오프라인·아이콘

## 🤝 4F 협업실 (유림 ↔ 똑똑이/뮤즈)

5층 아이소메트릭 오피스로 개편됐고, 4층은 유림과 똑똑이(메타 뮤즈)가 대화·할 일을 나누는 방이다.
백엔드는 `collab_apps_script.gs`(Google Apps Script + Sheets)이고 설계는 [COLLAB.md](COLLAB.md) 에 정리돼 있다.
