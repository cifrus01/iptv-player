export function createChannelItem({ title, logo, group, index, isActive, onClick }) {
  const item = document.createElement('div');
  item.className = 'channel-item' + (isActive ? ' active' : '');
  item.tabIndex = 0;
  item.dataset.index = String(index);
  item.addEventListener('click', onClick);
  item.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  });

  const logoEl = document.createElement('div');
  logoEl.className = 'ch-logo';
  if (logo) {
    const img = document.createElement('img');
    img.src = logo;
    img.alt = '';
    img.width = 36;
    img.height = 36;
    img.style.objectFit = 'cover';
    img.style.width = '36px';
    img.style.height = '36px';
    img.style.borderRadius = '6px';
    logoEl.textContent = '';
    logoEl.appendChild(img);
  } else {
    logoEl.textContent = 'LOGO';
  }

  const titleEl = document.createElement('div');
  titleEl.className = 'ch-title';
  titleEl.textContent = title || 'Channel';

  const metaEl = document.createElement('div');
  metaEl.className = 'ch-meta';
  metaEl.textContent = group || '';

  item.appendChild(logoEl);
  item.appendChild(titleEl);
  item.appendChild(metaEl);
  return item;
}

