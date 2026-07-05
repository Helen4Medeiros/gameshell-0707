
const HEART_PATTERN = [
  "0110110",
  "1111111",
  "1111111",
  "0111110",
  "0011100",
  "0001000"
];

const SHELL_PATTERN = [
  "00000000111110000000000", // Linha 20 (Topo)
  "00000001111111000000000", // Linha 19
  "00000011010101100000000", // Linha 18
  "00001110101010111000000", // Linha 17
  "00011101110111011100000", // Linha 16
  "00011101101011011100000", // Linha 15
  "00011101101011011100000", // Linha 14
  "00101110110110111010000", // Linha 13
  "00110111010101110110000", // Linha 12
  "00111011100011101110000", // Linha 11
  "00011100110110011100000", // Linha 10
  "00001110010100111000000", // Linha 9
  "00000111000001110000000", // Linha 8
  "00000001100011000000000", // Linha 7
  "00000010111110100000000", // Linha 6
  "00000010100010100000000", // Linha 5
  "00000011011101100000000", // Linha 4
];

function renderPixelArt(container, pattern, unit = 5) {
  container.innerHTML = "";
  const cols = pattern[0].length;
  const rows = pattern.length;
  container.style.gridTemplateColumns = `repeat(${cols}, ${unit}px)`;
  container.style.gridTemplateRows = `repeat(${rows}, ${unit}px)`;
  pattern.forEach(row => {
    [...row].forEach(cell => {
      const i = document.createElement("i");
      if (cell === "1") i.classList.add("on");
      container.appendChild(i);
    });
  });
}
