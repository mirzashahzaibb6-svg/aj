export const USERS = [
  { id: 'ali', name: 'Ali Khan', email: 'ali@demo.test' },
  { id: 'sara', name: 'Sara Ahmed', email: 'sara@demo.test' },
  { id: 'john', name: 'John Lee', email: 'john@demo.test' },
];
export const canAccess = (doc, uid) => !!doc && (doc.owner === uid || doc.shared.includes(uid));
export const canShare = (doc, uid) => !!doc && doc.owner === uid;
export function cleanTitle(t) {
  const s = String(t ?? '').trim();
  return s ? s.slice(0, 120) : 'Untitled document';
}
