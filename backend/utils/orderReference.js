export default function formatOrderReference(id) {
  return `TK-${id.toString().toUpperCase()}`;
}
