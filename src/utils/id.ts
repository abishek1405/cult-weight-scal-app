let counter = 0;

/** Collision-resistant enough for a single-device local database. */
export const makeId = (prefix = 'id') => {
  counter = (counter + 1) % 0xffff;
  const rand = Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}_${rand}`;
};
