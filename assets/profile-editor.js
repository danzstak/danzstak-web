"use strict";

const profileKey = "danzstak_profile_draft";
const profileCard = document.querySelector(".card");
const profileContent = document.getElementById("profileContent");
const details = profileContent.querySelector(".details");
const handleElement = document.getElementById("profileHandle");
const profileMediaKey = "danzstak_profile_media";
const profileApi = "https://api.danzstak.com";
const profileEditorCopy = {
  en: { edit:"Edit Profile",heading:"Edit your profile",name:"Name people see",nameHelp:"This is the name friends and other members will see.",language:"DanzStak language",advanced:"Username (optional)",handle:"Username",handleHelp:"You do not need to change this to change your visible name.",tap:"Tap your name to change it",cancel:"Cancel",save:"Save name and profile",note:"Choose the name you want other members to see. You can edit the rest of your profile whenever you want." },
  es: { edit:"Editar perfil",heading:"Edita tu perfil",name:"Nombre que verán los demás",nameHelp:"Este es el nombre que verán tus amigos y otros miembros.",language:"Idioma de DanzStak",advanced:"Nombre de usuario (opcional)",handle:"Nombre de usuario",handleHelp:"No necesitas cambiarlo para modificar tu nombre visible.",tap:"Toca tu nombre para cambiarlo",cancel:"Cancelar",save:"Guardar nombre y perfil",note:"Elige el nombre que quieres mostrar. Puedes editar el resto del perfil cuando quieras." },
  fr: { edit:"Modifier le profil",heading:"Modifiez votre profil",name:"Nom visible par les autres",nameHelp:"C’est le nom que vos amis et les autres membres verront.",language:"Langue de DanzStak",advanced:"Nom d’utilisateur (facultatif)",handle:"Nom d’utilisateur",handleHelp:"Vous n’avez pas besoin de le modifier pour changer votre nom affiché.",tap:"Touchez votre nom pour le modifier",cancel:"Annuler",save:"Enregistrer le nom et le profil",note:"Choisissez le nom à afficher. Vous pourrez modifier le reste du profil à tout moment." },
  de: { edit:"Profil bearbeiten",heading:"Profil bearbeiten",name:"Sichtbarer Name",nameHelp:"Diesen Namen sehen Freunde und andere Mitglieder.",language:"DanzStak-Sprache",advanced:"Benutzername (optional)",handle:"Benutzername",handleHelp:"Du musst ihn nicht ändern, um deinen sichtbaren Namen zu ändern.",tap:"Tippe auf deinen Namen, um ihn zu ändern",cancel:"Abbrechen",save:"Name und Profil speichern",note:"Wähle den Namen, den andere sehen sollen. Den Rest deines Profils kannst du jederzeit bearbeiten." },
  pt: { edit:"Editar perfil",heading:"Edite seu perfil",name:"Nome que as pessoas verão",nameHelp:"Este é o nome que amigos e outros membros verão.",language:"Idioma do DanzStak",advanced:"Nome de usuário (opcional)",handle:"Nome de usuário",handleHelp:"Você não precisa alterá-lo para mudar seu nome visível.",tap:"Toque no seu nome para mudar",cancel:"Cancelar",save:"Salvar nome e perfil",note:"Escolha o nome que deseja mostrar. Você pode editar o restante do perfil quando quiser." },
  it: { edit:"Modifica profilo",heading:"Modifica il tuo profilo",name:"Nome visibile agli altri",nameHelp:"Questo è il nome che amici e altri membri vedranno.",language:"Lingua di DanzStak",advanced:"Nome utente (facoltativo)",handle:"Nome utente",handleHelp:"Non devi modificarlo per cambiare il nome visibile.",tap:"Tocca il tuo nome per cambiarlo",cancel:"Annulla",save:"Salva nome e profilo",note:"Scegli il nome che vuoi mostrare agli altri membri. Puoi modificare il resto del profilo quando vuoi." },
  ko: { edit:"프로필 편집",heading:"프로필 편집",name:"사람들에게 보일 이름",nameHelp:"친구와 다른 회원에게 이 이름이 표시됩니다.",language:"DanzStak 언어",advanced:"사용자 이름 (선택 사항)",handle:"사용자 이름",handleHelp:"표시 이름을 바꾸기 위해 이 항목을 변경할 필요는 없습니다.",tap:"이름을 눌러 변경",cancel:"취소",save:"이름과 프로필 저장",note:"다른 회원에게 보여 줄 이름을 선택하세요. 나머지 프로필은 언제든 수정할 수 있습니다." },
  ja: { edit:"プロフィールを編集",heading:"プロフィールを編集",name:"表示する名前",nameHelp:"友達やほかのメンバーにはこの名前が表示されます。",language:"DanzStakの言語",advanced:"ユーザー名（任意）",handle:"ユーザー名",handleHelp:"表示名を変えるために変更する必要はありません。",tap:"名前をタップして変更",cancel:"キャンセル",save:"名前とプロフィールを保存",note:"ほかのメンバーに表示する名前を選んでください。ほかのプロフィール項目はいつでも編集できます。" },
  "zh-Hans": { edit:"编辑个人资料",heading:"编辑个人资料",name:"向他人显示的名字",nameHelp:"好友和其他成员会看到这个名字。",language:"DanzStak语言",advanced:"用户名（可选）",handle:"用户名",handleHelp:"更改显示名字时无需修改用户名。",tap:"点按名字进行更改",cancel:"取消",save:"保存名字和个人资料",note:"选择你想让其他成员看到的名字。其他资料可随时编辑。" },
  "zh-Hant": { edit:"編輯個人檔案",heading:"編輯個人檔案",name:"向他人顯示的名字",nameHelp:"好友和其他成員會看到這個名字。",language:"DanzStak語言",advanced:"使用者名稱（選填）",handle:"使用者名稱",handleHelp:"更改顯示名字時不需要修改使用者名稱。",tap:"點按名字進行更改",cancel:"取消",save:"儲存名字和個人檔案",note:"選擇你想讓其他成員看到的名字。其他資料可隨時編輯。" },
  fil: { edit:"I-edit ang profile",heading:"I-edit ang iyong profile",name:"Pangalang makikita ng iba",nameHelp:"Ito ang pangalang makikita ng mga kaibigan at ibang miyembro.",language:"Wika ng DanzStak",advanced:"Username (opsyonal)",handle:"Username",handleHelp:"Hindi mo ito kailangang baguhin para palitan ang nakikitang pangalan.",tap:"I-tap ang pangalan para baguhin",cancel:"Kanselahin",save:"I-save ang pangalan at profile",note:"Piliin ang pangalang gusto mong ipakita. Maaari mong i-edit ang ibang detalye anumang oras." },
  hi: { edit:"प्रोफ़ाइल संपादित करें",heading:"अपनी प्रोफ़ाइल संपादित करें",name:"लोगों को दिखने वाला नाम",nameHelp:"दोस्तों और दूसरे सदस्यों को यही नाम दिखेगा।",language:"DanzStak की भाषा",advanced:"उपयोगकर्ता नाम (वैकल्पिक)",handle:"उपयोगकर्ता नाम",handleHelp:"दिखाई देने वाला नाम बदलने के लिए इसे बदलना ज़रूरी नहीं है।",tap:"नाम बदलने के लिए उस पर टैप करें",cancel:"रद्द करें",save:"नाम और प्रोफ़ाइल सहेजें",note:"वह नाम चुनें जो आप दूसरे सदस्यों को दिखाना चाहते हैं। बाकी प्रोफ़ाइल कभी भी बदल सकते हैं।" },
  vi: { edit:"Chỉnh sửa trang cá nhân",heading:"Chỉnh sửa trang cá nhân",name:"Tên mọi người sẽ thấy",nameHelp:"Bạn bè và các thành viên khác sẽ thấy tên này.",language:"Ngôn ngữ DanzStak",advanced:"Tên người dùng (không bắt buộc)",handle:"Tên người dùng",handleHelp:"Bạn không cần đổi mục này để thay tên hiển thị.",tap:"Chạm vào tên để thay đổi",cancel:"Hủy",save:"Lưu tên và trang cá nhân",note:"Chọn tên bạn muốn hiển thị. Bạn có thể chỉnh sửa phần còn lại bất cứ lúc nào." },
  th: { edit:"แก้ไขโปรไฟล์",heading:"แก้ไขโปรไฟล์ของคุณ",name:"ชื่อที่คนอื่นจะเห็น",nameHelp:"เพื่อนและสมาชิกคนอื่นจะเห็นชื่อนี้",language:"ภาษาของ DanzStak",advanced:"ชื่อผู้ใช้ (ไม่บังคับ)",handle:"ชื่อผู้ใช้",handleHelp:"ไม่ต้องเปลี่ยนส่วนนี้เพื่อเปลี่ยนชื่อที่แสดง",tap:"แตะชื่อเพื่อเปลี่ยน",cancel:"ยกเลิก",save:"บันทึกชื่อและโปรไฟล์",note:"เลือกชื่อที่ต้องการแสดง คุณแก้ไขข้อมูลส่วนอื่นได้ทุกเมื่อ" },
  id: { edit:"Edit profil",heading:"Edit profil Anda",name:"Nama yang dilihat orang lain",nameHelp:"Teman dan anggota lain akan melihat nama ini.",language:"Bahasa DanzStak",advanced:"Nama pengguna (opsional)",handle:"Nama pengguna",handleHelp:"Anda tidak perlu mengubahnya untuk mengganti nama tampilan.",tap:"Ketuk nama untuk mengubahnya",cancel:"Batal",save:"Simpan nama dan profil",note:"Pilih nama yang ingin ditampilkan. Anda dapat mengedit bagian profil lainnya kapan saja." }
};
function resolveProfileLanguage(value) {
  const raw = String(value || "en").trim().toLowerCase();
  if (/^zh-(?:tw|hk|mo|hant)/.test(raw)) return "zh-Hant";
  if (/^zh/.test(raw)) return "zh-Hans";
  const exact = Object.keys(profileEditorCopy).find(code => code.toLowerCase() === raw);
  if (exact) return exact;
  const base = raw.split("-")[0];
  return Object.prototype.hasOwnProperty.call(profileEditorCopy, base) ? base : "en";
}
const profileLanguageCode = (() => {
  try { return resolveProfileLanguage(localStorage.getItem("danzstak_language") || document.documentElement.lang || navigator.language || "en"); }
  catch { return resolveProfileLanguage(document.documentElement.lang || "en"); }
})();
const profileEditorWords = profileEditorCopy[profileLanguageCode] || profileEditorCopy.en;
const profileTranslate = value => window.danzstakTranslate?.(value) || value;
const profileToast = document.createElement("div");
profileToast.className = "profile-toast";
profileToast.hidden = true;
profileToast.setAttribute("role", "status");
profileToast.setAttribute("aria-live", "polite");
profileToast.setAttribute("aria-atomic", "true");
document.body.appendChild(profileToast);
let profileToastTimer = 0;
let profileToastHideTimer = 0;

function showProfileFeedback(message, { urgent = false, timeout = 4200 } = {}) {
  clearTimeout(profileToastTimer);
  clearTimeout(profileToastHideTimer);
  profileToast.textContent = String(message || profileTranslate("DanzStak could not complete that profile change."));
  profileToast.setAttribute("role", urgent ? "alert" : "status");
  profileToast.setAttribute("aria-live", urgent ? "assertive" : "polite");
  profileToast.hidden = false;
  profileToast.classList.remove("profile-toast-visible");
  requestAnimationFrame(() => profileToast.classList.add("profile-toast-visible"));
  profileToastTimer = setTimeout(() => {
    profileToast.classList.remove("profile-toast-visible");
    profileToastHideTimer = setTimeout(() => { profileToast.hidden = true; }, 180);
  }, timeout);
}
async function profileFetch(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(url, { ...options, signal: controller.signal }); }
  catch (error) {
    if (error.name === "AbortError") throw new Error(profileTranslate("DanzStak is taking too long to respond. Try again."));
    throw new Error(profileTranslate("DanzStak cannot update your profile right now. Check your connection and try again."));
  } finally { clearTimeout(timeout); }
}
let viewingOtherProfile = Boolean(new URLSearchParams(location.search).get("user") || new URLSearchParams(location.search).get("member"));

async function saveCloudProfile(changes) {
  const response = await profileFetch(profileApi + "/profiles", {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || profileTranslate("Profile could not be saved"));
  window.danzstakCurrentProfile = data.profile || window.danzstakCurrentProfile;
  return data.profile;
}

async function uploadCloudMedia(file) {
  const ticketResponse = await profileFetch(profileApi + "/stories", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: file.type, purpose: "profile" })
  });
  if (!ticketResponse.ok) throw new Error(profileTranslate("Media upload could not start"));
  const ticket = await ticketResponse.json();
  const uploadDeadline = Math.max(120000, Math.ceil(file.size / (64 * 1024)) * 1000);
  const uploadResponse = await profileFetch(ticket.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file }, uploadDeadline);
  if (!uploadResponse.ok) throw new Error(profileTranslate("Media upload failed"));
  return ticket.mediaKey;
}

async function uploadCloudProfileMedia(file, field, extra = {}) {
  const mediaKey = await uploadCloudMedia(file);
  // A lost save response can still mean the profile was committed. Retain the upload.
  return await saveCloudProfile({ ...extra, [field]: mediaKey });
}

// Directive F12 (owner 2026-11-19): "on all pictures I should be able to move them around to fit them in the box."
// The cover and the photo under the name keep the original picture and where it sits in its box (x/y/zoom, stored by
// call-signaling); the profile picture is saved already cropped (it appears in many small places). Until the
// call-signaling deploy stores positions, a position is kept on this phone and the member is told so.
const fitPictures = () => window.danzstakImagePosition;
function profilePlace(profile, kind) {
  const url = profile?.[kind];
  if (profile?.[kind + "Zoom"] !== undefined) return { x: profile[kind + "X"], y: profile[kind + "Y"], zoom: profile[kind + "Zoom"] };
  return fitPictures()?.recall(url) || (profile?.[kind + "X"] !== undefined ? { x: profile[kind + "X"], y: profile[kind + "Y"], zoom: 1 } : null);
}
async function saveProfilePlace(kind, position, changes = {}) {
  const fit = fitPictures(), p = fit.normalize(position), body = { ...changes, [kind + "X"]: p.x, [kind + "Y"]: p.y, [kind + "Zoom"]: p.zoom };
  let saved;
  try { saved = await saveCloudProfile(body); }
  catch (error) {
    // Before the deploy a position-only save of the photo under the name has nothing the server knows.
    if (Object.keys(changes).length || !/No profile changes/i.test(error.message)) throw error;
    saved = window.danzstakCurrentProfile || {};
  }
  const kept = Number(saved?.[kind + "X"] ?? 50) === p.x && Number(saved?.[kind + "Y"] ?? 50) === p.y && Number(saved?.[kind + "Zoom"] ?? 1) === p.zoom;
  if (!kept) {
    fit.remember(saved?.[kind], p);
    showProfileFeedback(profileTranslate("Saved on this phone. Everyone else sees it after DanzStak's next update."));
  }
  return saved;
}
// The current picture as a file (the media hosts allow danzstak.com; a fresh request avoids a cached copy without CORS).
async function profilePictureFile(url) {
  const response = await profileFetch(url, { mode: "cors", credentials: "omit", cache: "reload" }).catch(() => null);
  if (!response?.ok) throw new Error(profileTranslate("This picture couldn't be opened. Try another one."));
  return await response.blob();
}
// Profile picture: place it in the round box, then save the crop. Returns the saved profile, or null when cancelled.
async function placeProfilePicture(source, extra = {}) {
  const fit = fitPictures();
  if (!fit) return await uploadCloudProfileMedia(source instanceof File ? source : new File([source], "profile-picture.jpg", { type: source.type || "image/jpeg" }), "avatarKey", extra);
  const position = await fit.open({ src: source, aspect: 1, round: true, title: "Move your profile picture" });
  if (!position) return null;
  const jpeg = await fit.crop(source, position, { aspect: 1, size: 1080 });
  return await uploadCloudProfileMedia(new File([jpeg], "profile-picture.jpg", { type: "image/jpeg" }), "avatarKey", extra);
}

const bioElement = document.createElement("p");
bioElement.className = "profile-bio ds ds--day ds-profile-bio";
// Fix-it 18 (owner 2026-11-17): no instructional placeholder. Visitors see nothing until there is a bio; the owner
// gets one small "+ bio" icon that opens the editor.
bioElement.hidden = true;
handleElement.insertAdjacentElement("afterend", bioElement);

// Same words, ignoring case, spacing and punctuation.
function sameWords(a, b) {
  const plain = value => String(value || "").normalize("NFKC").toLocaleLowerCase().replace(/[\s\p{P}]+/gu, "");
  return Boolean(plain(a)) && plain(a) === plain(b);
}

// UIKIT 4b (F9 "Personal details as icon rows"): each detail is an icon, a small grey label and the value. Location and
// Work keep sharing one line (owner 2026-11-19), Website below.
function detail(label, id, parent = details, icon = "") {
  const box = document.createElement("div");
  box.className = "detail ds-fact";
  if (icon && window.danzstakIcon) box.appendChild(window.danzstakIcon(icon));
  const text = document.createElement("span");
  text.className = "ds-fact__text";
  const title = document.createElement("span");
  title.className = "label ds-fact__label";
  title.textContent = profileTranslate(label);
  const value = document.createElement("span");
  value.className = "value ds-fact__value";
  value.id = id;
  value.textContent = profileTranslate("Not added");
  text.append(title, value);
  box.append(text);
  parent.appendChild(box);
}

function setProfileDetail(id, value) {
  const target = document.getElementById(id);
  const text = String(value || "").trim();
  target.textContent = text || profileTranslate("Not added");
  target.classList.toggle("is-empty", !text);
  target.closest(".detail").hidden = viewingOtherProfile && !text;
}

// About = the member's vanity wall (owner 2026-11-18): their long-form story first, big, then the details.
const storyBlock = document.createElement("section");
storyBlock.className = "profile-story";
storyBlock.hidden = true;
const storyText = document.createElement("blockquote");
storyText.className = "profile-story-text";
storyText.setAttribute("data-no-translate", "");
storyBlock.append(storyText);
// Owner 2026-11-19: "get rid of the bio button" — "+ bio" and the story pencil only opened Edit profile again.
// The long bio is written in Edit profile ("Your story") and shows here.
details.appendChild(storyBlock);
function renderProfileStory(profile = {}) {
  const story = String(profile.story || "").trim(), owner = profile.isOwner === true && !viewingOtherProfile;
  storyText.textContent = story;
  storyText.hidden = !story;
  storyBlock.hidden = !story;
  if (story) window.danzstakLinkifyUserText?.(storyText);
}

// Owner 2026-11-19: Location and Work share one line (two columns), then Website.
const locationWork = document.createElement("div");
locationWork.className = "detail-pair ds-facts__pair";
details.appendChild(locationWork);
detail("Location", "profileLocation", locationWork, "map-pin");
detail("Work", "profileWork", locationWork, "briefcase");
detail("Website", "profileWebsite", details, "globe");
details.classList.add("ds", "ds--day", "ds-facts");

// UIKIT 4b part 2 (spec 39, F9): the action row is kit icon buttons. One primary action in green (Edit on your own
// profile, Add friend on someone else's), the rest quiet round buttons; icons from the kit sprite, words as the
// accessible name (owner 2026-11-16: icons instead of words). The row stays Day until the whole profile moves.
const actions = document.createElement("div");
actions.className = "profile-actions ds ds--day ds-actions";
const kitButton = (control, icon, label, kind) => window.danzstakIconButton ? window.danzstakIconButton(control, icon, profileTranslate(label), kind) : (control.textContent = profileTranslate(label), control);
// Your Control Panel (spec 60; owner 2026-12-12: "one of the buttons on the profile page should be that users dashboard to
// admin their danzstak presence"): first in your own action row, never on someone else's profile.
const dashboardLink = document.createElement("a");
dashboardLink.href = "dashboard.html";
dashboardLink.dataset.icon = "activity";
dashboardLink.className = "profile-dashboard";
// Owner 2026-12-12: "the dashboard for profiles should be the control panel for the users your CP maybe call it". The
// button reads "CP"; its name says Control Panel in the member's language.
kitButton(dashboardLink, "activity", "Control Panel", "quiet");
dashboardLink.replaceChildren(Object.assign(document.createElement("span"), { className: "profile-cp", textContent: "CP" }));
dashboardLink.hidden = true;
actions.appendChild(dashboardLink);
const editButton = document.createElement("button");
editButton.type = "button";
editButton.dataset.icon = "edit";
kitButton(editButton, "pencil", profileEditorWords.edit, "go");
actions.appendChild(editButton);
const shopManagementLink = document.createElement("a");
shopManagementLink.href = "store.html?manage=1";
shopManagementLink.dataset.icon = "store";
kitButton(shopManagementLink, "store", "Open my shop", "quiet");
shopManagementLink.hidden = viewingOtherProfile;
actions.appendChild(shopManagementLink);
// Owner 2026-11-19 (screenshot next to Facebook's profile): "Friends should be a 50% stacked to the right of the 3
// buttons". Up to four friends' photos, each overlapping the next by half, at the right end of the action row. 5a3: the
// pile opens the one Friends screen (friends.html); on someone else's profile it shows their friends you can see
// (mutual friends, or all of them when you're friends) from GET /friends/of, and stays hidden until that route answers.
const MEMBER_ID = /^[a-f0-9-]{36}$/;
const friendsScreenUrl = () => {
  const profile = window.danzstakCurrentProfile || {};
  return viewingOtherProfile && !profile.isOwner && MEMBER_ID.test(profile.memberId || "") ? `friends.html?member=${encodeURIComponent(profile.memberId)}` : "friends.html";
};
const facepile = document.createElement("button");
facepile.type = "button"; facepile.className = "profile-facepile ds-facepile"; facepile.hidden = true;
facepile.addEventListener("click", () => location.assign(friendsScreenUrl()));
actions.appendChild(facepile);
// The profile's Friends tab opens the same screen on a real tap or Enter (trusted click); arrow keys move through the
// tabs with scripted clicks and stay on the profile.
document.addEventListener("click", event => {
  const tab = event.target.closest?.('.profile-tabs [data-profile-tab="Friends"]');
  if (!tab || !event.isTrusted || !window.danzstakCurrentProfile) return;
  event.preventDefault(); event.stopPropagation();
  location.assign(friendsScreenUrl());
}, true);
let facepileLoadedFor = "";
async function loadFacepile(shown) {
  const profile = { ...(window.danzstakCurrentProfile || {}), ...(shown || {}) };
  const other = viewingOtherProfile && !profile.isOwner;
  if (other && !MEMBER_ID.test(profile.memberId || "")) return;
  const key = other ? profile.memberId : "me";
  if (facepileLoadedFor === key) return;
  facepileLoadedFor = key;
  try {
    const response = await profileFetch(profileApi + (other ? `/friends/of?member=${encodeURIComponent(profile.memberId)}` : "/friends"), { credentials: "include", cache: "no-store" });
    if (!response.ok) { facepile.hidden = true; return; }
    const data = await response.json();
    const friends = (data.friends || []).filter(Boolean);
    if (!friends.length) { facepile.hidden = true; return; }
    facepile.replaceChildren(...friends.slice(0, 4).map(friend => {
      const face = document.createElement("span"); face.className = "ds-facepile__face";
      if (friend.picture) { const image = document.createElement("img"); image.src = friend.picture; image.alt = ""; image.referrerPolicy = "no-referrer"; face.append(image); }
      else face.textContent = String(friend.name || "").trim().charAt(0).toUpperCase() || "•"; // never from an email (privacy)
      return face;
    }));
    // Someone else's profile names what you share ("3 mutual friends", like Facebook); otherwise their friend count.
    const mutual = other && (Number(data.mutualCount) > 0 || !data.listVisible), count = mutual ? Number(data.mutualCount || friends.length) : Number(data.count || friends.length);
    const label = profileTranslate(mutual ? (count === 1 ? "1 mutual friend" : "{count} mutual friends") : (count === 1 ? "1 friend" : "{count} friends")).replace("{count}", String(count));
    facepile.setAttribute("aria-label", label); facepile.title = label; facepile.hidden = false;
  } catch { facepileLoadedFor = ""; }
}
bioElement.insertAdjacentElement("afterend", actions);

const mediaTools = document.createElement("div");
mediaTools.className = "profile-media-tools";

function addProfileImageButton(label, target, field) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.dataset.mediaField = field;
  const input = document.createElement("input");
  input.dataset.mediaField = field;
  input.type = "file";
  input.accept = "image/jpeg,image/png,image/webp";
  input.hidden = true;
  input.dataset.trimScreenshots = ""; // spec 46
  button.addEventListener("click", async () => {
    if (await window.danzstakConfirm("Confirm that you created this image and it contains no third-party copyrighted material.", { title: "Use this image?", confirmLabel: "Choose image" })) input.click();
  });
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showProfileFeedback("Profile images must be JPG, PNG, or WebP.", { urgent: true });
      input.value = "";
      return;
    }
    if (window.danzstakCurrentProfile?.cloudProfile) {
      button.disabled = true;
      try {
        let profile;
        if (field === "avatar") profile = await placeProfilePicture(file);
        else {
          const fit = fitPictures(), box = target.getBoundingClientRect();
          const position = fit ? await fit.open({ src: file, aspect: box.width && box.height ? box.width / box.height : 3, position: null, title: "Move your cover" }) : { x: 50, y: 50, zoom: 1 };
          if (position) profile = await saveProfilePlace("cover", position, { coverKey: await uploadCloudMedia(file) });
        }
        if (profile) applyProfile(profile);
      } catch (error) { showProfileFeedback(error.message, { urgent: true }); }
      finally { button.disabled = false; input.value = ""; }
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const sessionUrl = URL.createObjectURL(file);
      target.style.backgroundImage = `url("${sessionUrl}")`;
      target.classList.add("has-photo");
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const saved = (() => { try { return JSON.parse(localStorage.getItem(profileMediaKey) || "{}"); } catch { return {}; } })();
      saved[field] = reader.result;
      try { localStorage.setItem(profileMediaKey, JSON.stringify(saved)); }
      catch { showProfileFeedback("This image could not be saved in the browser. Choose a smaller file.", { urgent: true }); return; }
      applyProfileMedia(saved);
    });
    reader.readAsDataURL(file);
  });
  mediaTools.append(button, input);
}

function applyProfileMedia(saved) {
  const avatar = document.getElementById("profileInitial");
  const cover = document.querySelector(".cover");
  if (saved.avatar) { avatar.style.backgroundImage = `url("${saved.avatar}")`; avatar.classList.add("has-photo"); }
  if (saved.cover) {
    cover.style.backgroundImage = `url("${saved.cover}")`;
    cover.style.backgroundPosition = `${saved.coverX ?? 50}% ${saved.coverY ?? 50}%`;
    cover.style.backgroundSize = saved.coverFit ? "contain" : "cover";
    cover.style.backgroundRepeat = "no-repeat";
    cover.style.backgroundColor = "#0b0b12";
    cover.classList.add("has-photo");
  }
}

async function removeProfileImage(field, target) {
  const cloud = window.danzstakCurrentProfile?.cloudProfile;
  if (cloud) {
    const profile = await saveCloudProfile({ [field === "avatar" ? "avatarKey" : "coverKey"]: "" });
    applyProfile(profile || window.danzstakCurrentProfile);
  }
  const saved = (() => { try { return JSON.parse(localStorage.getItem(profileMediaKey) || "{}"); } catch { return {}; } })();
  delete saved[field];
  try { localStorage.setItem(profileMediaKey, JSON.stringify(saved)); }
  catch (error) { if (!cloud) throw new Error("The photo could not be removed from browser storage. Please try again."); }
  if (!cloud) {
    target.style.backgroundImage = "";
    target.classList.remove("has-photo");
    if (field === "avatar") target.textContent = document.getElementById("profileName").textContent.trim().charAt(0).toUpperCase() || "D";
  }
}

function addRemoveImageButton(label, field, target) {
  const button = document.createElement("button");
  button.dataset.mediaField = field;
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", async () => {
    if (!(await window.danzstakConfirm("This removes the image from your DanzStak profile.", { title: `${label}?`, confirmLabel: label, danger: true }))) return;
    button.disabled = true;
    try { await removeProfileImage(field, target); }
    catch (error) { showProfileFeedback(error.message, { urgent: true }); }
    finally { button.disabled = false; }
  });
  mediaTools.appendChild(button);
}

addProfileImageButton("Change Profile Photo", document.getElementById("profileInitial"), "avatar");
addProfileImageButton("Change Cover Photo", document.querySelector(".cover"), "cover");
addRemoveImageButton("Remove Profile Photo", "avatar", document.getElementById("profileInitial"));
addRemoveImageButton("Remove Cover Photo", "cover", document.querySelector(".cover"));

// Owner 2026-11-19: on your own profile, tapping your profile picture changes it — from this phone or from photos you
// already posted on DanzStak. Every other picture of you (posts, comments, menu) shows that same picture.
const profilePhotoWords = {
  change: "Change profile picture", phone: "Choose from this phone", danzstak: "Choose from your DanzStak photos",
  remove: "Remove profile picture", move: "Move to fit", cancel: "Cancel", pick: "Pick a photo", none: "No photos posted yet. Choose one from this phone.",
  saving: "Setting your profile picture…", done: "Profile picture updated.", failed: "That photo can't be used right now. Choose it from this phone instead.",
  past: "Past profile pictures", pastNone: "No past profile pictures yet.", deletePast: "Delete this picture", deleteTitle: "Delete this picture everywhere?",
  deleteText: "It is removed from DanzStak, including from your past profile pictures. Screenshots and copies saved outside DanzStak can't be recalled.",
  deleted: "Picture deleted.", deleteFailed: "That picture couldn't be deleted. Try again.", pictures: "Profile pictures of {name}"
};
let profilePhotoSheet = null;
// The big picture is a button: your own opens Change profile picture; someone else's opens their pictures (F4c) when
// they have one.
function markAvatarEditable(on, profile = window.danzstakCurrentProfile) {
  const avatar = document.getElementById("profileInitial");
  if (!avatar) return;
  avatar.classList.toggle("profile-avatar-editable", on);
  const label = on ? profileTranslate(profilePhotoWords.change) : profile?.picture ? profileTranslate(profilePhotoWords.pictures).replace("{name}", String(profile.name || "").trim()) : "";
  if (label) { avatar.tabIndex = 0; avatar.setAttribute("role", "button"); avatar.setAttribute("aria-label", label); avatar.removeAttribute("aria-hidden"); }
  else { avatar.removeAttribute("tabindex"); avatar.removeAttribute("role"); avatar.removeAttribute("aria-label"); avatar.setAttribute("aria-hidden", "true"); }
}
function profilePhotoMediaButton(field, label) {
  return [...mediaTools.querySelectorAll(`button[data-media-field="${field}"]`)].find(button => button.textContent === label);
}
function refreshOwnPictures(oldPicture, newPicture) {
  if (!newPicture) return;
  for (const image of document.querySelectorAll("img")) if (oldPicture && image.getAttribute("src") === oldPicture) image.src = newPicture;
  window.dispatchEvent(new CustomEvent("danzstak:profile-picture-changed", { detail: { picture: newPicture } }));
}
async function useDanzStakPhoto(post, status) {
  status.textContent = profileTranslate(profilePhotoWords.saving);
  const oldPicture = window.danzstakCurrentProfile?.picture || "";
  try {
    if (!window.danzstakCurrentProfile?.cloudProfile) throw new Error("not a cloud profile");
    let response = await profileFetch(post.mediaUrl, { mode: "cors", credentials: "omit" }).catch(() => null);
    if (!response?.ok && typeof refreshProfilePostMedia === "function") { const fresh = await refreshProfilePostMedia(post).catch(() => ""); if (fresh) response = await profileFetch(fresh, { mode: "cors", credentials: "omit" }).catch(() => null); }
    if (!response?.ok) throw new Error("photo unavailable");
    // Placed in the round box and saved as a cropped JPEG (F12), whatever type was posted.
    const profile = await placeProfilePicture(await response.blob());
    if (!profile) { status.textContent = profileTranslate(profilePhotoWords.pick); return; }
    applyProfile(profile);
    refreshOwnPictures(oldPicture, profile?.picture || "");
    profilePhotoSheet?.close();
    showProfileFeedback(profilePhotoWords.done);
  } catch { status.textContent = profileTranslate(profilePhotoWords.failed); }
}
// Move the current profile picture (F12): the new crop replaces it without adding a past picture.
async function moveProfilePicture(sheet) {
  const status = sheet.querySelector(".profile-photo-status"), oldPicture = window.danzstakCurrentProfile?.picture || "";
  try {
    const profile = await placeProfilePicture(await profilePictureFile(oldPicture), { avatarRecrop: true });
    if (!profile) return;
    applyProfile(profile);
    refreshOwnPictures(oldPicture, profile.picture || "");
    sheet.close();
    showProfileFeedback(profilePhotoWords.done);
  } catch (error) { status.textContent = error.message || profileTranslate(profilePhotoWords.failed); }
}
async function showDanzStakPhotos(sheet) {
  const grid = sheet.querySelector(".profile-photo-grid"), status = sheet.querySelector(".profile-photo-status");
  sheet.querySelector(".profile-photo-choices").hidden = true;
  grid.hidden = false; grid.replaceChildren(); status.textContent = profileTranslate(profilePhotoWords.pick);
  let posts = [];
  try {
    const response = await profileFetch(profileApi + "/secure-posts", { credentials: "include", cache: "no-store" });
    const data = response.ok ? await response.json() : {};
    const me = String(window.danzstakCurrentProfile?.memberId || "");
    posts = (data.posts || []).filter(post => post.mediaType === "image" && post.mediaUrl && (post.isOwner === true || (me && String(post.authorMemberId || post.userId || "") === me))).slice(0, 60);
  } catch { /* falls through to the empty line */ }
  if (!posts.length) { status.textContent = profileTranslate(profilePhotoWords.none); return; }
  for (const post of posts) {
    const tile = document.createElement("button");
    tile.type = "button"; tile.className = "profile-photo-tile";
    tile.setAttribute("aria-label", profileTranslate(profilePhotoWords.pick));
    const image = document.createElement("img"); image.src = post.mediaUrl; image.alt = ""; image.loading = "lazy"; image.referrerPolicy = "no-referrer";
    tile.append(image);
    tile.addEventListener("click", () => useDanzStakPhoto(post, status));
    grid.append(tile);
  }
}
// Directive F4c (owner 2026-11-19): "when a user clicks on the profile picture that is not the account owner they should
// be able to do a horizontal swipe to see previous profile pictures; if it's the account owner it should open to edit".
// A visitor's tap opens the member's pictures full screen, newest first, swiping sideways ("1 / N", ✕ / swipe down / Back
// close it). Until the server keeps a history (call-signaling deploy) the list is the current picture alone.
async function openProfilePictures() {
  const profile = window.danzstakCurrentProfile || {}, avatar = document.getElementById("profileInitial");
  const alt = profileTranslate(profilePhotoWords.pictures).replace("{name}", String(profile.name || "").trim());
  let items = profile.picture ? [{ type: "image", src: profile.picture, alt }] : [];
  try {
    const query = profile.isOwner ? "" : "?member=" + encodeURIComponent(String(profile.memberId || ""));
    const response = await profileFetch(profileApi + "/profiles/pictures" + query, { credentials: "include", cache: "no-store" });
    const pictures = response.ok ? (await response.json()).pictures || [] : [];
    if (pictures.length) items = pictures.map(picture => ({ type: "image", src: picture.url, alt }));
  } catch { /* the current picture alone */ }
  if (items.length) window.danzstakMediaViewer?.open(items, 0, { origin: avatar, axis: "x" });
}
// The owner's past pictures, each with Delete (Delete everywhere rules: confirmed, and copies outside can't be recalled).
async function showPastPictures(sheet) {
  const grid = sheet.querySelector(".profile-photo-grid"), status = sheet.querySelector(".profile-photo-status");
  sheet.querySelector(".profile-photo-choices").hidden = true;
  grid.hidden = false; grid.replaceChildren(); status.textContent = "";
  let pictures = [];
  try {
    const response = await profileFetch(profileApi + "/profiles/pictures", { credentials: "include", cache: "no-store" });
    pictures = response.ok ? ((await response.json()).pictures || []).filter(picture => !picture.current) : [];
  } catch { /* falls through to the empty line */ }
  if (!pictures.length) { status.textContent = profileTranslate(profilePhotoWords.pastNone); return; }
  for (const picture of pictures) {
    const tile = document.createElement("div");
    tile.className = "profile-photo-tile profile-past-picture";
    const image = document.createElement("img"); image.src = picture.url; image.alt = ""; image.loading = "lazy"; image.referrerPolicy = "no-referrer";
    const remove = document.createElement("button");
    remove.type = "button"; remove.className = "profile-past-delete"; remove.dataset.icon = "trash";
    remove.setAttribute("aria-label", profileTranslate(profilePhotoWords.deletePast)); remove.title = remove.getAttribute("aria-label");
    remove.addEventListener("click", async () => {
      if (!(await window.danzstakConfirm(profileTranslate(profilePhotoWords.deleteText), { title: profileTranslate(profilePhotoWords.deleteTitle), confirmLabel: profileTranslate(profilePhotoWords.deletePast), danger: true }))) return;
      remove.disabled = true;
      const response = await profileFetch(profileApi + "/profiles/pictures?id=" + encodeURIComponent(picture.id), { method: "DELETE", credentials: "include" }).catch(() => null);
      if (!response?.ok) { remove.disabled = false; status.textContent = profileTranslate(profilePhotoWords.deleteFailed); return; }
      tile.remove();
      status.textContent = profileTranslate(grid.children.length ? profilePhotoWords.deleted : profilePhotoWords.pastNone);
    });
    tile.append(image, remove);
    grid.append(tile);
  }
  window.danzstakIcons?.enhance?.(grid);
}
function openProfilePhotoSheet() {
  if (viewingOtherProfile) return;
  if (!profilePhotoSheet) {
    const sheet = document.createElement("dialog");
    sheet.className = "profile-photo-sheet"; sheet.setAttribute("aria-labelledby", "profilePhotoSheetTitle");
    sheet.innerHTML = '<h2 id="profilePhotoSheetTitle"></h2><div class="profile-photo-choices"><button type="button" data-choice="phone"></button><button type="button" data-choice="danzstak"></button><button type="button" data-choice="move"></button><button type="button" data-choice="past"></button><button type="button" data-choice="remove" class="is-danger"></button></div>'
      + '<p class="profile-photo-status" role="status"></p><div class="profile-photo-grid" hidden></div><button type="button" data-choice="cancel" class="profile-photo-cancel"></button>';
    sheet.addEventListener("click", event => {
      if (event.target === sheet) { sheet.close(); return; }
      const choice = event.target.closest("[data-choice]")?.dataset.choice;
      if (choice === "cancel") sheet.close();
      else if (choice === "phone") { sheet.close(); profilePhotoMediaButton("avatar", "Change Profile Photo")?.click(); }
      else if (choice === "remove") { sheet.close(); profilePhotoMediaButton("avatar", "Remove Profile Photo")?.click(); }
      else if (choice === "danzstak") void showDanzStakPhotos(sheet);
      else if (choice === "move") void moveProfilePicture(sheet);
      else if (choice === "past") void showPastPictures(sheet);
    });
    document.body.appendChild(sheet);
    profilePhotoSheet = sheet;
  }
  const sheet = profilePhotoSheet;
  sheet.querySelector("h2").textContent = profileTranslate(profilePhotoWords.change);
  for (const [choice, key] of [["phone", "phone"], ["danzstak", "danzstak"], ["move", "move"], ["past", "past"], ["remove", "remove"], ["cancel", "cancel"]]) sheet.querySelector(`[data-choice="${choice}"]`).textContent = profileTranslate(profilePhotoWords[key]);
  sheet.querySelector('[data-choice="remove"]').hidden = !window.danzstakCurrentProfile?.picture;
  sheet.querySelector('[data-choice="move"]').hidden = !window.danzstakCurrentProfile?.picture || !fitPictures();
  sheet.querySelector(".profile-photo-choices").hidden = false;
  const grid = sheet.querySelector(".profile-photo-grid"); grid.hidden = true; grid.replaceChildren();
  sheet.querySelector(".profile-photo-status").textContent = "";
  if (!sheet.open) sheet.showModal();
}
{
  const avatar = document.getElementById("profileInitial");
  const tapAvatar = () => { if (avatar.classList.contains("profile-avatar-editable")) openProfilePhotoSheet(); else if (viewingOtherProfile && window.danzstakCurrentProfile?.picture) void openProfilePictures(); };
  avatar?.addEventListener("click", tapAvatar);
  avatar?.addEventListener("keydown", event => { if ((event.key === "Enter" || event.key === " ") && avatar.getAttribute("role") === "button") { event.preventDefault(); tapAvatar(); } });
  if (!viewingOtherProfile) markAvatarEditable(true);
}
const coverElement = document.querySelector(".cover");
const repositionButton = document.createElement("button");
repositionButton.type = "button";
repositionButton.dataset.mediaField = "cover";
repositionButton.textContent = "Move to fit";
let coverPositionSaving = false;
const readLocalProfileMedia = () => { try { return JSON.parse(localStorage.getItem(profileMediaKey) || "{}"); } catch { return {}; } };
async function persistCoverPosition(position) {
  const p = fitPictures().normalize(position);
  if (window.danzstakCurrentProfile?.cloudProfile) return await saveProfilePlace("cover", p);
  const saved = readLocalProfileMedia();
  Object.assign(saved, { coverX: p.x, coverY: p.y, coverZoom: p.zoom });
  try { localStorage.setItem(profileMediaKey, JSON.stringify(saved)); }
  catch { throw new Error("Cover position could not be saved in this browser."); }
  return null;
}
async function moveProfileCover() {
  const fit = fitPictures();
  if (!fit || coverPositionSaving) return;
  if (!coverElement.classList.contains("has-photo")) { showProfileFeedback("Add a cover photo first.", { urgent: true }); return; }
  const cloud = window.danzstakCurrentProfile, local = readLocalProfileMedia();
  const url = cloud?.cloudProfile ? cloud.cover : local.cover;
  const previous = cloud?.cloudProfile ? profilePlace(cloud, "cover") : { x: local.coverX, y: local.coverY, zoom: local.coverZoom };
  const box = coverElement.getBoundingClientRect();
  const position = await fit.open({ src: url, aspect: box.width && box.height ? box.width / box.height : 3, position: previous, title: "Move your cover" });
  if (!position) return;
  coverPositionSaving = true;
  fit.apply(coverElement, position, url);
  try { const saved = await persistCoverPosition(position); if (saved) window.danzstakCurrentProfile = saved; }
  catch (error) { fit.apply(coverElement, previous, url); showProfileFeedback(error.message, { urgent: true }); }
  finally { coverPositionSaving = false; }
}
repositionButton.addEventListener("click", () => { void moveProfileCover(); });
mediaTools.appendChild(repositionButton);
const fitCoverButton = document.createElement("button");
fitCoverButton.type = "button";
fitCoverButton.dataset.mediaField = "cover";
fitCoverButton.textContent = "Fit Entire Cover";
async function toggleCoverFit() {
  if (!coverElement.classList.contains("has-photo")) { showProfileFeedback("Add a cover photo first.", { urgent: true }); return; }
  const saved = (() => { try { return JSON.parse(localStorage.getItem(profileMediaKey) || "{}"); } catch { return {}; } })();
  const cloud = window.danzstakCurrentProfile;
  const coverFit = !(cloud?.cloudProfile ? cloud.coverFit : saved.coverFit);
  fitCoverButton.disabled = true;
  try {
    if (cloud?.cloudProfile) await saveCloudProfile({ coverFit });
    saved.coverFit = coverFit;
    try { localStorage.setItem(profileMediaKey, JSON.stringify(saved)); } catch { /* Cloud save remains authoritative. */ }
    placeProfileCover(coverElement, { ...(cloud?.cloudProfile ? cloud : saved), coverFit });
    fitCoverButton.classList.toggle("active", coverFit);
    fitCoverButton.textContent = coverFit ? "Fill Cover Box" : "Fit Entire Cover";
  } catch (error) { showProfileFeedback(error.message, { urgent: true }); }
  finally { fitCoverButton.disabled = false; }
}
fitCoverButton.addEventListener("click", toggleCoverFit);
try {
  const savedCover = JSON.parse(localStorage.getItem(profileMediaKey) || "{}");
  fitCoverButton.classList.toggle("active", Boolean(savedCover.coverFit));
  fitCoverButton.textContent = savedCover.coverFit ? "Fill Cover Box" : "Fit Entire Cover";
} catch { /* Ignore corrupt local drafts. */ }
mediaTools.appendChild(fitCoverButton);
const videoButton = document.createElement("button");
videoButton.type = "button";
videoButton.dataset.mediaField = "video";
videoButton.textContent = "Add Profile Video";
videoButton.hidden = true;
const videoInput = document.createElement("input");
videoInput.dataset.mediaField = "video";
videoInput.type = "file";
videoInput.accept = "video/mp4,video/webm,video/quicktime";
videoInput.hidden = true;
videoButton.addEventListener("click", async () => {
  if (await window.danzstakConfirm("Confirm that you created this video and that any music in it is your original material. Standalone audio uploads are not allowed.", { title: "Use this video?", confirmLabel: "Choose video" })) videoInput.click();
});
videoInput.addEventListener("change", async () => {
  const file = videoInput.files[0];
  if (!file) return;
  if (!videoInput.accept.split(",").includes(file.type)) {
    showProfileFeedback("Profile videos must be MP4, WebM, or MOV.", { urgent: true });
    videoInput.value = "";
    return;
  }
  videoButton.disabled = true;
  removeVideoButton.disabled = true;
  videoButton.disabled = true;
  try {
    const mediaKey = await uploadCloudMedia(file);
    const response = await profileFetch(profileApi + "/profile-video", {
      method: "POST", credentials: "include", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mediaKey })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Profile video could not be saved");
    setProfileVideoControls(mediaKey);
    showProfileFeedback("Profile video saved. Open the Media tab to view it.");
  } catch (error) { showProfileFeedback(error.message, { urgent: true }); }
  finally { videoButton.disabled = false; removeVideoButton.disabled = false; videoInput.value = ""; }
});
mediaTools.append(videoButton, videoInput);
const removeVideoButton = document.createElement("button");
removeVideoButton.type = "button";
removeVideoButton.dataset.mediaField = "video";
removeVideoButton.textContent = "Remove Profile Video";
removeVideoButton.hidden = true;
removeVideoButton.addEventListener("click", async () => {
  if (!(await window.danzstakConfirm("This removes the video from your DanzStak profile.", { title: "Remove profile video?", confirmLabel: "Remove video", danger: true }))) return;
  removeVideoButton.disabled = true;
  try {
    const response = await profileFetch(profileApi + "/profile-video", {
      method: "POST", credentials: "include", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mediaKey: "" })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Profile video could not be removed");
    setProfileVideoControls("");
    showProfileFeedback("Profile video removed from your profile.");
  } catch (error) { showProfileFeedback(error.message, { urgent: true }); }
  finally { removeVideoButton.disabled = false; videoButton.disabled = false; }
});
mediaTools.appendChild(removeVideoButton);
let profileVideoControlsVersion = 0;
function setProfileVideoControls(mediaKey) {
  profileVideoControlsVersion++;
  videoButton.hidden = false;
  removeVideoButton.hidden = !mediaKey;
}
async function revealProfileVideoControls() {
  const version = ++profileVideoControlsVersion;
  try {
    const response = await profileFetch(profileApi + "/profile-video", { credentials: "include", cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    if (version !== profileVideoControlsVersion) return;
    setProfileVideoControls(data.mediaKey);
  } catch { /* Keep the existing controls when the lookup is unavailable. */ }
}

actions.insertAdjacentElement("afterend", mediaTools);
if (viewingOtherProfile) {
  editButton.hidden = true;
  mediaTools.hidden = true;
}
dashboardLink.hidden = viewingOtherProfile;

// UIKIT 4b (F9): the tabs are the kit's pill row. A kit block on a page that hasn't moved stays Day (.ds--day) until
// the whole profile moves, so it never turns dark on a light page.
const tabs = document.createElement("nav");
tabs.className = "ds ds--day ds-pills profile-tabs";
tabs.setAttribute("aria-label", "Profile sections");
tabs.setAttribute("role", "tablist");
for (const name of ["Posts", "About", "Friends", "Photos", "Videos", "More"]) {
  const tab = document.createElement("button");
  tab.type = "button";
  tab.textContent = name;
  tab.dataset.profileTab = name;
  tab.className = "ds-pill";
  tab.classList.toggle("active", name === "Posts");
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-selected", String(name === "Posts"));
  tab.tabIndex = name === "Posts" ? 0 : -1;
  if (name === "More") tab.hidden = true; // shown (as "Shop") only when the member has a shop
  tabs.appendChild(tab);
}
const tabMessage = document.createElement("div");
tabMessage.className = "profile-tab-message";
tabMessage.hidden = false;
tabMessage.setAttribute("role", "tabpanel");
tabMessage.setAttribute("aria-live", "polite");
details.insertAdjacentElement("beforebegin", tabs);
details.insertAdjacentElement("afterend", tabMessage);
details.hidden = true;

async function refreshProfilePostMedia(post) {
  if (typeof post?.refreshMedia === "function") {
    const mediaUrl = await post.refreshMedia().catch(() => "");
    if (mediaUrl) post.mediaUrl = mediaUrl;
    return mediaUrl || "";
  }
  if (!/^[a-f0-9-]{36}$/.test(String(post?.postId || ""))) return "";
  const response = await profileFetch(profileApi + "/secure-posts", { credentials: "include", cache: "no-store" }).catch(() => null);
  if (!response?.ok) return "";
  const data = await response.json().catch(() => ({}));
  const refreshed = (data.posts || []).find(candidate => candidate.postId === post.postId);
  if (!refreshed?.mediaUrl || !["image", "video"].includes(refreshed.mediaType)) return "";
  post.mediaUrl = refreshed.mediaUrl;
  post.mediaType = refreshed.mediaType;
  post.moreMediaUrls = Array.isArray(refreshed.moreMediaUrls) ? refreshed.moreMediaUrls : [];
  return post.mediaUrl;
}

function installProfilePostMedia(article, post) {
  const recovery = document.createElement("div");
  recovery.className = "profile-media-recovery";
  const copy = document.createElement("span");
  copy.textContent = profileTranslate("Media is temporarily unavailable.");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "secondary";
  retry.textContent = profileTranslate("Retry media");
  recovery.append(copy, retry);
  const insert = node => {
    const engagement = article.querySelector(".profile-post-engagement");
    const tools = article.querySelector(":scope > .profile-post-tools");
    if (engagement) engagement.before(node);
    else if (tools) tools.before(node);
    else article.appendChild(node);
  };
  const showRecovery = () => { article.querySelector(".profile-post-media")?.remove(); if (!recovery.parentNode) insert(recovery); };
  const install = async () => {
    retry.disabled = true;
    const mediaUrl = post.mediaUrl || await refreshProfilePostMedia(post);
    retry.disabled = false;
    if (!mediaUrl) { showRecovery(); return; }
    recovery.remove();
    const media = document.createElement(post.mediaType === "image" ? "img" : "video");
    media.className = "profile-post-media";
    media.addEventListener("error", () => { post.mediaUrl = ""; showRecovery(); }, { once: true });
    if (post.mediaType === "image") media.alt = post.content || "Profile post photo";
    else { media.preload = "metadata"; media.muted = true; media.playsInline = true; media.setAttribute("aria-label", post.content ? "Video: " + post.content : "Profile post video"); }
    media.src = mediaUrl;
    // Fix-it 18 (owner 2026-11-17): like a familiar feed. No browser controls (media-visibility.js autoplays muted at 50%
    // and adds the mute toggle); tap opens the photo or video whole, full screen.
    media.tabIndex = 0;
    media.setAttribute("role", "button");
    const openWhole = event => {
      if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
      if (event.target.closest?.(".danzstak-audio-toggle")) return;
      event.preventDefault();
      window.danzstakProfileDailies?.openMedia?.([{ mediaType: post.mediaType, mediaUrl, label: post.content || (post.mediaType === "video" ? profileTranslate("Profile post video") : profileTranslate("Profile post photo")) }], 0, media);
    };
    media.addEventListener("click", openWhole);
    media.addEventListener("keydown", openWhole);
    insert(media);
    // Owner 2026-11-22: a post can hold up to 20 photos, swiped sideways in one frame (post-photos.js).
    if (post.mediaType === "image" && post.moreMediaUrls?.length) window.danzstakPostPhotos?.mount(media, post.moreMediaUrls);
  };
  retry.addEventListener("click", () => { post.mediaUrl = ""; void install(); });
  void install();
}

// Owner 24 Dec (Facebook beside DanzStak: "Facebook is tight and danzstak has a garbage can taking up space"): the pencil
// and the bin no longer take a row of their own under every post. They sit in one ⋯ menu at the post's top right, as on
// Facebook, each with its icon and its word.
function installPostMenu(article, header, tools) {
  const t = word => profileTranslate(word);
  const iconFor = { edit: "pencil", trash: "trash-2" };
  for (const item of tools.querySelectorAll("button")) {
    const word = item.getAttribute("aria-label") || "";
    item.dataset.iconLayout = "label";
    item.setAttribute("role", "menuitem");
    item.replaceChildren();
    if (window.danzstakIcon) item.append(window.danzstakIcon(iconFor[item.dataset.icon] || item.dataset.icon));
    item.append(Object.assign(document.createElement("span"), { textContent: word }));
    delete item.dataset.icon;
    item.removeAttribute("title");
  }
  tools.setAttribute("role", "menu");
  tools.hidden = true;
  const more = document.createElement("button");
  more.type = "button";
  more.className = "profile-post-more";
  more.setAttribute("aria-haspopup", "menu");
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-label", t("Post options"));
  more.dataset.iconLayout = "label";
  if (window.danzstakIcon) more.append(window.danzstakIcon("ellipsis"));
  const close = () => { tools.hidden = true; more.setAttribute("aria-expanded", "false"); document.removeEventListener("click", outside, true); };
  const outside = event => { if (!tools.contains(event.target) && !more.contains(event.target)) close(); };
  more.addEventListener("click", () => {
    if (!tools.hidden) { close(); return; }
    tools.hidden = false; more.setAttribute("aria-expanded", "true");
    document.addEventListener("click", outside, true);
  });
  tools.addEventListener("click", event => { if (event.target.closest("button")) close(); });
  tools.addEventListener("keydown", event => { if (event.key === "Escape") { close(); more.focus(); } });
  header.append(more, tools);
}

function installOwnPostTools(article, post, text, tools) {
  const t = word => profileTranslate(word);
  const iconButton = (className, icon, label) => {
    const button = document.createElement("button");
    button.type = "button"; button.className = className; button.dataset.icon = icon;
    button.setAttribute("aria-label", t(label)); button.title = t(label);
    tools.appendChild(button);
    return button;
  };
  if (!post.sharedPostId) {
    const edit = iconButton("profile-post-edit", "edit", "Edit post");
    edit.addEventListener("click", () => {
      let editor = article.querySelector(".profile-post-editor");
      if (editor) { editor.hidden = !editor.hidden; if (!editor.hidden) editor.querySelector("textarea").focus(); return; }
      editor = document.createElement("div");
      editor.className = "profile-post-editor";
      const area = document.createElement("textarea");
      area.maxLength = 5000; area.value = String(post.content || "").trim() === "Shared media" ? "" : String(post.content || "");
      area.setAttribute("aria-label", t("Edit post text"));
      const row = document.createElement("div"); row.className = "profile-post-editor-actions";
      const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "secondary"; cancel.textContent = t("Cancel");
      const save = document.createElement("button"); save.type = "button"; save.className = "primary"; save.textContent = t("Save");
      cancel.dataset.iconLayout = save.dataset.iconLayout = "label"; // words, not icons
      row.append(cancel, save); editor.append(area, row);
      text.insertAdjacentElement("afterend", editor);
      area.focus();
      cancel.addEventListener("click", () => { editor.hidden = true; });
      save.addEventListener("click", async () => {
        const updated = area.value.trim();
        if (!updated) { area.setCustomValidity(t("Post text cannot be empty.")); area.reportValidity(); return; }
        area.setCustomValidity("");
        save.disabled = true;
        try {
          const response = await profileFetch(profileApi + "/secure-posts/" + encodeURIComponent(post.postId), {
            method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: updated, location: post.location || "" })
          });
          if (!response.ok) throw new Error();
          post.content = updated;
          text.hidden = false;
          window.danzstakRenderUserText?.(text, updated) || (text.textContent = updated);
          editor.hidden = true;
        } catch { showProfileFeedback(t("The edited post could not be saved. Please try again."), { urgent: true }); }
        finally { save.disabled = false; }
      });
    });
  }
  const remove = iconButton("profile-post-delete", "trash", "Delete post");
  remove.addEventListener("click", async () => {
    let mode = "remove_here";
    if (post.sharedPostId) {
      if (!(await window.danzstakConfirm(t("This removes only your share. The creator's original stays on DanzStak."), { title: t("Remove this share?"), confirmLabel: t("Remove from here"), danger: true }))) return;
    } else {
      mode = await window.danzstakChoose(t("Remove from here hides this original placement but keeps existing DanzStak shares. Delete everywhere removes the original, every DanzStak share, its media, links, and embeds. Screenshots or downloads made outside DanzStak cannot be recalled."), {
        title: t("What should DanzStak remove?"),
        choices: [{ value: "remove_here", label: t("Remove from here") }, { value: "delete_everywhere", label: t("Delete everywhere"), danger: true }]
      });
      if (!mode) return;
    }
    remove.disabled = true;
    try {
      const response = await profileFetch(profileApi + "/secure-posts/" + encodeURIComponent(post.postId), {
        method: "DELETE", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || t("The post could not be deleted from the server."));
      article.remove();
    } catch (error) { showProfileFeedback(error.message, { urgent: true }); }
    finally { remove.disabled = false; }
  });
}

function profilePostCard(post) {
  const article = document.createElement("article");
  article.className = "profile-post-card";
  window.danzstakPostPhotos?.presetShape?.(article, post.mediaRatio); // F22: the frame is right before the media loads
  if (post.postId) {
    article.dataset.postId = post.postId;
    article.dataset.isOwner = String(post.isOwner === true);
    article.dataset.viewCount = String(post.viewCount || 0);
    article.dataset.shareCount = String(Math.max(0, Number(post.shareCount) || 0));
    article.dataset.audience = post.audience || "public";
  }
  const currentProfile = window.danzstakCurrentProfile || {};
  const header = document.createElement("header");
  header.className = "profile-post-header";
  // B5: a post by the person whose profile this is may borrow their photo and name; someone else's post never does.
  const postAuthorId = String(post.authorMemberId || post.userId || "");
  const byProfileOwner = !postAuthorId || postAuthorId === String(currentProfile.memberId || "");
  const authorPicture = String(post.authorPicture || (byProfileOwner ? currentProfile.picture : "") || "").trim();
  const authorName = String(post.authorName || (byProfileOwner ? currentProfile.name : "") || "DanzStak member").trim() || "DanzStak member";
  const avatar = document.createElement(authorPicture ? "img" : "span");
  avatar.className = "profile-post-avatar";
  if (authorPicture) {
    avatar.alt = "";
    avatar.src = authorPicture;
    avatar.referrerPolicy = "no-referrer";
    window.danzstakIdentityMedia?.install(avatar, { name: authorName, picture: authorPicture });
  } else {
    avatar.textContent = authorName.charAt(0).toUpperCase() || "D";
    avatar.setAttribute("aria-hidden", "true");
  }
  const authorDetails = document.createElement("div");
  authorDetails.className = "profile-post-author-details";
  const author = document.createElement("strong");
  author.className = "profile-post-author";
  author.textContent = authorName;
  const meta = document.createElement("div");
  meta.className = "profile-post-meta";
  const time = document.createElement("time");
  if (!window.danzstakTimeLabel?.paint(time, post.createdAt)) time.textContent = profileTranslate("now"); // B4: "2d", as in Mix
  const audience = document.createElement("span");
  audience.textContent = post.audience === "private" ? "Just me" : post.audience === "friends" ? "Friends" : "Public";
  meta.append(time, document.createTextNode(" · "), audience);
  // T2a (owner 2026-11-18): the author's photo and name open their profile, like everywhere else (real links, 44px).
  const authorId = postAuthorId || String(currentProfile.memberId || "");
  const ownWall = currentProfile.isOwner === true && (!authorId || authorId === String(currentProfile.memberId || ""));
  const authorHref = ownWall ? "profile.html" : /^[a-f0-9-]{36}$/i.test(authorId) ? "profile.html?member=" + encodeURIComponent(authorId) : "";
  if (authorHref) {
    const avatarLink = document.createElement("a");
    avatarLink.className = "profile-post-avatar-link";
    avatarLink.href = authorHref;
    avatarLink.tabIndex = -1; // the name link below is the one keyboard and screen-reader stop
    avatarLink.setAttribute("aria-hidden", "true");
    avatarLink.append(avatar);
    const authorLink = document.createElement("a");
    authorLink.className = "profile-post-author-link";
    authorLink.href = authorHref;
    authorLink.setAttribute("aria-label", profileTranslate("Open {name} profile").replace("{name}", authorName));
    authorLink.append(author);
    authorDetails.append(authorLink, meta);
    header.append(avatarLink, authorDetails);
  } else {
    authorDetails.append(author, meta);
    header.append(avatar, authorDetails);
  }
  const text = document.createElement("p");
  text.className = "profile-post-content";
  const postContent = String(post.content || "Shared media");
  window.danzstakRenderUserText?.(text, post.content || "Shared media") || (text.textContent = postContent);
  // A photo or video posted without words carries the filler "Shared media": show the media alone (owner 2026-11-22).
  if (post.mediaType && postContent.trim() === "Shared media") text.hidden = true;
  article.append(header, text);
  if (postContent.trim().length > 280) {
    text.classList.add("is-collapsed");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "profile-post-text-toggle";
    toggle.textContent = profileTranslate("See more");
    toggle.setAttribute("aria-expanded", "false");
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      text.classList.toggle("is-collapsed", expanded);
      toggle.textContent = profileTranslate(expanded ? "See more" : "See less");
    });
    article.appendChild(toggle);
  }
  if ((post.postId || typeof post.refreshMedia === "function") && ["image", "video"].includes(post.mediaType)) installProfilePostMedia(article, post);
  else if (post.mediaUrl && ["image", "video"].includes(post.mediaType)) {
    const media = document.createElement(post.mediaType === "image" ? "img" : "video");
    media.className = "profile-post-media"; media.src = post.mediaUrl;
    if (post.mediaType === "image") media.alt = post.content || "Profile post photo";
    else { media.preload = "metadata"; media.muted = true; media.playsInline = true; media.setAttribute("aria-label", post.content ? "Video: " + post.content : "Profile post video"); }
    article.appendChild(media);
  }
  const tools = document.createElement("div");
  tools.className = "profile-post-tools";
  window.danzstakRenderSharedPost?.(article, post);
  window.danzstakRenderMediaTags?.(article, post);
  // Fix-it 18 (owner 2026-11-17): no big text buttons on the profile. The post is already in context (no open-in-Mix link),
  // Featured is gone from profiles (no feature toggle), and removing someone else's wall post is a slim icon.
  if (post.canRemoveFromProfile === true && post.postId) {
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "profile-wall-remove";
    remove.dataset.icon = "trash";
    remove.setAttribute("aria-label", profileTranslate("Remove from my profile"));
    remove.title = remove.getAttribute("aria-label");
    remove.addEventListener("click", async () => {
      if (!(await window.danzstakConfirm("The post will no longer appear on your profile.", { title: "Remove this post from your profile?", confirmLabel: "Remove post", danger: true }))) return;
      remove.disabled = true;
      try {
        const response = await profileFetch(profileApi + "/secure-posts/" + encodeURIComponent(post.postId), { method: "DELETE", credentials: "include" });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "The post could not be removed.");
        article.remove();
      } catch (error) { showProfileFeedback(error.message, { urgent: true }); }
      finally { remove.disabled = false; }
    });
    tools.appendChild(remove);
  }
  // Owner 2026-12-08 ("posts that I can not edit or delete"): your own posts on your own profile get Edit and Delete,
  // the same choices as Mix (Remove from here / Delete everywhere).
  if (post.isOwner === true && post.postId && !viewingOtherProfile) installOwnPostTools(article, post, text, tools);
  if (tools.childElementCount) installPostMenu(article, header, tools);
  window.danzstakEnhanceProfilePost?.(article, post);
  return article;
}

function profileWallComposer(profile) {
  const section = document.createElement("section");
  section.className = "profile-wall-composer";
  if (!profile.canPostToProfile && profile.isOwner !== true) {
    // Fix-it 18: no instructional copy where there is nothing to do; a visitor who can't post simply sees no composer.
    section.hidden = true;
    return section;
  }
  section.classList.toggle("profile-wall-composer-owner", profile.isOwner === true);
  const compact = document.createElement("div");
  compact.className = "profile-create-row";
  const compactAvatar = document.createElement("span");
  compactAvatar.className = "profile-create-avatar";
  compactAvatar.textContent = String(profile.isOwner ? profile.name || "" : "").trim().charAt(0).toUpperCase() || "·"; // never the DanzStak "D"
  compactAvatar.setAttribute("aria-hidden", "true");
  let compactPhoto = null;
  const installCompactAvatar = viewer => {
    const name = String(viewer?.name || "DanzStak member");
    const picture = String(viewer?.picture || "");
    if (!picture) { compactAvatar.textContent = name.charAt(0).toUpperCase() || "D"; return; }
    if (compactPhoto) { compactPhoto.src = picture; return; }
    const image = document.createElement("img");
    image.className = compactAvatar.className;
    image.src = picture;
    image.alt = "";
    image.referrerPolicy = "no-referrer";
    window.danzstakIdentityMedia?.install(image, viewer);
    compactAvatar.replaceWith(image);
    compactPhoto = image;
  };
  // Owner 2026-11-30: he set a profile photo and the composer under it still showed the black "S". The composer's
  // picture was chosen once, when the wall was drawn; it now follows a changed picture too.
  if (profile.isOwner) window.addEventListener("danzstak:profile-picture-changed", event => {
    const picture = String(event.detail?.picture || "");
    if (picture && section.isConnected) installCompactAvatar({ ...profile, picture });
  });
  // Owner 2026-11-18: the composer shows the member's own profile photo. The wall can render before the profile
  // photo arrives, so the owner's photo is fetched too when it isn't in hand yet.
  // (Installed below, once the placeholder is in the row: replaceWith() on a detached element silently did nothing, so
  // the owner saw their initial instead of their photo whenever the photo was already known — owner 2026-11-19.)
  const opener = document.createElement("button");
  opener.type = "button";
  opener.className = "profile-create-opener";
  opener.textContent = profile.isOwner ? "What’s on your mind?" : `Write something to ${profile.name || "this member"}…`;
  opener.setAttribute("aria-expanded", "false");
  compact.append(compactAvatar, opener);
  if (profile.isOwner && profile.picture) installCompactAvatar(profile);
  else profileFetch(profileApi + "/profiles", { credentials: "include", cache: "no-store" })
    .then(async response => { if (response.ok) installCompactAvatar((await response.json()).profile || {}); })
    .catch(() => {});

  const shortcuts = document.createElement("div");
  shortcuts.className = "profile-create-shortcuts";
  const form = document.createElement("form");
  form.className = "profile-create-form";
  form.hidden = true;
  const textarea = document.createElement("textarea");
  textarea.name = "content";
  textarea.maxLength = 5000;
  textarea.placeholder = profile.isOwner ? "What’s on your mind?" : `Write something to ${profile.name || "this member"}…`;
  textarea.setAttribute("aria-label", textarea.placeholder);
  const audience = document.createElement("select");
  audience.name = "audience";
  audience.setAttribute("aria-label", "Who can see this post");
  for (const [value, label] of [["public", "Public"], ["friends", "Friends"], ["private", "Just me"]]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    audience.appendChild(option);
  }
  if (!profile.isOwner) { audience.value = "public"; audience.hidden = true; }
  const mediaInput = document.createElement("input");
  mediaInput.type = "file";
  mediaInput.dataset.trimScreenshots = ""; // spec 46 (videos pass through untouched)
  mediaInput.accept = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime";
  mediaInput.multiple = true; // owner 2026-11-22: several photos at once, up to 20 in one post (post-photos.js)
  mediaInput.hidden = true;
  const preview = document.createElement("div");
  preview.className = "profile-create-preview";
  preview.hidden = true;
  let selectedMedia = null;
  const clearMedia = () => {
    if (selectedMedia?.previewUrl) URL.revokeObjectURL(selectedMedia.previewUrl);
    selectedMedia?.more?.forEach(item => URL.revokeObjectURL(item.url));
    selectedMedia = null;
    mediaInput.value = "";
    preview.replaceChildren();
    preview.hidden = true;
  };
  mediaInput.addEventListener("change", () => {
    let file = mediaInput.files?.[0], more = [];
    if (!file) return;
    // Several chosen: the photos among them make one photo post (a video posts on its own).
    if (mediaInput.files.length > 1 && window.danzstakPostPhotos) {
      const { photos, dropped } = window.danzstakPostPhotos.pick(mediaInput.files);
      if (dropped) showProfileFeedback(window.danzstakPostPhotos.tooMany(), { urgent: true });
      if (photos.length) [file, ...more] = photos;
    }
    const mediaType = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "";
    if (!mediaType || mediaType === "video" && file.size > 100 * 1024 * 1024) {
      mediaInput.value = "";
      showProfileFeedback(mediaType === "video" ? "Video must be smaller than 100 MB." : "Choose a supported photo or video.", { urgent: true });
      return;
    }
    clearMedia();
    selectedMedia = { file, mediaType, previewUrl: URL.createObjectURL(file), more: more.map(photo => ({ file: photo, url: URL.createObjectURL(photo) })) };
    let media = document.createElement(mediaType === "image" ? "img" : "video");
    media.src = selectedMedia.previewUrl;
    media.alt = "";
    if (mediaType === "video") { media.controls = true; media.muted = true; media.playsInline = true; }
    if (selectedMedia.more.length) {
      const strip = document.createElement("div");
      strip.className = "post-photos-picked";
      for (const url of [selectedMedia.previewUrl, ...selectedMedia.more.map(item => item.url)]) {
        const thumb = document.createElement("img");
        thumb.src = url; thumb.alt = "";
        strip.append(thumb);
      }
      const count = document.createElement("p");
      count.className = "post-photos-picked-count";
      count.textContent = profileTranslate("{count} photos").replace("{count}", String(selectedMedia.more.length + 1));
      media = document.createElement("div");
      media.append(strip, count);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "secondary";
    remove.textContent = "Remove media";
    remove.addEventListener("click", clearMedia);
    // Owner 2026-11-22: the member chooses the album the photos or video go into (default: Mobile/Computer uploads).
    selectedMedia.albumChoice = window.danzstakPostPhotos?.albumChoice?.() || null;
    preview.append(media, ...(selectedMedia.albumChoice ? [selectedMedia.albumChoice.element] : []), remove);
    preview.hidden = false;
    form.hidden = false;
    opener.setAttribute("aria-expanded", "true");
  });
  // Owner 12 Dec ("UNISON throughout"): the same as Mix's composer, each a drawn icon with its word under it, beside the
  // "What's on your mind?" field (they were two small icons alone on a row of their own, 40px tall).
  const shortcut = (control, label, icon, word) => {
    control.className = "profile-create-shortcut";
    control.dataset.iconLayout = "label"; // icon-buttons.js leaves the icon and the word as they are
    control.setAttribute("aria-label", profileTranslate(label)); control.title = profileTranslate(label);
    const text = document.createElement("span"); text.className = "profile-create-word"; text.textContent = profileTranslate(word);
    if (window.danzstakIcon) control.append(window.danzstakIcon(icon));
    control.append(text);
    shortcuts.appendChild(control);
    return control;
  };
  // Audit E9 (2026-11-19): one Photo/video button. "Add a video" opened the same picker as the button beside it.
  const photoButton = shortcut(document.createElement("button"), "Add a photo or video", "image", "Photo");
  photoButton.type = "button";
  photoButton.addEventListener("click", () => { mediaInput.accept = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"; mediaInput.click(); });
  const eventLink = shortcut(document.createElement("a"), "Add an event", "calendar", "Event");
  eventLink.href = "feed.html?view=feed#events";

  const certifyLabel = document.createElement("label");
  const certify = document.createElement("input");
  certify.type = "checkbox";
  certify.required = true;
  certifyLabel.className = "profile-wall-certify";
  certifyLabel.append(certify, document.createTextNode("This is my original content and may be shared on DanzStak."));
  const formActions = document.createElement("div");
  formActions.className = "profile-create-form-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "secondary";
  cancel.textContent = "Cancel";
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "button";
  submit.textContent = "Post";
  const status = document.createElement("p");
  status.className = "muted profile-create-status";
  status.setAttribute("role", "status");
  formActions.append(cancel, submit);
  form.append(textarea, audience, mediaInput, preview, certifyLabel, formActions, status);
  const closeForm = () => {
    form.hidden = true;
    opener.setAttribute("aria-expanded", "false");
    textarea.value = "";
    certify.checked = false;
    status.textContent = "";
    clearMedia();
  };
  opener.addEventListener("click", () => {
    form.hidden = !form.hidden;
    opener.setAttribute("aria-expanded", String(!form.hidden));
    if (!form.hidden) textarea.focus();
  });
  cancel.addEventListener("click", closeForm);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!textarea.value.trim() && !selectedMedia) return textarea.focus();
    if (!form.reportValidity()) return;
    submit.disabled = true; status.textContent = "Posting…";
    let uploadedMediaKey = "", uploadedMoreKeys = [];
    try {
      let mediaKey = "", mediaType = "", mediaRatio = 0; // the media's own shape, kept with the post (F22: nothing jumps)
      if (selectedMedia) {
        mediaRatio = await (window.danzstakPostPhotos?.shapeOf?.(selectedMedia.file) || 0);
        const ticketResponse = await profileFetch(profileApi + "/stories", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentType: selectedMedia.file.type, purpose: "post" }) }, 15000);
        const ticket = await ticketResponse.json().catch(() => ({}));
        if (!ticketResponse.ok || !ticket.uploadUrl || !ticket.mediaKey) throw new Error(ticket.error || "Media upload could not start.");
        const uploadDeadline = Math.max(120000, Math.ceil(selectedMedia.file.size / (64 * 1024)) * 1000);
        const uploadResponse = await profileFetch(ticket.uploadUrl, { method: "PUT", headers: { "Content-Type": selectedMedia.file.type }, body: selectedMedia.file }, uploadDeadline);
        if (!uploadResponse.ok) throw new Error("Media upload failed.");
        mediaKey = ticket.mediaKey;
        mediaType = ticket.mediaType;
        uploadedMediaKey = mediaKey;
        if (mediaType === "image" && selectedMedia.more?.length && window.danzstakPostPhotos) uploadedMoreKeys = await window.danzstakPostPhotos.upload(selectedMedia.more.map(item => item.file), profileFetch);
      }
      // T0-A1: every posted video goes to The Roll (the server also adds Dailies by itself).
      const body = { content: textarea.value.trim() || "Shared media", audience: audience.value, originalContentCertified: true, mediaKey, mediaType, reel: mediaType === "video", ...(mediaKey ? { uploadSource: window.danzstakPostPhotos?.uploadSource?.(), ...(mediaRatio ? { mediaRatio } : {}), ...(selectedMedia?.albumChoice?.value() ? { albumId: selectedMedia.albumChoice.value() } : {}) } : {}) };
      if (!profile.isOwner) body.profileMemberId = profile.memberId;
      const response = await profileFetch(profileApi + "/secure-posts", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(uploadedMoreKeys.length ? { ...body, moreMediaKeys: uploadedMoreKeys } : body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The post could not be published.");
      uploadedMediaKey = "";
      const moreKeys = uploadedMoreKeys; uploadedMoreKeys = [];
      // An Auth API from before multi-photo posts keeps only the first photo: the others become their own posts.
      if (moreKeys.length) await window.danzstakPostPhotos.attach(data, moreKeys, body, profileFetch);
      closeForm();
      showProfileFeedback("Posted to this profile.");
      await loadProfilePosts(false);
    } catch (error) {
      if (uploadedMediaKey) profileFetch(profileApi + "/stories", { method: "POST", credentials: "include", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "discard", mediaKey: uploadedMediaKey }) }, 5000).catch(() => {});
      if (uploadedMoreKeys.length) window.danzstakPostPhotos?.discard(uploadedMoreKeys, profileFetch);
      status.textContent = error.message;
    }
    finally { submit.disabled = false; }
  });
  compact.append(shortcuts);
  section.append(compact, form);
  return section;
}

const profileTabRoutes = new Map([
  ["posts", "Posts"], ["about", "About"], ["friends", "Friends"], ["photos", "Photos"], ["videos", "Videos"], ["more", "More"],
  ["shop", "More"]
]);
function requestedProfileTab() {
  return profileTabRoutes.get(String(window.location?.hash || "").replace(/^#/, "").toLowerCase()) || "Posts";
}
function requestedProfileMoreSection() {
  const route = String(window.location?.hash || "").replace(/^#/, "").toLowerCase();
  return new Map([["shop", "Shop"]]).get(route) || "";
}

let profileTabVersion = 0;
async function loadProfilePosts(mediaOnly = false, collection = "posts", mediaType = "") {
  const version = profileTabVersion;
  tabMessage.textContent = mediaOnly ? "Loading media…" : "Loading posts…";
  try {
    const response = await profileFetch(profileApi + "/secure-posts", { credentials: "include", cache: "no-store" });
    if (!response.ok) throw new Error("Profile posts could not be loaded");
    const data = await response.json();
    if (version !== profileTabVersion) return;
    const profileMemberId = String(window.danzstakCurrentProfile?.memberId || "");
    globalThis.danzstakVideoCrop?.learn(data.posts); // videos framed to their picture (video-crop.js)
    let posts = window.danzstakProfileCollections.select(data.posts || [], collection, "", !viewingOtherProfile, new Date(), profileMemberId);
    // F1: the media viewer swipes through every photo/video this member posted, not only the drawn ones.
    window.danzstakProfilePosts = posts.map(post => ({ ...post, byProfileOwner: String(post.userId || "") === profileMemberId }));
    if (mediaOnly) posts = posts.filter(post => post.mediaUrl && ["image", "video"].includes(post.mediaType) && (!mediaType || post.mediaType === mediaType));
    tabMessage.replaceChildren();
    if (collection === "posts" && !mediaOnly && window.danzstakCurrentProfile && typeof profileWallComposer === "function") tabMessage.appendChild(profileWallComposer(window.danzstakCurrentProfile));
    if (collection !== "posts") {
      const note = document.createElement("p"); note.className = "muted";
      note.textContent = collection === "memories" ? "Only you can see this Memories view. These are your posts from this day in previous years; their original audiences stay unchanged." : "Featured posts keep their original audience. Highlighting a post does not make it public.";
      tabMessage.appendChild(note);
      if (!posts.length) { const empty = document.createElement("p"); empty.textContent = collection === "memories" ? "No memories from this day yet." : "No featured posts to show yet."; tabMessage.appendChild(empty); }
    }
    // Owner 2026-11-18: the Videos tab is videos only (no captions, likes or comments); tap → full-screen vertical player.
    // Owner 2026-11-18: Photos the same way: photos only, tap → full screen, scroll through all of them.
    const videoGrid = mediaOnly && (mediaType === "video" || mediaType === "image") && window.danzstakProfileVideos ? window.danzstakProfileVideos.createGrid({ kind: mediaType }) : null;
    const addVideo = item => { if (!videoGrid) return false; videoGrid.add(item); if (videoGrid.items.length && !videoGrid.element.isConnected) tabMessage.appendChild(videoGrid.element); return true; };
    for (const post of posts) {
      if (!addVideo({ mediaUrl: post.mediaUrl, content: post.content || "", refresh: () => refreshProfilePostMedia(post) })) { tabMessage.appendChild(profilePostCard(post)); continue; }
      // Every photo of a multi-photo post is its own tile in Photos (owner 2026-11-22).
      if (mediaType === "image") (post.moreMediaUrls || []).forEach((mediaUrl, index) => addVideo({ mediaUrl, content: post.content || "", refresh: async () => { await refreshProfilePostMedia(post); return post.moreMediaUrls?.[index] || ""; } }));
    }
    if (mediaOnly && mediaType !== "image") {
      const params = new URLSearchParams();
      const profileMemberId = String(window.danzstakCurrentProfile?.memberId || "");
      if (viewingOtherProfile && /^[a-f0-9-]{36}$/.test(profileMemberId)) params.set("member", profileMemberId);
      const refreshProfileVideo = async () => {
        const refreshedResponse = await profileFetch(profileApi + "/profile-video?" + params, { credentials: "include", cache: "no-store" }).catch(() => null);
        if (!refreshedResponse?.ok) return "";
        const refreshed = await refreshedResponse.json().catch(() => ({}));
        return refreshed.mediaUrl || "";
      };
      const profileVideoCard = mediaUrl => addVideo({ mediaUrl, content: "Profile video", refresh: refreshProfileVideo }) ? videoGrid.element : profilePostCard({ content: "Profile video", mediaType: "video", mediaUrl, refreshMedia: refreshProfileVideo });
      const videoResponse = await profileFetch(profileApi + "/profile-video?" + params, { credentials: "include", cache: "no-store" });
      if (version !== profileTabVersion) return;
      if (!videoResponse.ok && videoResponse.status !== 404) throw new Error("Profile video is temporarily unavailable.");
      if (videoResponse.ok) {
        const stored = await videoResponse.json();
        if (version !== profileTabVersion) return;
        if (stored.mediaUrl) {
          { const card = profileVideoCard(stored.mediaUrl); if (!card.isConnected) tabMessage.appendChild(card); }
        } else if (stored.mediaKey && !viewingOtherProfile) {
          const viewResponse = await profileFetch(profileApi + "/stories", {
            method: "POST", credentials: "include", cache: "no-store",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "view", mediaKey: stored.mediaKey, mediaType: "video" })
          });
          if (viewResponse.ok) {
            const view = await viewResponse.json();
            if (version !== profileTabVersion) return;
            { const card = profileVideoCard(view.mediaUrl); if (!card.isConnected) tabMessage.appendChild(card); }
          }
        }
      }
    }
    // Fix-it 18: an empty wall says so in one friendly line, below the composer and any Dailies.
    if (!posts.length && !mediaOnly && collection === "posts" && tabMessage.childElementCount) { const empty = document.createElement("p"); empty.className = "profile-empty-wall"; empty.textContent = profileTranslate("No posts yet"); tabMessage.appendChild(empty); return; }
    if (!posts.length && !tabMessage.childElementCount) { tabMessage.textContent = mediaOnly ? `No ${mediaType === "image" ? "photos" : mediaType === "video" ? "videos" : "photos or videos"} to show yet.` : "No posts to show yet."; if (!mediaOnly) return; }
    // Queue 5a2 (an empty grid still gets the Albums row: photos can live only in albums): the Photos and Videos tabs get the Albums row and album pages (assets/profile-albums.js).
    if (mediaOnly && version === profileTabVersion && typeof CustomEvent === "function") window.dispatchEvent(new CustomEvent("danzstak:profile-media-tab", { detail: { mediaType, container: tabMessage } }));
  } catch (error) {
    if (version !== profileTabVersion) return;
    if (tabMessage.childElementCount) {
      const notice = document.createElement("p");
      notice.className = "muted";
      notice.textContent = "Some profile media could not be loaded. Reopen Media to retry.";
      tabMessage.appendChild(notice);
    } else tabMessage.textContent = error.message;
  }
}

// The Friends tab opens the one Friends screen (5a3) on a tap; selected from the keyboard it shows one row that goes
// there. Requests, friends and "Things in common" live on that screen only (UIKIT 4a), never a second copy here.
function showProfileFriendsLink() {
  const row = document.createElement("a");
  row.className = "ds ds--day ds-linkrow profile-friends-link";
  row.href = friendsScreenUrl();
  const label = document.createElement("span");
  label.textContent = profileTranslate(viewingOtherProfile && !window.danzstakCurrentProfile?.isOwner ? "See their friends" : "See all your friends");
  row.append(window.danzstakIcon?.("users") || "", label, window.danzstakIcon?.("chevron-right") || "");
  tabMessage.replaceChildren(row);
}

let profileShop = null;
// Owner 2026-11-18: the Shop tab looks like the member's shop: a shop header, then the products as a 2-column grid
// of square photos with title, price and shipping. Tap a product to open it. Every word and image is the seller's.
function renderProfileShop(shop = {}, profile = {}) {
  const own = profile.isOwner === true;
  const money = cents => new Intl.NumberFormat(document.documentElement.lang || undefined, { style: "currency", currency: "USD" }).format(Math.max(0, Number(cents || 0)) / 100);
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const root = el("section", "profile-shop"); root.setAttribute("aria-label", profileTranslate("Shop"));
  const head = el("header", "profile-shop-head");
  const kicker = el("p", "profile-shop-kicker", `${shop.name || profile.name || ""} · ${profileTranslate("Shop")}`.toUpperCase());
  head.append(kicker);
  if (own) {
    const manage = el("a", "ds-icon-button profile-shop-manage"); manage.href = "store.html?manage=1";
    manage.setAttribute("aria-label", profileTranslate("Manage shop")); manage.title = manage.getAttribute("aria-label");
    manage.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    head.append(manage);
  }
  root.append(head);
  if (shop.description) root.append(el("p", "profile-shop-about", shop.description));
  const products = (shop.products || []).filter(item => own || item.available);
  if (!products.length) { root.append(el("p", "profile-shop-empty", profileTranslate(own ? "No products yet. Add your first one in Manage shop." : "Nothing for sale right now."))); return root; }
  const grid = el("div", "profile-shop-grid");
  for (const item of products) {
    const card = el("a", "profile-shop-card"); card.href = `product.html?id=${encodeURIComponent(item.id)}`;
    const frame = el("span", "profile-shop-image");
    if (item.imageUrl) { const image = document.createElement("img"); image.src = item.imageUrl; image.alt = ""; image.loading = "lazy"; image.decoding = "async"; image.referrerPolicy = "no-referrer"; image.addEventListener("error", () => image.remove(), { once: true }); frame.append(image); }
    const badge = !item.available ? (own && item.status === "draft" ? "DRAFT" : "SOLD OUT") : "";
    if (badge) frame.append(el("span", "profile-shop-badge", profileTranslate(badge)));
    card.append(frame, el("strong", "profile-shop-title", item.title));
    card.append(el("span", "profile-shop-detail", item.shippingCents ? `+${money(item.shippingCents)} ${profileTranslate("shipping")}` : profileTranslate("Free shipping")));
    card.append(el("span", "profile-shop-price", money(item.priceCents)));
    grid.append(card);
  }
  root.append(grid);
  return root;
}

// Owner 2026-11-18 (profile screenshot): "The big white space should be the user's shop with a preview."
// The empty space beside the avatar, under the cover, shows the shop name and up to 3 product photos; tapping it
// opens the Shop tab. Only items for sale with a photo; nothing is shown when there are none.
function renderProfileShopPreview(shop = {}, profile = {}, shopTab = null) {
  document.querySelector(".profile-shop-preview")?.remove();
  const items = (shop?.products || []).filter(item => item.available && item.imageUrl).slice(0, 3);
  const avatar = document.getElementById("profileInitial");
  if (!avatar) return null;
  // Owner 2026-11-18: no shop items → the space holds a photo the member picks ("a picture of their dog or
  // something"); the owner is asked to fill it (photo or shop). Visitors see the photo, or nothing.
  if (!items.length) return renderProfileShowcase(shop, profile);
  const preview = document.createElement("button");
  preview.type = "button"; preview.className = "profile-shop-preview";
  const name = String(shop.name || profile.name || "").trim();
  preview.setAttribute("aria-label", `${profileTranslate("Open shop")}: ${name}`);
  const label = document.createElement("span"); label.className = "profile-shop-preview-label";
  const title = document.createElement("strong"); title.textContent = name; title.setAttribute("data-no-translate", "");
  const kicker = document.createElement("span"); kicker.textContent = `${profileTranslate("Shop")} ›`;
  label.append(kicker, title);
  const strip = document.createElement("span"); strip.className = "profile-shop-preview-items"; strip.setAttribute("aria-hidden", "true");
  for (const item of items) {
    const image = document.createElement("img"); image.src = item.imageUrl; image.alt = ""; image.loading = "lazy"; image.decoding = "async"; image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => image.remove(), { once: true });
    strip.append(image);
  }
  preview.append(label, strip);
  preview.addEventListener("click", () => {
    const tab = shopTab || tabs.querySelector('[data-profile-tab="More"]');
    tab?.click();
    tabs.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  placeProfileBand(preview);
  return preview;
}

// The photo under the name is drawn 16:7 (profile-shop.css); its preview uses the same box.
const showcaseAspect = () => { const frame = document.querySelector(".profile-showcase-frame")?.getBoundingClientRect(); return frame?.width && frame.height ? frame.width / frame.height : 16 / 7; };
function renderProfileShowcase(shop, profile = {}) {
  document.querySelector(".profile-shop-preview")?.remove();
  const avatar = document.getElementById("profileInitial");
  const owner = profile.isOwner === true && !viewingOtherProfile;
  const photo = String(profile.showcase || "").trim();
  if (!avatar || (!photo && !owner)) return null;
  const box = document.createElement("div");
  box.className = "profile-shop-preview profile-showcase";
  const picker = document.createElement("input");
  picker.type = "file"; picker.accept = "image/jpeg,image/png,image/webp,image/gif"; picker.hidden = true; picker.dataset.trimScreenshots = "";
  picker.setAttribute("aria-label", profileTranslate("Choose a photo for this space"));
  const save = async changes => {
    box.setAttribute("aria-busy", "true");
    try {
      const saved = await saveCloudProfile(changes);
      const next = { ...(window.danzstakCurrentProfile || profile), ...(saved || {}) };
      window.danzstakCurrentProfile = next;
      renderProfileShowcase(shop, next);
    } catch (error) { showProfileFeedback?.(error.message || profileTranslate("That photo could not be saved."), { urgent: true }); box.removeAttribute("aria-busy"); }
  };
  picker.addEventListener("change", async () => {
    const file = picker.files?.[0]; picker.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size > 15 * 1024 * 1024) { showProfileFeedback?.(profileTranslate("Choose a JPG, PNG, WebP or GIF photo up to 15 MB."), { urgent: true }); return; }
    box.setAttribute("aria-busy", "true");
    try {
      const fit = fitPictures(), position = fit ? await fit.open({ src: file, aspect: showcaseAspect(), position: null, title: "Move your photo" }) : { x: 50, y: 50, zoom: 1 };
      if (!position) { box.removeAttribute("aria-busy"); return; }
      await savePlace(position, { showcaseKey: await uploadCloudMedia(file) });
    }
    catch (error) { showProfileFeedback?.(error.message || profileTranslate("That photo could not be uploaded."), { urgent: true }); box.removeAttribute("aria-busy"); }
  });
  // Saves where the photo sits (with a new photo, or alone), then draws the band again.
  const savePlace = async (position, changes = {}) => {
    box.setAttribute("aria-busy", "true");
    try {
      const saved = await saveProfilePlace("showcase", position, changes);
      const next = { ...(window.danzstakCurrentProfile || profile), ...(saved || {}) };
      window.danzstakCurrentProfile = next;
      renderProfileShowcase(shop, next);
    } catch (error) { showProfileFeedback?.(error.message || profileTranslate("That position couldn't be saved. Try again."), { urgent: true }); box.removeAttribute("aria-busy"); }
  };
  if (photo) {
    const frame = document.createElement("span"); frame.className = "profile-showcase-frame";
    const image = document.createElement("img"); image.className = "profile-showcase-photo"; image.src = photo; image.alt = profileTranslate("Photo chosen by this member"); image.decoding = "async"; image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => frame.remove(), { once: true });
    fitPictures()?.apply(image, profilePlace(profile, "showcase"));
    frame.append(image);
    box.append(frame);
    if (owner) {
      // One ⋯ on the photo (directive F4/F9: no floating edit/delete circles over the picture). It opens a kit sheet
      // (spec 39 "Sheet"): Move to fit, Change this photo, Remove this photo. Back, ✕, Escape or the backdrop close it.
      const more = document.createElement("button"); more.type = "button"; more.className = "profile-showcase-more";
      window.danzstakIconButton(more, "ellipsis", profileTranslate("Photo options"), "quiet");
      more.setAttribute("aria-haspopup", "dialog");
      const holder = document.createElement("span"); holder.className = "ds ds--day profile-showcase-more-holder";
      holder.append(more);
      more.addEventListener("click", () => {
        const list = document.createElement("div");
        const row = (className, icon, words, act) => {
          const item = document.createElement("button"); item.type = "button"; item.className = `ds-choice ${className}`;
          const text = document.createElement("span"); text.className = "ds-choice__text"; text.textContent = profileTranslate(words);
          item.append(window.danzstakIcon(icon), text);
          item.addEventListener("click", () => { sheet?.close(); setTimeout(act, 0); });
          list.append(item);
        };
        if (fitPictures()) row("profile-showcase-move", "move", "Move to fit", async () => {
          const position = await fitPictures().open({ src: photo, aspect: showcaseAspect(), position: profilePlace(profile, "showcase"), title: "Move your photo" });
          if (position) await savePlace(position);
        });
        row("profile-showcase-change", "image", "Change this photo", () => picker.click());
        row("ds-choice--danger profile-showcase-remove", "trash-2", "Remove this photo", () => void save({ showcaseKey: "" }));
        const sheet = window.danzstakSheet?.open({ title: profileTranslate("Photo options"), content: list, opener: more, className: "ds--day" });
      });
      box.append(holder);
    }
  } else {
    const add = document.createElement("button"); add.type = "button"; add.className = "profile-showcase-add";
    add.innerHTML = '<span class="profile-shop-preview-plus" aria-hidden="true">+</span>';
    const text = document.createElement("span"); text.className = "profile-shop-preview-label";
    const kicker = document.createElement("span"); kicker.textContent = profileTranslate("Fill this space");
    const line = document.createElement("strong"); line.textContent = profileTranslate("Add a photo: your dog, your rig, anything");
    text.append(kicker, line); add.append(text);
    add.addEventListener("click", () => picker.click());
    const shopLink = document.createElement("a"); shopLink.className = "profile-showcase-shop"; shopLink.href = "store.html?manage=1";
    shopLink.textContent = profileTranslate(shop ? "or add a shop item" : "or open your shop");
    box.append(add, shopLink);
  }
  box.append(picker);
  placeProfileBand(box);
  return box;
}

// Directive F4 (owner 2026-11-19): the name sits to the right of the avatar and the picture band (showcase photo or shop
// preview) runs full width below the name row, with the action buttons under it. "Think like a Marvell chip designer":
// every pixel placed, no overlaps, no dead space. The layout is CSS (profile-shop.css); this puts the band before the
// action row and fits the name to its column.
function placeProfileBand(band) {
  const row = document.querySelector("#profileContent > .profile-actions");
  if (row) row.insertAdjacentElement("beforebegin", band);
  else document.getElementById("profileName")?.insertAdjacentElement("afterend", band);
  fitProfileName();
}

// The whole name always shows: one line, scaled down to 18px; then two lines down to 15px; then as many lines as it takes.
function fitProfileName() {
  const name = document.getElementById("profileName");
  if (!name || !name.getClientRects().length) return;
  name.style.fontSize = ""; name.style.whiteSpace = "nowrap";
  const largest = parseFloat(getComputedStyle(name).fontSize) || 26;
  const fitsWidth = () => name.scrollWidth <= name.clientWidth + 0.5;
  for (let size = Math.round(largest); size >= 18; size -= 1) { name.style.fontSize = size + "px"; if (fitsWidth()) return; }
  name.style.whiteSpace = "normal";
  for (let size = Math.min(Math.round(largest), 22); size >= 15; size -= 1) {
    name.style.fontSize = size + "px";
    const style = getComputedStyle(name), line = parseFloat(style.lineHeight) || size * 1.2;
    const textHeight = name.scrollHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0);
    if (fitsWidth() && textHeight <= line * 2 + 2) return;
  }
  name.style.fontSize = "15px";
}

async function loadProfileShop() {
  const version = profileTabVersion;
  tabMessage.textContent = "Loading shop…";
  try {
    const profile = window.danzstakCurrentProfile || {};
    const endpoint = profile.isOwner === true ? "/marketplace/shop" : `/marketplace/shop/${encodeURIComponent(profile.memberId || "")}`;
    const response = await profileFetch(profileApi + endpoint, { credentials:"include", cache:"no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "This shop could not be loaded.");
    if (version !== profileTabVersion) return;
    profileShop = data.shop;
    tabMessage.replaceChildren(renderProfileShop(profileShop, profile));
  } catch (error) { if (version === profileTabVersion) tabMessage.textContent = error.message; }
}

async function configureProfileShop(profile = {}) {
  if (!profile.memberId) return;
  try {
    const endpoint = profile.isOwner === true ? "/marketplace/shop" : `/marketplace/shop/${encodeURIComponent(profile.memberId)}`;
    const response = await profileFetch(profileApi + endpoint, { credentials:"include", cache:"no-store" });
    if (!response.ok) { if (response.status === 404) renderProfileShowcase(null, profile); return; }
    const data = await response.json().catch(() => ({}));
    if (!data.shop) { renderProfileShowcase(null, profile); return; }
    profileShop = data.shop;
    shopManagementLink.setAttribute("aria-label", "Manage my shop"); shopManagementLink.title = "Manage my shop";
    const moreTab = tabs.querySelector('[data-profile-tab="More"]'); if (moreTab) { moreTab.hidden = false; moreTab.textContent = profileTranslate("Shop"); }
    // Owner 2026-11-19 (two screenshots): his own profile had a shop button, a member's shop profile seen by a visitor did
    // not. Visitors get the same shop icon in the action row; it opens that member's Shop tab (the owner's opens Manage shop).
    if (profile.isOwner !== true && viewingOtherProfile) {
      const visitorLabel = `${profileTranslate("Open shop")}: ${profileShop.name || profile.name || ""}`.trim();
      shopManagementLink.href = "#shop"; shopManagementLink.setAttribute("aria-label", visitorLabel); shopManagementLink.title = visitorLabel;
      shopManagementLink.hidden = false;
      if (!shopManagementLink.dataset.visitorShop) {
        shopManagementLink.dataset.visitorShop = "true";
        shopManagementLink.addEventListener("click", event => { event.preventDefault(); (moreTab || tabs.querySelector('[data-profile-tab="More"]'))?.click(); tabs.scrollIntoView({ behavior: "smooth", block: "start" }); });
      }
      const row = shopManagementLink.parentElement, moreWrap = row?.querySelector(".profile-more");
      if (row && moreWrap) row.insertBefore(shopManagementLink, moreWrap);
    }
    renderProfileShopPreview(profileShop, profile, moreTab);
    if (requestedProfileMoreSection() === "Shop" && tabs.dataset.initialized === "true") void openProfileMoreSection("Shop");
  } catch { /* A shop is optional; leave the tab hidden when unavailable. */ }
}

function profileMoreNavigation(active = "") {
  const navigation = document.createElement("div");
  navigation.className = "profile-more-navigation";
  navigation.setAttribute("aria-label", "More profile sections");
  const choices = profileShop ? ["Shop"] : [];
  for (const name of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary";
    button.textContent = name;
    button.classList.toggle("active", name === active);
    button.setAttribute("aria-pressed", String(name === active));
    button.addEventListener("click", () => void openProfileMoreSection(name));
    navigation.appendChild(button);
  }
  return navigation;
}

async function openProfileMoreSection(name = "") {
  profileTabVersion += 1;
  tabMessage.dataset.profileMoreSection = name;
  details.hidden = true;
  tabMessage.hidden = false;
  window.history?.replaceState?.(null, "", "#" + (name || "more").toLowerCase());
  if (!name) {
    tabMessage.replaceChildren(profileMoreNavigation());
    const note = document.createElement("p");
    note.className = "muted profile-more-note";
    note.textContent = profileShop ? "" : "Nothing here yet.";
    tabMessage.appendChild(note);
    return;
  }
  if (name === "Featured") await loadProfilePosts(false, "featured");
  else if (name === "Memories" && window.danzstakCurrentProfile?.isOwner === true) await loadProfilePosts(false, "memories");
  else if (name === "Media") await loadProfilePosts(true);
  else if (name === "Shop" && profileShop) await loadProfileShop();
  if (tabMessage.dataset.profileMoreSection === name && name !== "Shop") tabMessage.prepend(profileMoreNavigation(name)); // the Shop tab is the shop itself, no extra "Shop" button
}

tabs.addEventListener("click", async event => {
  const tab = event.target.closest("[data-profile-tab]");
  if (!tab) return;
  profileTabVersion += 1;
  tabs.querySelectorAll("button").forEach(button => { const selected = button === tab; button.classList.toggle("active", selected); button.setAttribute("aria-selected", String(selected)); button.tabIndex = selected ? 0 : -1; });
  const name = tab.dataset.profileTab;
  const requestedMoreSection = name === "More" ? (tab.dataset.openSection || requestedProfileMoreSection()) : "";
  delete tab.dataset.openSection;
  window.history?.replaceState?.(null, "", "#" + (requestedMoreSection || name).toLowerCase());
  tabMessage.dataset.profileMoreSection = "";
  details.hidden = name !== "About";
  tabMessage.hidden = name === "About";
  if (name === "Posts") await loadProfilePosts(false);
  else if (name === "Photos") await loadProfilePosts(true, "posts", "image");
  else if (name === "Videos") await loadProfilePosts(true, "posts", "video");
  else if (name === "Friends") showProfileFriendsLink();
  else if (name === "More") await openProfileMoreSection(profileShop ? "Shop" : requestedMoreSection);
});
tabs.addEventListener("keydown", event => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const buttons = [...tabs.querySelectorAll('[role="tab"]:not([hidden])')];
  const current = buttons.indexOf(document.activeElement);
  if (current < 0) return;
  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
  buttons[next].focus();
  buttons[next].click();
});

const panel = document.createElement("form");
panel.className = "edit-profile-panel";
panel.hidden = true;
// Edit profile is its own screen (owner 2026-11-18, task 19): top bar with Back, the title and Save; Back returns to the
// profile at the same scroll spot. No explanation lines, plain rows with chevrons, no Moving Day box (Pivot is in Menu).
panel.innerHTML = '<div class="edit-screen-bar"><button type="button" class="ds-btn-icon edit-screen-back" data-edit-back aria-label="' + profileTranslate("Back") + '"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2Z"/></svg></button><h2 tabindex="-1">' + profileEditorWords.edit + '</h2><button type="submit" class="ds-btn-text edit-screen-save" data-sigmund-member="save">' + profileTranslate("Save") + '</button></div>' +
  '<div class="profile-identity-fields"><label data-sigmund-zone="name">' + profileEditorWords.name + '<input name="name" minlength="2" maxlength="80" autocomplete="name" required></label><label>' + profileEditorWords.language + '<select name="language" data-profile-language></select></label></div>' +
  '<section class="profile-edit-look" data-profile-look><h3>' + profileTranslate("Your look") + '</h3></section>' +
  '<details class="profile-edit-section profile-username" data-sigmund-zone="username"><summary>' + profileEditorWords.advanced + '</summary><div class="profile-edit-section-body"><label>' + profileEditorWords.handle + '<input name="handle" minlength="3" maxlength="24" pattern="[A-Za-z0-9._]+"><small>' + profileEditorWords.handleHelp + '</small></label></div></details>' +
  '<details class="profile-edit-section" data-sigmund-zone="details"><summary>More profile details</summary><div class="profile-edit-section-body">' +
  '<label>Bio<textarea name="bio" maxlength="160"></textarea></label>' +
  '<label>Your story<textarea name="story" maxlength="2000" rows="8" placeholder="Where you came from, what you make, the shows that mattered. This is your About page."></textarea><small>Up to 2000 characters. Shown big on your About tab.</small></label>' +
  '<label>Location<input name="location" maxlength="80"></label>' +
  '<label>Work<input name="work" maxlength="100"></label>' +
  '<label>Website<input name="website" type="text" inputmode="url" maxlength="200" placeholder="yourband.com"></label></div></details>' +
  '<details class="profile-edit-section" data-profile-privacy><summary>Privacy and tagging</summary><div class="profile-edit-section-body">' +
  '<label>Who can post on your profile?<select name="profilePostPermission"><option value="owner">Just me</option><option value="friends">Friends</option><option value="anyone">Public</option></select></label>' +
  '<label class="profile-tag-setting"><input name="allowTags" type="checkbox">Allow accepted friends to tag me in photos and videos</label>' +
  // GOOGLE-SWITCH part 2 (owner 2026-12-07): off unless the member turns it on. Google then may list danzstak.com/u/username
  // with the link-preview card, name, bio and town; Mix and the rest of the profile stay private.
  '<label class="profile-tag-setting"><input name="searchable" type="checkbox">Let Google show my profile in search results</label><small class="profile-search-note">Shows your link-preview card, name, bio and town. Your posts stay private.</small></div></details>' +
  // Your data (owner 2026-12-02 on Edit Profile: "Need a download data and delete account"): the same full download as
  // Menu → Your data, two taps away from the profile, and Delete my account (ACCT, assets/account-delete.js).
  // DanzStak News (owner 9 Dec 2026, opted-in only): on or off at once (assets/danzstak-news.js).
  '<details class="profile-edit-section" data-profile-news><summary>DanzStak news</summary><div class="profile-edit-section-body" data-danzstak-news></div></details>' +
  '<details class="profile-edit-section" data-profile-data><summary>Your data</summary><div class="profile-edit-section-body">' +
  '<button type="button" class="ds-btn-tonal profile-data-download" data-profile-download>Download my data</button><p class="profile-data-status" data-profile-download-status aria-live="polite"></p><button type="button" class="ds-btn-tonal profile-data-delete" data-profile-delete>Delete my account</button></div></details>' +
  '<div class="edit-actions"><button class="secondary" type="button" data-cancel>' + profileEditorWords.cancel + '</button><button class="button" type="submit" data-sigmund-member="save">' + profileEditorWords.save + '</button></div>';
// Keep profile controls beside the profile actions instead of after the entire
// post history.  Appending the form to the card made a deep profile timeline
// push the editor off-screen while the edit route was trying to focus it.
actions.insertAdjacentElement("afterend", panel);
// Download my data: loads the export (assets/account-export.js) on the first tap, then the same archive as Menu.
{
  const download = panel.querySelector("[data-profile-download]"), downloadStatus = panel.querySelector("[data-profile-download-status]");
  // What the download holds and leaves out (data-download-info.js, which may load after this file): shown when opened.
  const explain = () => { if (window.danzstakDataDownloadInfo && download && !download.previousElementSibling?.classList.contains("data-download-info")) download.before(window.danzstakDataDownloadInfo()); };
  panel.querySelector("[data-profile-data]")?.addEventListener("toggle", explain);
  explain();
  const loadScript = src => new Promise((resolve, reject) => { const script = document.createElement("script"); script.src = src; script.onload = resolve; script.onerror = reject; document.head.append(script); });
  download?.addEventListener("click", async () => {
    download.disabled = true;
    try {
      if (!window.danzstakDownloadAccountData) { await loadScript("assets/account-export-core.js?v=293"); await loadScript("assets/account-export.js?v=293"); }
      await window.danzstakDownloadAccountData(message => { downloadStatus.textContent = profileTranslate(message); });
    } catch { downloadStatus.textContent = profileTranslate("Your data could not be downloaded. Try again."); }
    finally { download.disabled = false; }
  });
}
panel.querySelector("[data-profile-delete]")?.addEventListener("click", event => window.danzstakDeleteAccount?.(event.currentTarget));
// DanzStak looks (owner 2026-12-02: "put that on edit profile page"): a tap changes the whole of DanzStak at once.
if (window.danzstakLooks) panel.querySelector("[data-profile-look]")?.append(window.danzstakLooks.picker());
else panel.querySelector("[data-profile-look]")?.remove();
const profileLanguage = panel.querySelector("[data-profile-language]");
for (const [code, label] of (window.danzstakLanguages || [["en", "English"]])) {
  const option = document.createElement("option");
  option.value = code;
  option.textContent = label;
  profileLanguage.appendChild(option);
}
const mediaItems = [...mediaTools.children];
for (const [field,label] of [["avatar","Profile photo"],["cover","Cover photo"],["video","Profile video"]]) {
  const menu = document.createElement("details"); menu.className = "profile-media-menu";
  const summary = document.createElement("summary"); summary.textContent = label; menu.appendChild(summary);
  for (const control of mediaItems) if (control.dataset.mediaField === field) menu.appendChild(control);
  mediaTools.appendChild(menu);
}
const mediaSection = document.createElement("details");
mediaSection.className = "profile-edit-section";
const mediaSummary = document.createElement("summary");
mediaSummary.textContent = "Photos and video";
const mediaBody = document.createElement("div");
mediaBody.className = "profile-edit-section-body";
mediaBody.appendChild(mediaTools);
mediaSection.append(mediaSummary, mediaBody);
panel.querySelector(".profile-identity-fields").insertAdjacentElement("afterend", mediaSection);

function savedProfile() {
  try { return JSON.parse(localStorage.getItem(profileKey) || "{}"); }
  catch { return {}; }
}

function renderProfileWebsite(value) {
  const target = document.getElementById("profileWebsite");
  const text = String(value || "").trim();
  target.replaceChildren();
  target.classList.toggle("is-empty", !text);
  if (!text) { target.textContent = profileTranslate("Not added"); return; }
  try {
    const href = window.danzstakNormalizeUserUrl?.(text);
    if (!href) throw new Error("Unsupported website address");
    const link = document.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer nofollow ugc";
    link.referrerPolicy = "no-referrer";
    link.textContent = text;
    link.setAttribute("aria-label", "Open " + text + " in a new tab");
    target.appendChild(link);
  } catch { target.textContent = text; }
}

// The cover where its owner placed it (F12); "Fit Entire Cover" shows the whole picture instead.
function placeProfileCover(cover, profile) {
  if (profile.coverFit || !fitPictures()) {
    cover.style.backgroundPosition = `${profile.coverX ?? 50}% ${profile.coverY ?? 50}%`;
    cover.style.backgroundSize = profile.coverFit ? "contain" : "cover";
    cover.style.backgroundRepeat = "no-repeat";
    return;
  }
  fitPictures().apply(cover, profilePlace(profile, "cover"), profile.cover);
}
function applyProfile(profile) {
  if (profile.name) document.getElementById("profileName").textContent = profile.name;
  if (profile.handle) handleElement.textContent = "@" + profile.handle;
  // Owner 2026-11-19 (A12): no @username line under the name; the friends facepile (#572) sits there instead.
  // The element stays (hidden) because the editor reads the handle from it.
  handleElement.hidden = true;
  loadFacepile(profile);
  bioElement.textContent = profile.bio || "";
  // F14 (owner 2026-11-19): a bio that only repeats the name ("Dachshund Records" twice) is not shown.
  bioElement.hidden = !profile.bio || sameWords(profile.bio, profile.name || document.getElementById("profileName").textContent);
  // Owner 2026-11-19: no "+ bio" button in the profile header — it duplicated Edit profile ("4 of those 5 buttons do
  // the same thing") and once leaked to visitors. The long-form bio is added from the About tab (#556).
  window.danzstakLinkifyUserText?.(bioElement);
  renderProfileStory(profile);
  setProfileDetail("profileLocation", profile.location);
  setProfileDetail("profileWork", profile.work);
  renderProfileWebsite(profile.website);
  document.getElementById("profileWebsite").closest(".detail").hidden = viewingOtherProfile && !String(profile.website || "").trim();
  // Owner 2026-11-30 (screenshot of his own profile right after changing his photo: Location / Work / Website
  // "Not added" sitting above the composer on Posts): this line runs again whenever the profile is re-applied (a
  // save, a new picture) and used to show the About block on whichever tab was open. It belongs to About only.
  const onAboutTab = tabs.querySelector("button.active")?.dataset.profileTab === "About";
  details.hidden = !onAboutTab || (viewingOtherProfile && storyBlock.hidden && ![...details.querySelectorAll(".detail")].some(box => !box.hidden));
  const name = document.getElementById("profileName").textContent.trim();
  const avatar = document.getElementById("profileInitial");
  if (profile.picture) { avatar.style.backgroundImage = `url("${profile.picture}")`; avatar.classList.add("has-photo"); avatar.textContent = ""; }
  else { avatar.style.backgroundImage = ""; avatar.classList.remove("has-photo"); avatar.textContent = name.charAt(0).toUpperCase() || "D"; }
  const cover = document.querySelector(".cover");
  if (profile.cover) {
    cover.style.backgroundImage = `url("${profile.cover}")`;
    placeProfileCover(cover, profile);
    cover.classList.add("has-photo");
  } else if (viewingOtherProfile || profile.cloudProfile) {
    cover.style.backgroundImage = "";
    cover.classList.remove("has-photo");
  }
}

// Only the account holder can open or save the editor (owner 2026-11-18: "when I click on it I can edit a profile
// that is not mine" — the form filled with the other member's details and Save would have written them to your own).
const canEditThisProfile = () => !viewingOtherProfile && window.danzstakCurrentProfile?.isOwner !== false;
editButton.addEventListener("click", () => {
  if (!canEditThisProfile()) return;
  const profile = window.danzstakCurrentProfile?.cloudProfile ? window.danzstakCurrentProfile : savedProfile();
  panel.elements.name.value = profile.name || document.getElementById("profileName").textContent;
  panel.elements.handle.value = profile.handle || handleElement.textContent.replace(/^@/, "");
  panel.elements.bio.value = profile.bio || "";
  panel.elements.story.value = profile.story || "";
  panel.elements.location.value = profile.location || "";
  panel.elements.work.value = profile.work || "";
  panel.elements.website.value = profile.website || "";
  panel.elements.profilePostPermission.value = profile.profilePostPermission || "owner";
  panel.elements.allowTags.checked = profile.allowTags !== false;
  panel.elements.searchable.checked = profile.searchable === true;
  panel.elements.language.value = (() => { try { return localStorage.getItem("danzstak_language") || document.documentElement.lang || "en"; } catch { return document.documentElement.lang || "en"; } })();
  openEditScreen();
});
let editScreenPushed = false, editScreenScroll = 0;
function openEditScreen() {
  if (!panel.hidden && document.body.classList.contains("profile-editing")) return;
  editScreenScroll = window.scrollY;
  panel.hidden = false;
  document.body.classList.add("profile-editing");
  panel.scrollTop = 0;
  try {
    const url = new URL(location.href); url.searchParams.set("edit", "1");
    history.pushState({ ...(history.state || {}), profileEdit: true }, "", url.pathname + url.search + url.hash);
    editScreenPushed = true;
  } catch { editScreenPushed = false; }
  panel.querySelector(".edit-screen-bar h2")?.focus({ preventScroll: true });
}
function closeEditScreen(fromHistory) {
  if (panel.hidden && !document.body.classList.contains("profile-editing")) return;
  panel.hidden = true;
  document.body.classList.remove("profile-editing");
  if (!fromHistory && editScreenPushed) history.back();
  editScreenPushed = false;
  // Back lands on the profile exactly where the member left it.
  window.scrollTo(0, editScreenScroll);
  requestAnimationFrame(() => window.scrollTo(0, editScreenScroll));
  editButton.focus({ preventScroll: true });
}
window.addEventListener("popstate", event => { if (!event.state?.profileEdit && document.body.classList.contains("profile-editing")) closeEditScreen(true); });
panel.querySelector("[data-edit-back]").addEventListener("click", () => panel.querySelector("[data-cancel]").click());
// profile.html?edit=1 opens straight into Edit profile; Back still returns to the profile.
if (new URLSearchParams(location.search).get("edit") === "1") {
  try { const url = new URL(location.href); url.searchParams.delete("edit"); history.replaceState(history.state, "", url.pathname + url.search + url.hash); } catch {}
  const started = Date.now();
  (function waitForOwner() {
    if (canEditThisProfile() && !editButton.hidden && editButton.isConnected) { editButton.click(); return; }
    if (Date.now() - started < 10000) setTimeout(waitForOwner, 200);
  })();
}
// Audit E8 (2026-11-19): the Edit button is the only way into Edit profile. The name is plain text again (it used to be
// a hidden "Tap your name to change it" button, a third way in). ?edit=identity still opens the editor at the name.
function openNameEdit() {
  editButton.click();
  requestAnimationFrame(() => panel.elements.name.focus({ preventScroll: true }));
}
panel.elements.website.addEventListener("input", () => panel.elements.website.setCustomValidity(""));

panel.querySelector("[data-cancel]").addEventListener("click", () => closeEditScreen(false));
panel.addEventListener("submit", async event => {
  event.preventDefault();
  if (!canEditThisProfile()) { closeEditScreen(false); return; }
  if (!panel.reportValidity()) return;
  const profile = Object.fromEntries(new FormData(panel).entries());
  if (String(profile.website || "").trim()) {
    const website = window.danzstakNormalizeUserUrl?.(profile.website);
    if (!website) {
      panel.elements.website.setCustomValidity("Enter a valid website address, such as yourband.com.");
      panel.elements.website.reportValidity();
      return;
    }
    panel.elements.website.setCustomValidity("");
    profile.website = website;
  } else panel.elements.website.setCustomValidity("");
  profile.allowTags = panel.elements.allowTags.checked;
  profile.searchable = panel.elements.searchable.checked;
  // Google lists the link-preview card, so turning search on draws and saves it first when it was off.
  if (profile.searchable && window.danzstakCurrentProfile?.cloudProfile && window.danzstakCurrentProfile.shareCard !== true) {
    try { await window.danzstakShareCard?.ready(window.danzstakCurrentProfile); } catch { /* the save below still keeps the choice */ }
  }
  profile.handle = (profile.handle || "").replace(/^@/, "") || (window.danzstakCurrentProfile?.handle || handleElement.textContent.replace(/^@/, ""));
  const language = profile.language;
  delete profile.language;
  if (window.danzstakSetLanguage) window.danzstakSetLanguage(language);
  // Owner 2026-11-23: "Text hangs on till refresh behind the profile picture". The result used to go in the page's
  // "Loading profile..." line under the cover, which was then left on show for good, half under the profile picture.
  // It's a short message that goes away by itself now (app-feedback.js); an error keeps the editor open to fix it.
  const tell = (message, urgent = false) => window.danzstakShowFeedback?.(message, { urgent, timeout: urgent ? 7000 : 3500 });
  const submit = panel.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    if (window.danzstakCurrentProfile?.cloudProfile) {
      const saved = await saveCloudProfile(profile);
      applyProfile(saved || profile);
      tell(profileTranslate("Profile saved to your DanzStak account."));
      window.dispatchEvent(new CustomEvent("danzstak:profile-saved")); // the profile-progress card catches up
    } else {
      localStorage.setItem(profileKey, JSON.stringify(profile));
      applyProfile(profile);
      tell(profileTranslate("Profile saved in this browser. Cloud sync is temporarily unavailable."));
    }
    closeEditScreen(false);
  } catch (error) {
    tell(error.message, true);
  } finally { submit.disabled = false; }
});

if (!viewingOtherProfile) {
  applyProfile(savedProfile());
  try { applyProfileMedia(JSON.parse(localStorage.getItem(profileMediaKey) || "{}")); } catch { /* Ignore corrupt local drafts. */ }
}
function applyLoadedProfile(profile = {}) {
  markAvatarEditable(profile.isOwner === true, profile); // owner 2026-11-19: only your own picture is tappable to change
  if (profile.isOwner !== true && profile.cloudProfile) dashboardLink.hidden = true; // someone else's profile: never their dashboard
  if (profile.isOwner === true) {
    viewingOtherProfile = false;
    editButton.hidden = false;
    dashboardLink.hidden = false;
    mediaTools.hidden = false;
    const requestedEdit = new URLSearchParams(location.search).get("edit");
    if (["identity", "privacy"].includes(requestedEdit) && panel.dataset.routeOpened !== "true") {
      panel.dataset.routeOpened = "true";
      editButton.click();
      requestAnimationFrame(() => {
        const requestedControl = requestedEdit === "privacy" ? panel.elements.profilePostPermission : panel.elements.name;
        const requestedSection = requestedControl.closest("details");
        if (requestedSection) requestedSection.open = true;
        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
        requestedControl.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        requestedControl.focus({ preventScroll: true });
      });
    }
  }
  applyProfile(profile.cloudProfile ? profile : savedProfile());
  void configureProfileShop(profile);
  if (profile.cloudProfile) {
    fitCoverButton.classList.toggle("active", Boolean(profile.coverFit));
    fitCoverButton.textContent = profile.coverFit ? "Fill Cover Box" : "Fit Entire Cover";
    if (!viewingOtherProfile) revealProfileVideoControls();
  }
  if (tabs.dataset.initialized !== "true") {
    tabs.dataset.initialized = "true";
    const requested = requestedProfileTab();
    const requestedTab = tabs.querySelector(`[data-profile-tab="${requested}"]`);
    let target = requested;
    if (requestedTab?.hidden) target = "Posts";
    if (target === "More") tabs.querySelector('[data-profile-tab="More"]').dataset.openSection = requestedProfileMoreSection();
    tabs.querySelector(`[data-profile-tab="${target}"]`).click();
  }
}
window.addEventListener("danzstak:profile-loaded", event => applyLoadedProfile(event.detail || {}));
if (window.danzstakCurrentProfile) applyLoadedProfile(window.danzstakCurrentProfile);

// F4: re-fit the name on resize, font load, profile load and rename.
(() => {
  const name = document.getElementById("profileName");
  const refit = () => requestAnimationFrame(fitProfileName);
  window.addEventListener("resize", refit);
  document.fonts?.ready?.then(refit).catch(() => {});
  document.fonts?.addEventListener?.("loadingdone", refit); // a look's own type arrives after the first fit
  window.addEventListener("danzstak:look", refit);
  window.addEventListener("danzstak:profile-loaded", refit);
  if (name && typeof MutationObserver === "function") new MutationObserver(refit).observe(name, { childList: true, characterData: true, subtree: true });
  refit();
})();
