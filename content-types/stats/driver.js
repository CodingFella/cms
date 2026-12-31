// Icons: Lucide (ISC license, https://lucide.dev/license), as lines in a square of 24.
const ICONS = {
  education:
    'M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0zM22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5',
  gift: 'M4 8h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5',
  money: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zM16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 18V6',
  handshake:
    'm11 17 2 2a1 1 0 1 0 3-3M14 14l2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4M21 3l1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8',
  heart:
    'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
  person: 'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0zM20 21a8 8 0 0 0-16 0',
};

export default function driver(entry, context) {
  // A number means nothing without its label, so a half-filled one never ships.
  const items = (entry.items || [])
    .filter(({ number, label }) => number && label)
    .map((item) => ({ ...item, iconPath: ICONS[item.icon] }));
  // Many in rows of three, and four in rows of two
  const width = items.length > 4 ? 'max-w-240' : items.length === 4 ? 'max-w-160' : '';
  // Long ones, such as $28,552,618, only fit beside each other in smaller letters.
  const size = items.some(({ number }) => number.length > 6) ? 'text-[2.25rem]/[1.2]' : 'text-stat';
  return { ...entry, items, width, size };
}
