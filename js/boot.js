import './vendor.js';
import './utils.js';
import './audio.js';
import './textures.js';
import './world.js';
import './characterModeler.js';
import './effects.js';
import './story.js';
import './npcs.js';
import './vehicles.js';
import './combat.js';
import './ui.js';
import './cameraInput.js';
import './main.js';

function startApp() {
  try {
    if (!window.KP || !window.KP.Main) {
      throw new Error('Modul game belum termuat');
    }
    window.KP.Main.start();
  } catch (err) {
    console.error(err);
    const el = document.getElementById('loading');
    if (el) {
      el.textContent = 'Gagal memulai game: ' + err.message + '. Pastikan browser mendukung WebGL.';
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}
