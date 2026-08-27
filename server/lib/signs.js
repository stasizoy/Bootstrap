// Convention shared by board movements and component movements:
// Приход -> qty is stored positive (+qty)
// Расход -> qty is stored negative (-|qty|)
// Корректировка -> qty is taken as typed, sign included (lets stock be nudged up or down)
function signedQty(operationType, qty) {
  const n = Number(qty) || 0;
  if (operationType === 'Приход') return Math.abs(n);
  if (operationType === 'Расход') return -Math.abs(n);
  return n; // Корректировка or anything else: trust the typed value
}

module.exports = { signedQty };
