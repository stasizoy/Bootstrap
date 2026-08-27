import { renderProjects } from './pages/projects.js';
import { renderBoardsList } from './pages/boardsList.js';
import { renderBoardDetail } from './pages/boardDetail.js';
import { renderComponents } from './pages/components.js';
import { renderMovements } from './pages/movements.js';

const app = document.getElementById('app');

function setActiveNav(section) {
  document.querySelectorAll('.nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === section);
  });
}

async function route() {
  const hash = location.hash || '#/projects';
  const [, section, id] = hash.match(/^#\/([^/]*)(?:\/(.*))?$/) || [];
  app.innerHTML = '';

  try {
    if (!section || section === 'projects') {
      setActiveNav('projects');
      await renderProjects(app);
    } else if (section === 'boards' && !id) {
      setActiveNav('boards');
      await renderBoardsList(app);
    } else if (section === 'boards' && id) {
      setActiveNav('boards');
      await renderBoardDetail(app, id);
    } else if (section === 'components') {
      setActiveNav('components');
      await renderComponents(app);
    } else if (section === 'movements') {
      setActiveNav('movements');
      await renderMovements(app);
    } else {
      app.textContent = 'Страница не найдена';
    }
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="empty">Ошибка загрузки: ${e.message}</div>`;
  }
}

window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', route);
