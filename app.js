import { readConfig, fetchRanking } from './leaderboard.js';

const $ = id => document.getElementById(id);
const status = $('status');
const button = $('refresh');
const rows = $('scores');
let config;
let busy = false;
let lastSuccess = false;

function render(values) {
  const fragment = document.createDocumentFragment();
  values.forEach((value, index) => {
    const row = document.createElement('tr');
    if (value.place === 1) row.className = 'first';
    const place = document.createElement('td');
    place.className = 'place';
    place.textContent = String(value.place).padStart(2, '0');
    const player = document.createElement('td');
    player.className = 'player';
    const avatar = document.createElement('span');
    avatar.className = 'player-label';
    avatar.textContent = [...value.nickname][0].toLocaleUpperCase('pl-PL');
    avatar.setAttribute('aria-hidden', 'true');
    player.append(avatar, document.createTextNode(value.nickname));
    if (value.player_id) {
      const id = document.createElement('span');
      id.className = 'player-id';
      id.textContent = 'ID ' + value.player_id;
      player.append(id);
    }
    const score = document.createElement('td');
    score.className = 'points';
    score.textContent = value.score.toLocaleString('pl-PL');
    const date = document.createElement('td');
    date.className = 'date';
    const time = document.createElement('time');
    time.dateTime = value.created_at;
    time.textContent = new Date(value.created_at).toLocaleString('pl-PL', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      timeZone: 'Europe/Warsaw',
    });
    date.append(time);
    row.append(place, player, score, date);
    fragment.append(row);
  });
  rows.replaceChildren(fragment);
  $('empty').hidden = values.length > 0;
}

async function refresh() {
  if (busy || !config) return;
  busy = true;
  button.disabled = true;
  $('ranking').setAttribute('aria-busy', 'true');
  try {
    const values = await fetchRanking(config);
    render(values);
    lastSuccess = true;
    status.className = 'notice';
    status.textContent = values.some(v => v.legacy)
      ? 'Tryb zgodności: wyświetlamy stary ranking. Pełny ranking z remisami zostanie aktywowany po wdrożeniu leaderboard_v2 w Supabase.'
      : (config.local ? 'Tryb demonstracyjny · wyniki z symulatora, lokalna baza danych.' : '');
    $('connection').textContent = config.local ? 'Demonstracja lokalna' : 'Ranking online';
    $('connection-dot').classList.remove('muted');
    $('updated').textContent = `Aktualizacja: ${new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
  } catch {
    status.className = 'notice error';
    status.textContent = lastSuccess
      ? 'Brak połączenia. Pokazujemy ostatnio pobrane wyniki; ponowimy próbę za 30 sekund.'
      : 'Ranking jest chwilowo niedostępny. Spróbuj ponownie za chwilę.';
    $('connection').textContent = 'Brak połączenia';
    $('connection-dot').classList.add('muted');
  } finally {
    busy = false;
    button.disabled = false;
    $('ranking').setAttribute('aria-busy', 'false');
  }
}

try { config = readConfig(window.ARCADE_CONFIG); }
catch { config = null; }
if (!config) {
  status.textContent = 'Ranking oczekuje na uruchomienie. Wyniki pojawią się po podłączeniu usługi.';
  $('connection').textContent = 'Oczekiwanie na uruchomienie';
  button.disabled = true;
} else {
  button.addEventListener('click', refresh);
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
