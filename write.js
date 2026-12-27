/* 홈페이지에서 바로 글쓰기
   글과 파일을 이 홈페이지의 GitHub 저장소에 저장해요. 열쇠(토큰)는 이 파일에 적지 않아요.
   로그인할 때 넣은 열쇠는 그 브라우저에만 보관되고 api.github.com 으로만 보내요. */
(() => {
const 저장소 = "teacher-wisdom0910/my-homepage", 가지 = "main", 글파일 = "posts.js";
const 열쇠이름 = "my-homepage-key";
const 글칸 = { class: "수업", lecture: "강의", learn: "배움", research: "연구" };
const 꼬리표예 = { class: "예: 중1 국어", lecture: "예: 📍 경기도교육청남부연수원", learn: "예: 최아람 선생님께 배움", research: "예: 공동 집필" };
const 파일종류 = ["pdf","hwp","hwpx","doc","docx","ppt","pptx","xls","xlsx","txt","zip","mp3","mp4","jpg","jpeg","png","gif","webp"];
const 최대MB = 30;
const 열쇠만들기 = "https://github.com/settings/personal-access-tokens/new?name=homepage-write&description=homepage&expires_in=365&contents=write";

/* ---------- 열쇠 ---------- */
const 보관 = f => { try { return f(); } catch { return null; } };   // 저장이 막힌 브라우저에서도 멈추지 않게
let 열쇠 = 보관(() => sessionStorage.getItem(열쇠이름) || localStorage.getItem(열쇠이름)) || "";
const 로그아웃 = () => { 열쇠 = ""; 보관(() => sessionStorage.removeItem(열쇠이름)); 보관(() => localStorage.removeItem(열쇠이름)); };

/* ---------- GitHub ---------- */
async function 깃(길, 보낼것, 방법) {
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${저장소}/${길}`, {
      method: 방법 || (보낼것 ? "POST" : "GET"), cache: "no-store",
      headers: { Authorization: `Bearer ${열쇠}`, Accept: 길.startsWith("contents/") ? "application/vnd.github.raw+json" : "application/vnd.github+json" },
      body: 보낼것 && JSON.stringify(보낼것)
    });
  } catch { throw new Error("인터넷 연결을 확인하고 다시 눌러 주세요."); }
  if (r.ok) return 길.startsWith("contents/") ? r.text() : r.json();
  const 오류 = new Error(
    r.status === 401 ? "열쇠가 맞지 않거나 기간이 끝났어요. 새 열쇠를 만들어 다시 로그인해 주세요." :
    r.status === 403 || r.status === 404 ? "이 열쇠로는 저장할 수 없어요. my-homepage 저장소를 골랐는지, Contents 권한이 Read and write 인지 확인해 주세요." :
    `GitHub에 저장하지 못했어요 (오류 ${r.status}). 잠시 뒤 다시 눌러 주세요.`);
  오류.상태 = r.status;
  throw 오류;
}
const 읽기 = 글 => JSON.parse(글.slice(글.indexOf("{", 글.indexOf("window.홈글")), 글.lastIndexOf("}") + 1));
const 올린파일 = 자료 => new Set(JSON.stringify(자료).match(/uploads\/[\w.-]+/g) || []);
async function 최신() {
  const 끝 = (await 깃(`git/ref/heads/${가지}`)).object.sha;
  return { 끝, 원문: await 깃(`contents/${글파일}?ref=${끝}`) };
}
// 항상 GitHub의 최신 글에 바꾸기를 적용하고, 글과 파일을 한 번에 저장해요
async function 저장(설명, 바꾸기, 파일들 = []) {
  const 조각들 = [];
  for (const f of 파일들) 조각들.push({ path: f.길, mode: "100644", type: "blob", sha: (await 깃("git/blobs", { content: await 부호화(f.파일), encoding: "base64" })).sha });
  for (let 번 = 1; ; 번++) {
    const { 끝, 원문 } = await 최신(), 자료 = 읽기(원문), 전 = 올린파일(자료);
    바꾸기(자료);
    const 후 = 올린파일(자료), 버릴것 = [...전].filter(x => !후.has(x)), 나무 = [...조각들];
    if (버릴것.length) {
      const 있는것 = new Set((await 깃(`git/trees/${끝}?recursive=1`)).tree.map(x => x.path));
      버릴것.filter(x => 있는것.has(x)).forEach(path => 나무.push({ path, mode: "100644", type: "blob", sha: null }));
    }
    나무.push({ path: 글파일, mode: "100644", type: "blob", content: 원문.slice(0, 원문.indexOf("window.홈글")) + `window.홈글 = ${JSON.stringify(자료, null, 2)};\n` });
    const 뿌리 = (await 깃(`git/commits/${끝}`)).tree.sha;
    const tree = (await 깃("git/trees", { base_tree: 뿌리, tree: 나무 })).sha;
    const 새것 = (await 깃("git/commits", { message: 설명, tree, parents: [끝] })).sha;
    try { await 깃(`git/refs/heads/${가지}`, { sha: 새것 }, "PATCH"); }
    catch (e) { if ((e.상태 === 422 || e.상태 === 409) && 번 < 4) continue; throw e; }   // 그 사이 다른 저장이 있었으면 최신 글로 다시
    Object.assign(내용, 자료);
    return;
  }
}
const 부호화 = 파일 => new Promise((좋음, 나쁨) => {
  const r = new FileReader();
  r.onload = () => 좋음(r.result.slice(r.result.indexOf(",") + 1));
  r.onerror = () => 나쁨(new Error("파일을 읽지 못했어요. 파일을 다시 골라 주세요."));
  r.readAsDataURL(파일);
});
// 사진은 크기를 줄여요. 이때 사진 속 촬영 위치 정보도 함께 지워져요
async function 사진줄이기(파일) {
  const 주소 = URL.createObjectURL(파일), 그림 = new Image();
  try { 그림.src = 주소; await 그림.decode(); } catch { throw new Error(`"${파일.name}" 사진을 열 수 없어요. JPG나 PNG로 바꿔서 올려 주세요.`); } finally { URL.revokeObjectURL(주소); }
  const 배 = Math.min(1, 1600 / Math.max(그림.naturalWidth, 그림.naturalHeight)), 판 = document.createElement("canvas");
  판.width = Math.max(1, Math.round(그림.naturalWidth * 배)); 판.height = Math.max(1, Math.round(그림.naturalHeight * 배));
  const 붓 = 판.getContext("2d"); 붓.fillStyle = "#fff"; 붓.fillRect(0, 0, 판.width, 판.height); 붓.drawImage(그림, 0, 0, 판.width, 판.height);
  const 결과 = await new Promise(r => 판.toBlob(r, "image/jpeg", .88));
  if (!결과) throw new Error(`"${파일.name}" 사진을 줄이지 못했어요.`);
  return 결과;
}

/* ---------- 화면 ---------- */
const 임시 = {};   // 방금 올린 파일은 홈페이지에 반영될 때까지 이 컴퓨터의 것을 보여줘요
const 임시보기 = 칸 => 칸.querySelectorAll("img[src],a[href]").forEach(x => { const k = x.tagName === "IMG" ? "src" : "href", v = 임시[x.getAttribute(k)]; if (v) x.setAttribute(k, v); });
function 알림(글) {
  document.querySelector(".toast")?.remove();
  const t = Object.assign(document.createElement("div"), { className: "toast", textContent: 글 });
  t.setAttribute("role", "status"); document.body.append(t); setTimeout(() => t.remove(), 7000);
}
function 단추(글, 모양, 할일) { const b = Object.assign(document.createElement("button"), { type: "button", className: 모양, textContent: 글 }); b.onclick = 할일; return b; }
function 창(속) {
  const d = document.createElement("dialog"); d.className = "write"; d.innerHTML = 속;
  d.addEventListener("close", () => d.remove());
  document.body.append(d); d.showModal(); return d;
}
// 저장하는 동안 단추를 잠그고, 실패하면 쓴 글을 그대로 둔 채 이유를 보여줘요
async function 하는중(d, 글, 할일) {
  const 단추들 = [...d.querySelectorAll("button")], 주 = d.querySelector("[type=submit]"), 원래 = 주.textContent;
  d.querySelector(".err").textContent = ""; 단추들.forEach(b => b.disabled = true); 주.textContent = 글; d.바쁨 = true;
  try { await 할일(); d.바쁨 = false; d.close(); return true; }
  catch (e) { d.querySelector(".err").textContent = e.message; return false; }
  finally { d.바쁨 = false; 단추들.forEach(b => b.disabled = false); 주.textContent = 원래; }
}

window.그린뒤 = (지금, g, 분류) => {
  임시보기($("main"));
  $("side").append(단추(열쇠 ? "🔓 로그아웃" : "🔑 주인 로그인", "key", () => { if (열쇠) { 로그아웃(); 그리기(); 알림("로그아웃했어요."); } else 로그인창(); }));
  if (!열쇠 || !(글칸[지금] || 지금 === "contact")) return;
  const 줄 = document.createElement("div"); 줄.className = "tools";
  if (지금 === "contact") 줄.append(단추("✏️ 연락 내용 고치기", "btn", 연락창));
  else if (g) 줄.append(단추("✏️ 고치기", "btn2", () => 글창(지금, g)), 단추("🗑️ 지우기", "btn2 del", () => 지우기창(지금, g)));
  else 줄.append(단추("✏️ 글쓰기", "btn", () => 글창(지금, null, 분류)));
  $("main").querySelector(".lead").after(줄);
};

function 로그인창() {
  const d = 창(`<form><h2>🔑 주인 로그인</h2>
    <p class="hint">글을 저장하려면 GitHub 열쇠(토큰)가 필요해요. 처음 한 번만 만들면 돼요.</p>
    <ol><li><a href="${열쇠만들기}" target="_blank" rel="noopener">GitHub 열쇠 만들기</a>를 눌러 로그인해요.</li>
    <li><b>Repository access</b>에서 <b>Only select repositories</b>를 누르고 <b>my-homepage</b>만 골라요.</li>
    <li><b>Permissions</b>에 <b>Contents</b>가 <b>Read and write</b>인지 확인해요. 없으면 추가해요.</li>
    <li>맨 아래 <b>Generate token</b>을 누르고, <b>github_pat_</b>로 시작하는 글자를 복사해 아래에 붙여 넣어요.</li></ol>
    <label>열쇠 (토큰)<input name="key" type="password" autocomplete="off" required></label>
    <label class="check"><input name="keep" type="checkbox"> 이 컴퓨터에서 계속 로그인하기 (함께 쓰는 컴퓨터에서는 체크하지 마세요)</label>
    <p class="warn">열쇠는 비밀번호와 같아요. 다른 사람이나 채팅창에 보내지 마세요.</p>
    <p class="err" role="alert"></p><div class="tools"><button class="btn" type="submit">로그인</button><button class="btn2" type="button" data-x>취소</button></div></form>`);
  d.querySelector("[data-x]").onclick = () => d.close();
  d.addEventListener("cancel", e => { if (d.바쁨) e.preventDefault(); });
  d.querySelector("form").onsubmit = async e => {
    e.preventDefault();
    const f = e.target.elements, 넣은것 = f.key.value.trim(), 계속 = f.keep.checked;
    if (!/^[\w-]+$/.test(넣은것)) { d.querySelector(".err").textContent = "열쇠를 다시 복사해서 붙여 넣어 주세요."; return; }
    const 됨 = await 하는중(d, "확인하는 중…", async () => {
      열쇠 = 넣은것;
      try {
        await 깃("git/blobs", { content: "ok", encoding: "utf-8" });   // 쓰기 권한 확인 (홈페이지에는 아무것도 남지 않아요)
        Object.assign(내용, 읽기((await 최신()).원문));
      } catch (x) { 열쇠 = ""; throw x; }
      보관(() => (계속 ? localStorage : sessionStorage).setItem(열쇠이름, 열쇠));
    });
    if (됨) { 그리기(); 알림("로그인했어요. 수업·강의·배움·연구에 글쓰기 단추가 생겼어요."); }
  };
}

function 닫기조심(d, 바뀜) {
  const 닫기 = () => { if (!d.바쁨 && (!바뀜() || confirm("저장하지 않은 글이 사라져요. 닫을까요?"))) d.close(); };
  d.querySelector("[data-x]").onclick = 닫기;
  d.addEventListener("cancel", e => { if (e.target === d) { e.preventDefault(); 닫기(); } });
  d.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); 닫기(); } });
  const 떠남 = e => { if (d.바쁨 || 바뀜()) e.preventDefault(); };
  addEventListener("beforeunload", 떠남); d.addEventListener("close", () => removeEventListener("beforeunload", 떠남));
}

function 글창(키, g, 분류) {
  const 번호 = g ? String(g.번호) : String(Date.now()), 칸 = 글칸[키];
  let 새파일 = [], 순번 = 0, 손댐 = false;
  const d = 창(`<form><h2>${칸} ${g ? "글 고치기" : "글쓰기"}</h2>
    <p class="warn">올린 글과 파일은 누구나 볼 수 있어요. 학생 이름·얼굴, 전화번호 같은 개인정보가 없는지 확인해 주세요.</p>
    ${키 === "class" ? `<label>분류<select name="분류">${내용.수업분류.map(c => `<option>${안전(c)}</option>`).join("")}</select></label>` : ""}
    <label>제목<input name="제목" required></label>
    <div class="pair"><label>날짜<input name="날짜" required></label><label>이름표 (없어도 돼요)<input name="꼬리표" placeholder="${꼬리표예[키]}"></label></div>
    <label>본문<textarea name="본문" required></textarea></label>
    <p class="hint">글상자는 [[ 와 ]] 사이에 써요. 첫 줄이 글상자 제목이 돼요.</p>
    <div class="tools"><button class="btn2" type="button" data-pic>🖼️ 본문에 사진 넣기</button><button class="btn2" type="button" data-file>📎 파일 올리기</button><button class="btn2" type="button" data-link>🔗 링크 추가</button><button class="btn2" type="button" data-see aria-expanded="false">👀 미리보기</button></div>
    <div data-links></div>
    <div class="preview" hidden></div>
    <p class="err" role="alert"></p>
    <div class="tools"><button class="btn" type="submit">${g ? "고친 글 올리기" : "홈페이지에 올리기"}</button><button class="btn2" type="button" data-x>취소</button></div>
    <input type="file" data-pics accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden><input type="file" data-files accept="${파일종류.map(x => "." + x).join(",")}" multiple hidden></form>`);
  const q = s => d.querySelector(s), 폼 = q("form"), f = 폼.elements, 오류 = 글 => q(".err").textContent = 글;
  const 값 = 이름 => f.namedItem(이름);
  if (값("분류")) 값("분류").value = g?.분류 || 분류 || 내용.수업분류[0];
  for (const k of ["제목", "꼬리표", "본문"]) 값(k).value = g?.[k] || "";
  값("날짜").value = g ? g.날짜 || "" : 날짜글(new Date());

  const 새길 = 끝말 => `uploads/${번호}-${Date.now().toString(36)}${++순번}.${끝말}`;
  const 담기 = (길, 파일) => { 새파일.push({ 길, 파일 }); 임시[길] = URL.createObjectURL(파일); 손댐 = true; };
  const 너무큼 = 파일 => { if (파일.size > 최대MB * 1024 * 1024) throw new Error(`"${파일.name}"이(가) ${최대MB}MB보다 커요. 구글 드라이브 같은 곳에 올리고 링크로 넣어 주세요.`); };
  function 링크줄(이름 = "", 주소 = "") {
    const 줄 = document.createElement("div"); 줄.className = "link";
    const 이 = Object.assign(document.createElement("input"), { value: 이름, placeholder: "단추 이름 (예: 📄 활동지 보기)" }); 이.setAttribute("aria-label", "단추 이름");
    const 올림 = 임시[주소] || (주소 && !/^https?:/.test(주소));
    const 주 = 올림 ? Object.assign(document.createElement("span"), { textContent: "📎 " + 주소 }) : Object.assign(document.createElement("input"), { value: 주소, placeholder: "https://..." });
    if (!올림) 주.setAttribute("aria-label", "링크 주소");
    줄.읽기 = () => ({ 이름: 이.value.trim(), 주소: 올림 ? 주소 : 주.value.trim() });
    줄.append(이, 주, 단추("빼기", "btn2 del", () => { 줄.remove(); 손댐 = true; 미리(); }));
    q("[data-links]").append(줄); return 줄;
  }
  if (g) 링크들(g).forEach(x => 링크줄(x.이름, x.주소));

  function 모으기() {
    const 새글 = { 번호 };
    for (const k of ["분류", "제목", "날짜", "꼬리표", "본문"]) { const v = 값(k)?.value.trim(); if (v) 새글[k] = v; }
    [...q("[data-links]").children].map(x => x.읽기()).filter(x => x.주소).forEach((x, i) => { const n = i ? i + 1 : ""; 새글["링크" + n] = x.주소; 새글["링크이름" + n] = x.이름 || "🔗 더 보기"; });
    return 새글;
  }
  const 미리 = () => { const p = q(".preview"); if (p.hidden) return; const x = 모으기(); p.innerHTML = `<h1>${안전(x.제목)}${이름표(x)}</h1>${글내용(x)}`; 임시보기(p); };
  폼.addEventListener("input", () => { 손댐 = true; 미리(); });
  q("[data-see]").onclick = e => { const p = q(".preview"); p.hidden = !p.hidden; e.target.setAttribute("aria-expanded", !p.hidden); 미리(); };
  q("[data-link]").onclick = () => 링크줄().querySelector("input").focus();
  q("[data-pic]").onclick = () => q("[data-pics]").click();
  q("[data-file]").onclick = () => q("[data-files]").click();
  const 받기 = (고르개, 처리) => 고르개.onchange = async () => {
    const 목록 = [...고르개.files]; 고르개.value = ""; 오류("");
    const 올리기 = q("[type=submit]"); 올리기.disabled = true;
    try { for (const x of 목록) await 처리(x); } catch (e) { 오류(e.message); } finally { 올리기.disabled = false; }
    미리();
  };
  받기(q("[data-pics]"), async x => {
    너무큼(x);
    const gif = x.type === "image/gif", 길 = 새길(gif ? "gif" : "jpg");
    담기(길, gif ? x : await 사진줄이기(x));
    const t = 값("본문"), 자리 = t.selectionEnd, 앞 = t.value.slice(0, 자리), 넣을것 = `${앞 && !앞.endsWith("\n") ? "\n" : ""}{{그림:${길}}}\n`;
    t.value = 앞 + 넣을것 + t.value.slice(자리); t.selectionStart = t.selectionEnd = 자리 + 넣을것.length;
  });
  받기(q("[data-files]"), async x => {
    const 끝말 = (x.name.match(/\.(\w+)$/)?.[1] || "").toLowerCase();
    if (!파일종류.includes(끝말)) throw new Error(`"${x.name}"은(는) 올릴 수 없는 종류예요. PDF, 한글, 워드, 파워포인트, 엑셀, 사진, ZIP 등을 올릴 수 있어요.`);
    너무큼(x);
    const 사진 = /^(jpe?g|png|webp)$/.test(끝말), 파일 = 사진 ? await 사진줄이기(x) : x, 길 = 새길(사진 ? "jpg" : 끝말);
    담기(길, 파일); 링크줄("📄 " + x.name.normalize("NFC").replace(/\.\w+$/, ""), 길);
  });
  닫기조심(d, () => 손댐);
  폼.onsubmit = async e => {
    e.preventDefault();
    const 새글 = 모으기();
    if (!새글.제목 || !새글.본문 || !새글.날짜) return 오류("제목, 날짜, 본문을 모두 써 주세요.");
    const 틀린 = 링크들(새글).find(x => !/^https?:\/\/\S+$/.test(x.주소) && !/^[\w.-]+(\/[\w.-]+)*$/.test(x.주소) || /^www\./.test(x.주소));
    if (틀린) return 오류(`링크 주소는 https:// 로 시작해야 해요: ${틀린.주소}`);
    const 쓰는것 = 올린파일(새글);
    const 됨 = await 하는중(d, "올리는 중…", () => 저장(`${칸}: ${새글.제목} (${g ? "고침" : "새 글"})`, 자료 => {
      const 목록 = 자료[칸] ||= [], i = 목록.findIndex(x => String(x.번호) === 번호);
      if (i < 0) 목록.unshift(새글);
      else 목록[i] = { ...Object.fromEntries(Object.entries(목록[i]).filter(([k]) => !/^(분류|제목|날짜|꼬리표|본문|링크\d*|링크이름\d*)$/.test(k))), ...새글 };
    }, 새파일.filter(x => 쓰는것.has(x.길))));
    if (!됨) return;
    if (location.hash === `#${키}-${번호}`) 그리기(); else location.hash = `${키}-${번호}`;
    알림("올렸어요! 다른 사람에게는 1~2분, 길게는 10분 뒤에 보여요.");
  };
}

function 지우기창(키, g) {
  const d = 창(`<form><h2>이 글을 지울까요?</h2><p><b>${안전(g.제목)}</b></p><p class="hint">홈페이지에서 글과 함께 올린 파일이 사라져요. GitHub의 이전 기록에는 남아 있어요.</p>
    <p class="err" role="alert"></p><div class="tools"><button class="btn" type="submit">지우기</button><button class="btn2" type="button" data-x>취소</button></div></form>`);
  닫기조심(d, () => false);
  d.querySelector("form").onsubmit = async e => {
    e.preventDefault();
    const 칸 = 글칸[키];
    if (await 하는중(d, "지우는 중…", () => 저장(`${칸}: ${g.제목} (지움)`, 자료 => { 자료[칸] = 자료[칸].filter(x => String(x.번호) !== String(g.번호)); }))) { location.hash = 키; 알림("지웠어요. 다른 사람 화면에서는 잠시 뒤에 사라져요."); }
  };
}

function 연락창() {
  const d = 창(`<form><h2>연락 내용 고치기</h2><p class="warn">누구나 볼 수 있어요. 전화번호나 집 주소는 쓰지 마세요. 구글 설문지 주소를 넣으면 신청서가 화면에 바로 보여요.</p><label>내용<textarea name="t" required></textarea></label>
    <p class="err" role="alert"></p><div class="tools"><button class="btn" type="submit">홈페이지에 올리기</button><button class="btn2" type="button" data-x>취소</button></div></form>`);
  const t = d.querySelector("textarea"); t.value = 내용.연락;
  닫기조심(d, () => t.value !== 내용.연락);
  d.querySelector("form").onsubmit = async e => {
    e.preventDefault();
    const 글 = t.value.trim();
    if (await 하는중(d, "올리는 중…", () => 저장("연락: 내용 고침", 자료 => { 자료.연락 = 글; }))) { 그리기(); 알림("올렸어요! 다른 사람에게는 1~2분, 길게는 10분 뒤에 보여요."); }
  };
}

그리기();
// 로그인되어 있으면 아직 홈페이지에 반영되지 않은 최신 글까지 가져와요
if (열쇠) 최신().then(x => { Object.assign(내용, 읽기(x.원문)); if (!document.querySelector("dialog")) 그리기(); }).catch(e => { if (e.상태 === 401) { 로그아웃(); 그리기(); } 알림(e.message); });
})();
