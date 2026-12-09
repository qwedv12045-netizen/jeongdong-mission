// 아이들 폰: 진행 상황과 위치를 Firebase에 보냅니다.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

let db = null;
try { if (firebaseConfig.projectId) db = getFirestore(initializeApp(firebaseConfig)); } catch (e) { console.warn(e); }

const bar = document.getElementById("geo");
let state = null, watchId = null, last = 0, lastPos = null;

function setBar(cls, text, btn) {
  if (!bar) return;
  bar.className = "geo " + cls;
  bar.innerHTML = "";
  const s = document.createElement("span"); s.textContent = text; bar.appendChild(s);
  if (btn) { const b = document.createElement("button"); b.type = "button"; b.textContent = btn; b.onclick = startGeo; bar.appendChild(b); }
}

async function push(extra) {
  if (!db || !state || !state.team) return;
  try {
    await setDoc(doc(db, "teams", state.team), { ...state.payload, ...extra, updatedAt: serverTimestamp() }, { merge: true });
  } catch (e) { console.warn("sync fail", e); }
}

function startGeo() {
  if (!("geolocation" in navigator)) { setBar("off", "이 폰은 위치를 보낼 수 없어요", null); return; }
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  setBar("wait", "위치 확인 중…", null);
  watchId = navigator.geolocation.watchPosition(p => {
    lastPos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) };
    setBar("on", "📍 위치 공유 중 · 이 화면을 켜 두세요", null);
    const now = Date.now();
    if (now - last > 15000) { last = now; push({ pos: lastPos, posAt: now }); }
  }, err => {
    setBar("off", err.code === 1 ? "위치 허용이 꺼져 있어요" : "위치를 못 찾았어요", "다시 켜기");
  }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
}

window.addEventListener("jd-progress", e => {
  state = e.detail;
  push({});
  if (state.team && watchId === null) setBar("off", "선생님이 우리 조 위치를 볼 수 있게 해 주세요", "위치 켜기");
});
// 화면이 다시 켜지면 바로 위치를 한 번 더 보냅니다.
document.addEventListener("visibilitychange", () => { if (!document.hidden && lastPos) { last = 0; } });
if (window.__jd) window.dispatchEvent(new CustomEvent("jd-progress", { detail: window.__jd }));
if (!db) setBar("off", "현황판 연결 전 (설정 필요)", null);
