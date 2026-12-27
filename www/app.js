let games = [];
let activeGame = null;
let activeVersion = null;

const isWeb = location.protocol.startsWith("http");
const cacheKey = (game, ver) => `${game.slug}-v${ver.version}`;

async function init() {
  if (isWeb && "serviceWorker" in navigator) {
    await navigator.serviceWorker.register("./sw.js");
  }
  games = await fetch("./games.json").then((r) => r.json());
  renderSidebar();
  selectGame(games[0]);
}

function renderSidebar() {
  const nav = document.getElementById("game-list");
  nav.innerHTML = "";
  for (const game of games) {
    const btn = document.createElement("button");
    btn.className = "nav-item";
    btn.textContent = game.title;
    btn.onclick = () => selectGame(game);
    nav.appendChild(btn);
  }
}

async function selectGame(game) {
  activeGame = game;
  document.querySelectorAll(".nav-item").forEach((el, i) => {
    el.classList.toggle("active", games[i].slug === game.slug);
  });
  document.getElementById("game-title").textContent = game.title;
  document.getElementById("game-tagline").textContent = game.tagline;

  const select = document.getElementById("version-select");
  select.innerHTML = "";
  for (const ver of game.versions) {
    const opt = document.createElement("option");
    opt.value = ver.version;
    opt.textContent = `${ver.label} (${ver.version})`;
    select.appendChild(opt);
  }
  activeVersion = game.versions[0];
  select.onchange = () => {
    activeVersion = game.versions.find((v) => v.version === select.value);
    refreshLaunchBar();
  };

  renderInstallations();
  renderNotes();
  await refreshLaunchBar();
}

async function isInstalled(game, ver) {
  if (!isWeb) return true;
  return caches.has(cacheKey(game, ver));
}

async function refreshLaunchBar() {
  const installed = await isInstalled(activeGame, activeVersion);
  const btn = document.getElementById("action-btn");
  const status = document.getElementById("status-text");
  btn.textContent = installed ? "PLAY" : "INSTALL";
  status.textContent = installed
    ? isWeb ? `Installed ${activeVersion.version}` : `Bundled ${activeVersion.version}`
    : "Not installed";
  btn.onclick = installed ? launchGame : installVersion;
}

async function installVersion() {
  const btn = document.getElementById("action-btn");
  btn.textContent = "INSTALLING...";
  if (navigator.storage?.persist) await navigator.storage.persist();
  const cache = await caches.open(cacheKey(activeGame, activeVersion));
  await cache.addAll(activeVersion.assets);
  await refreshLaunchBar();
}

function launchGame() {
  const frame = document.getElementById("game-frame");
  frame.src = activeVersion.entry;
  document.getElementById("stage").classList.remove("hidden");
}

async function renderInstallations() {
  const box = document.getElementById("tab-installations");
  box.innerHTML = "";
  for (const ver of activeGame.versions) {
    const has = await isInstalled(activeGame, ver);
    const row = document.createElement("p");
    row.textContent = `${ver.label} (${ver.version}) — ${has ? (isWeb ? "Installed" : "Bundled") : "Not installed"} `;
    if (isWeb && has) {
      const del = document.createElement("button");
      del.textContent = "Uninstall";
      del.onclick = async () => {
        await caches.delete(cacheKey(activeGame, ver));
        renderInstallations();
        refreshLaunchBar();
      };
      row.appendChild(del);
    }
    box.appendChild(row);
  }
}

function renderNotes() {
  const box = document.getElementById("tab-notes");
  box.innerHTML = activeGame.versions
    .map((v) => `<h3>${v.version} — ${v.label}</h3><p>${v.notes || ""}</p>`)
    .join("");
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    ["play", "installations", "notes"].forEach((name) => {
      document.getElementById(`tab-${name}`).classList.toggle("hidden", name !== tab.dataset.tab);
    });
  };
});

document.getElementById("back-btn").onclick = () => {
  document.getElementById("game-frame").src = "about:blank";
  document.getElementById("stage").classList.add("hidden");
};
document.getElementById("restart-btn").onclick = launchGame;
document.getElementById("fullscreen-btn").onclick = () => {
  document.getElementById("game-frame").requestFullscreen?.();
};

init();
