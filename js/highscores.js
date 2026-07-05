
const PREFIX = "gameshell_hs_";

function getHighScore(gameId) {
  const raw = localStorage.getItem(PREFIX + gameId);
  const value = raw ? parseInt(raw, 10) : 0;
  return Number.isFinite(value) ? value : 0;
}

function setHighScore(gameId, value) {
  const current = getHighScore(gameId);
  if (value > current) {
    localStorage.setItem(PREFIX + gameId, String(value));
    return true;
  }
  return false;
}
