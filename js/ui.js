// js/ui.js

export function setupUI(onStart) {
  const startScreen = document.getElementById('start-screen');
  const smartSlider = document.getElementById('smart-count');
  const smartLabel = document.getElementById('smart-label');
  const startBtn = document.getElementById('start-btn');

  smartSlider.addEventListener('input', () => {
    smartLabel.textContent = smartSlider.value;
  });

  startBtn.addEventListener('click', () => {
    const smartCount = parseInt(smartSlider.value);
    startScreen.style.display = 'none';
    onStart(smartCount);
  });
}

export function showEndScreen(title, message, titleColor, onRetry) {
  const endScreen = document.getElementById('end-screen');
  const endTitle = document.getElementById('end-title');
  const endMessage = document.getElementById('end-message');
  const retryBtn = document.getElementById('retry-btn');

  endTitle.textContent = title;
  endTitle.style.color = titleColor;
  endMessage.textContent = message;
  endScreen.style.display = 'flex';

  retryBtn.onclick = () => {
    endScreen.style.display = 'none';
    onRetry();
  };
}

export function hideEndScreen() {
  document.getElementById('end-screen').style.display = 'none';
}
