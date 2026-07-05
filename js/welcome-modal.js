const welcomeModal = document.getElementById("welcomeModal");
const welcomeMessages = document.getElementById("welcomeMessages");
const welcomeButtons = document.getElementById("welcomeButtons");
const welcomeGames = document.getElementById("welcomeGames");
const welcomeNext = document.getElementById("welcomeNext");
const welcomeNext2 = document.getElementById("welcomeNext2");
const welcomeClose = document.getElementById("welcomeClose");
const welcomeStepMessage = document.getElementById("welcomeStepMessage");
const welcomeStepButtons = document.getElementById("welcomeStepButtons");
const welcomeStepGames = document.getElementById("welcomeStepGames");

const SEEN_KEY = "gameshell_welcome_seen";

function renderWelcomeMessages() {
  welcomeMessages.innerHTML = "";
  CONFIG.mensagens.forEach(msg => {
    const p = document.createElement("p");
    p.className = "welcome-modal__message";
    p.style.whiteSpace = "pre-line";
    p.textContent = msg;
    welcomeMessages.appendChild(p);
  });
  const finalWrap = document.createElement("div");
  finalWrap.className = "welcome-modal__final";
  finalWrap.innerHTML = `
    <h1 class="welcome-modal__name">${CONFIG.nomeDaPessoa}</h1>
    <p class="welcome-modal__message" style="white-space:pre-line">${CONFIG.mensagemFinal}</p>
    <p class="welcome-modal__date">${CONFIG.dataEspecial}</p>
  `;
  welcomeMessages.appendChild(finalWrap);
}

function renderWelcomeButtons() {
  welcomeButtons.innerHTML = "";
  CONFIG.explicacaoBotoes.forEach(item => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="welcome-modal__key">${item.botao}</span> ${item.texto}`;
    welcomeButtons.appendChild(li);
  });
}

function renderWelcomeGames() {
  welcomeGames.innerHTML = "";
  CONFIG.explicacaoJogos.forEach(item => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="welcome-modal__key">${item.botao}</span>
      <strong class="welcome-modal__game-name">${item.nome}</strong>
      <span class="welcome-modal__game-desc">${item.descricao}</span>
    `;
    welcomeGames.appendChild(li);
  });
}

function goToStep(current, next) {
  current.classList.remove("is-active");
  next.classList.add("is-active");
}

function closeWelcomeModal() {
  welcomeModal.classList.remove("is-open");
  localStorage.setItem(SEEN_KEY, "1");
}

const alreadySeen = localStorage.getItem(SEEN_KEY) === "1";
if (!alreadySeen) {
  renderWelcomeMessages();
  renderWelcomeButtons();
  renderWelcomeGames();
  welcomeModal.classList.add("is-open");
}

welcomeNext.addEventListener("click", () => goToStep(welcomeStepMessage, welcomeStepButtons));
welcomeNext2.addEventListener("click", () => goToStep(welcomeStepButtons, welcomeStepGames));
welcomeClose.addEventListener("click", closeWelcomeModal);
