export default function formatOrderReference(id) {
  return `TK-${String(id).toUpperCase()}`;
}
