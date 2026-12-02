/* PRESAGE — événements dynamiques, rendu DOM sans HTML injecté. */
(() => {
  'use strict';
  const TIME_ZONE = 'Europe/Paris';
  const REFRESH_MS = 60_000;
  const DATA_URL = '../data/event.json';
  const STAGE = { width: 1080, height: 1920 };
  const byId = (id) => document.getElementById(id);

  function fitStage() {
    const scale = Math.min(window.innerWidth / STAGE.width, window.innerHeight / STAGE.height);
    byId('event-stage').style.transform = `translate(-50%, -50%) scale(${scale})`;
  }
  function updateClock() {
    const now = new Date();
    byId('event-heure').textContent = new Intl.DateTimeFormat('fr-FR', {
      timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit'
    }).format(now);
    const date = new Intl.DateTimeFormat('fr-FR', {
      timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(now);
    const capitalized = date.charAt(0).toLocaleUpperCase('fr-FR') + date.slice(1);
    byId('event-date').textContent = capitalized;
  }
  function validateData(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Le document doit être un objet JSON.');
    if (typeof data.titrePage !== 'string' || !data.titrePage.trim()) throw new Error('titrePage est requis.');
    if (!Array.isArray(data.cartes)) throw new Error('cartes doit être un tableau.');
    for (const [index, card] of data.cartes.entries()) {
      if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error(`Carte ${index + 1} invalide.`);
      for (const field of ['titre', 'description']) {
        if (typeof card[field] !== 'string' || !card[field].trim()) throw new Error(`Champ « ${field} » manquant ou invalide dans la carte ${index + 1}.`);
      }
    }
    if (data.cartes.length > 6) throw new Error('La page prend en charge de 0 à 6 cartes.');
    return data;
  }
  function resolveImageUrl(image, jsonUrl) {
    if (typeof image !== 'string' || !image.trim()) return null;
    const path = image.trim();
    try {
      const resolved = new URL(path, jsonUrl);
      const base = new URL(jsonUrl);
      // Seuls les chemins relatifs de même origine et les URL HTTPS sont admis.
      if (/^https:\/\//i.test(path)) return resolved.protocol === 'https:' ? resolved.href : null;
      if (/^[a-z][a-z\d+.-]*:/i.test(path) || path.startsWith('/') || path.includes('\\')) return null;
      if (!['http:', 'https:', 'file:'].includes(resolved.protocol) || resolved.protocol !== base.protocol || resolved.origin !== base.origin) return null;
      return resolved.href;
    } catch (_) {
      return null;
    }
  }
  function makeCard(data, index, jsonUrl) {
    const article = document.createElement('article');
    article.className = 'event-card';
    article.style.setProperty('--event-index', String(index));

    const imageUrl = resolveImageUrl(data.image, jsonUrl);
    if (imageUrl) {
      const image = document.createElement('img');
      image.className = 'event-card__image';
      image.alt = typeof data.imageAlt === 'string' ? data.imageAlt : '';
      image.loading = 'lazy';
      image.onerror = () => image.remove();
      article.appendChild(image);
      image.src = imageUrl;
    }

    const title = document.createElement('h2');
    title.className = 'event-card__title';
    title.textContent = data.titre;
    const description = document.createElement('p');
    description.className = 'event-card__description';
    description.textContent = data.description;
    article.append(title, description);
    article.setAttribute('aria-label', `${data.titre}. ${data.description}`);
    return article;
  }
  function render(data, jsonUrl) {
    const cards = byId('event-cards');
    const message = byId('event-message');
    const fragment = document.createDocumentFragment();
    data.cartes.forEach((card, index) => fragment.appendChild(makeCard(card, index, jsonUrl)));
    const count = data.cartes.length;
    cards.className = `event-cards event-count-${count}`;
    cards.dataset.count = String(count);
    cards.replaceChildren(fragment);
    cards.hidden = data.cartes.length === 0;
    byId('event-titre-page').textContent = data.titrePage;
    if (data.cartes.length === 0) {
      message.textContent = 'Aucun événement à afficher pour le moment.';
      message.hidden = false;
    } else {
      message.textContent = '';
      message.hidden = true;
    }
  }
  async function loadData() {
    const message = byId('event-message');
    try {
      const response = await fetch(`${DATA_URL}?v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = validateData(await response.json());
      const jsonUrl = response.url || new URL(DATA_URL, document.baseURI).href;
      render(data, jsonUrl);
    } catch (error) {
      console.warn('[PRESAGE événement] Chargement des données impossible :', error.message);
      if (byId('event-cards').children.length === 0) {
        message.textContent = 'Les événements ne sont pas disponibles pour le moment.';
        message.hidden = false;
      }
    }
  }
  function init() {
    fitStage();
    window.addEventListener('resize', fitStage);
    updateClock();
    window.setInterval(updateClock, 1000);
    loadData();
    window.setInterval(loadData, REFRESH_MS);
  }
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', init, { once: true });
})();
