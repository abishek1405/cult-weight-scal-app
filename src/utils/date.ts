const MS_DAY = 86400000;

export const startOfDay = (ts: number) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export const daysBetween = (a: number, b: number) =>
  Math.round((startOfDay(b) - startOfDay(a)) / MS_DAY);

export const ageFromBirthDate = (birthDate: number, now = Date.now()) => {
  const b = new Date(birthDate);
  const n = new Date(now);
  let age = n.getFullYear() - b.getFullYear();
  const m = n.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < b.getDate())) age--;
  return Math.max(0, age);
};

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

export const formatDate = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const formatShortDate = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const formatTime = (ts: number) => {
  const d = new Date(ts);
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ampm}`;
};

export const formatDateTime = (ts: number) => `${formatDate(ts)} · ${formatTime(ts)}`;

export const formatRelative = (ts: number, now = Date.now()) => {
  const diff = now - ts;
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  const days = daysBetween(ts, now);
  if (days === 0) return `Today, ${formatTime(ts)}`;
  if (days === 1) return `Yesterday, ${formatTime(ts)}`;
  if (days < 7) return `${DAYS[new Date(ts).getDay()]}, ${formatTime(ts)}`;
  return formatDate(ts);
};

export const greeting = (now = Date.now()) => {
  const h = new Date(now).getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

export const isoDateInput = (ts: number) => {
  const d = new Date(ts);
  const p = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
