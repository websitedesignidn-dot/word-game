// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text for the HUD, the chain, the panels and the buttons.
// Text that holds a number is rebuilt only when the number changes, so a frame allocates
// nothing. Every screen is readable at a glance when shrunk: big title, short lines, and
// the game's feedback in a coloured banner.

import { FIELD, FONT, LIVES, PALETTE, ROUNDS_TOTAL, WORD_SECONDS } from './config.js';
import { MIN_WORD_LENGTH } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

/** Faint letters drifting on the backdrop, fixed places so every frame looks the same. */
const BACKDROP_LETTERS = [
  ['W', 60, 90], ['I', 180, 620], ['L', 320, 120], ['D', 1180, 110], ['C', 1080, 640],
  ['H', 520, 60], ['A', 760, 660], ['N', 940, 80], ['E', 60, 420], ['T', 1220, 380],
  ['R', 420, 680], ['O', 880, 620], ['P', 240, 300], ['S', 1060, 260],
];

const BUTTON = { width: 200, height: 56, gap: 24 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const roundLabel = cachedLabel('Round ');
  const finalLabel = cachedLabel('Final score ');
  const bestLabel = cachedLabel('Best ');
  const hintsLabel = cachedLabel('Hints left: ');
  /** The buttons drawn this frame, in logical coordinates, for click testing. */
  let buttons = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Logical point of a click given in canvas CSS pixels. */
  function toLogical(point) {
    return {
      x: (point.x * (window.devicePixelRatio || 1) - view.x) / view.scale,
      y: (point.y * (window.devicePixelRatio || 1) - view.y) / view.scale,
    };
  }

  /** The button id under a logical point, or null. */
  function buttonAt(point) {
    for (const button of buttons) {
      if (point.x >= button.x && point.x <= button.x + button.width
        && point.y >= button.y && point.y <= button.y + button.height) return button.id;
    }
    return null;
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function drawBackdrop() {
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.font = `700 44px ${FONT}`;
    context.fillStyle = '#2a2350';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const [letter, x, y] of BACKDROP_LETTERS) context.fillText(letter, x, y);
  }

  function drawButton(id, label, centreX, top, width, accent) {
    const x = centreX - width / 2;
    buttons.push({ id, x, y: top, width, height: BUTTON.height });
    context.fillStyle = accent ? PALETTE.accent : PALETTE.button;
    roundRect(x, top, width, BUTTON.height, 12);
    context.fill();
    context.strokeStyle = accent ? '#fff2c4' : PALETTE.buttonEdge;
    context.lineWidth = 2;
    context.stroke();
    text(label, centreX, top + 37, 24, accent ? '#241a00' : PALETTE.buttonText, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const width = 780;
    const height = 150 + lines.length * 36 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(title, FIELD.width / 2, y + 74, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      text(line.text, FIELD.width / 2, y + 150 + index * 36, line.size ?? 23, line.color ?? PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 24, PALETTE.accent, 'center');
    return { x, y, width, height };
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left');
    text(`${roundLabel(state.round)} / ${ROUNDS_TOTAL}`, FIELD.width / 2, 18, 28, PALETTE.text, 'center');
    let hearts = '';
    for (let life = 0; life < LIVES; life += 1) hearts += life < state.lives ? '♥ ' : '♡ ';
    text(hearts.trim(), FIELD.width - 24, 18, 28, PALETTE.wild, 'right');
    // The clock: a bar that drains over the word's seconds, red when it runs low.
    const fraction = Math.max(0, state.timeLeft / WORD_SECONDS);
    const barX = 24;
    const barY = 58;
    const barWidth = FIELD.width - 48;
    context.fillStyle = '#241d45';
    roundRect(barX, barY, barWidth, 12, 6);
    context.fill();
    context.fillStyle = fraction < 0.25 ? PALETTE.timerLow : PALETTE.timer;
    if (fraction > 0) {
      roundRect(barX, barY, barWidth * fraction, 12, 6);
      context.fill();
    }
    text(`${Math.ceil(state.timeLeft)}s`, FIELD.width - 24, 92, 18, PALETTE.muted, 'right');
  }

  function drawChain(state) {
    const words = state.chain;
    let y = 108;
    let x = 24;
    const gap = 14;
    context.font = `700 24px ${FONT}`;
    for (let index = 0; index < words.length; index += 1) {
      const word = words[index].toUpperCase();
      const width = context.measureText(word).width + 28;
      if (x + width > FIELD.width - 24 && index > 0) {
        x = 24;
        y += 56;
      }
      const isLast = index === words.length - 1;
      context.fillStyle = isLast ? PALETTE.chain : PALETTE.panel;
      roundRect(x, y, width, 44, 10);
      context.fill();
      context.strokeStyle = isLast ? '#bfe9ff' : PALETTE.panelEdge;
      context.lineWidth = 2;
      context.stroke();
      text(word, x + width / 2, y + 31, 24, isLast ? '#08222e' : PALETTE.text, 'center');
      x += width + gap;
      if (index < words.length - 1) {
        text('→', x - 2, y + 31, 24, PALETTE.muted, 'center');
        x += 18;
      }
    }
    return y + 56;
  }

  function drawPlay(state) {
    drawHud(state);
    const chainBottom = drawChain(state);
    // The wild letter, the round's twist, big enough to spot at a glance.
    const wildY = chainBottom + 8;
    text(`WILD LETTER:  ${state.wildLetter.toUpperCase()}`, FIELD.width / 2, wildY + 30, 30, PALETTE.wild, 'center');
    text('any word holding it pays DOUBLE — and once a round it can start your word instead', FIELD.width / 2, wildY + 62, 20, PALETTE.muted, 'center');

    const boxY = wildY + 92;
    const boxWidth = 560;
    const boxX = (FIELD.width - boxWidth) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(boxX, boxY, boxWidth, 92, 14);
    context.fill();
    context.strokeStyle = state.input.length >= MIN_WORD_LENGTH ? PALETTE.good : PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    const shown = state.input.length > 0 ? state.input.toUpperCase() : 'type a word…';
    text(shown, FIELD.width / 2, boxY + 60, 40, state.input.length > 0 ? PALETTE.text : PALETTE.muted, 'center');

    text(
      `Your word must start with ${state.requiredLetter.toUpperCase()}  ·  ${MIN_WORD_LENGTH}+ letters  ·  streak ${state.streak}`,
      FIELD.width / 2, boxY + 122, 22, PALETTE.muted, 'center',
    );

    // The verdict on the last word, good or bad, in plain words.
    if (state.feedbackAge < 3 && state.feedback.text) {
      const color = state.feedback.kind === 'good' ? PALETTE.good : state.feedback.kind === 'bad' ? PALETTE.bad : PALETTE.accent;
      text(state.feedback.text, FIELD.width / 2, boxY + 162, 26, color, 'center');
    }

    const buttonY = boxY + 196;
    buttons = [];
    drawButton('submit', 'SUBMIT  ⏎', FIELD.width / 2 - BUTTON.width / 2 - BUTTON.gap / 2, buttonY, BUTTON.width, true);
    drawButton('hint', `HINT  (${state.hintsLeft} left)`, FIELD.width / 2 + BUTTON.width / 2 + BUTTON.gap / 2, buttonY, BUTTON.width, false);
    text('Type letters, Enter to submit · Shift+H for a hint · Esc to pause', FIELD.width / 2, buttonY + 92, 20, PALETTE.muted, 'center');
  }

  const TITLE_LINES = [
    { text: 'Chain words: each new word must start with the LAST letter of the last one.', size: 23 },
    { text: 'APPLE → EAGLE → ELEPHANT → TIGER … 10 chained words wins the game.', size: 23, color: PALETTE.chain },
    { text: 'THE TWIST — every round has a WILD LETTER. A word holding it pays DOUBLE,', size: 23, color: PALETTE.wild },
    { text: 'and once a round it can start your word instead of the required letter.', size: 23, color: PALETTE.wild },
    { text: '20 seconds per word — run out and you lose a life. 3 lives. Hints cost 15 points.', size: 23 },
    { text: 'CONTROLS — type letters, Backspace to fix, Enter to submit, Shift+H hint, Esc pause.', size: 23 },
    { text: 'Mouse — click START, SUBMIT and HINT. No install, no network.', size: 23 },
  ];

  /** Paint one frame: the backdrop, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop();
    buttons = [];
    if (screen === SCREEN_TITLE) {
      const panel = drawPanel('WILD LETTER CHAIN', TITLE_LINES, 'Press SPACE or click START to play');
      drawButton('start', '▶  START', FIELD.width / 2, panel.y + panel.height + 16, 240, true);
      text(bestLabel(best), FIELD.width / 2, panel.y - 18, 20, PALETTE.muted, 'center');
      return;
    }
    if (screen === SCREEN_PLAY) {
      drawPlay(state);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      const panel = drawPanel('Paused', [{ text: 'The clock is waiting for you.' }], 'Press Esc or click RESUME');
      drawButton('resume', 'RESUME', FIELD.width / 2, panel.y + panel.height + 16, 220, true);
    } else if (screen === SCREEN_OVER) {
      const lines = [
        { text: finalLabel(state.score), size: 30, color: PALETTE.text },
        { text: bestLabel(best), size: 23 },
        { text: `${state.wordsChained} word${state.wordsChained === 1 ? '' : 's'} chained · best streak ${state.streak}`, size: 23 },
        { text: `The chain ended at: ${state.chain[state.chain.length - 1].toUpperCase()}`, size: 23 },
      ];
      const panel = drawPanel('Game over', lines, 'Press SPACE or click PLAY AGAIN');
      drawButton('again', '↻  PLAY AGAIN', FIELD.width / 2, panel.y + panel.height + 16, 260, true);
    } else if (screen === SCREEN_WON) {
      const rating = state.score >= 1500 ? 'LEXICON LEGEND!' : state.score >= 1000 ? 'WORDSMITH!' : 'CHAIN MASTER!';
      const chainWords = state.chain.map((word) => word.toUpperCase());
      const chainLines = [];
      for (let index = 0; index < chainWords.length; index += 5) {
        chainLines.push({ text: chainWords.slice(index, index + 5).join(' → '), size: 20, color: PALETTE.chain });
      }
      const lines = [
        { text: rating, size: 30, color: PALETTE.accent },
        { text: 'You chained all 10 words!', size: 23 },
        { text: finalLabel(state.score), size: 30, color: PALETTE.text },
        { text: bestLabel(best), size: 23 },
        ...chainLines,
      ];
      const panel = drawPanel('YOU WIN!', lines, 'Press SPACE or click PLAY AGAIN');
      drawButton('again', '↻  PLAY AGAIN', FIELD.width / 2, panel.y + panel.height + 16, 260, true);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, buttonAt, toLogical };
}
