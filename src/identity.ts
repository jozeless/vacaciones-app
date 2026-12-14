const accents: Record<string, string> = {
  restaurant: "food",
  meal: "food",
  evento_gastronomico: "food",
  hotel: "rest",
  descanso: "rest",
  route: "transport",
  mode: "transport",
  flight: "transport",
  transport: "transport",
  mercado: "shopping",
  mercado_y_paseo: "shopping",
  compras: "shopping",
  provisiones: "shopping",
  parque: "nature",
  parque_infantil: "nature",
  naturaleza: "nature",
  paseo: "nature",
  parada_panoramica: "nature",
  jardin: "nature",
  activity: "culture",
  event: "culture",
};

export function accent(kind: string, category?: string) {
  return accents[category ?? ""] ?? accents[kind] ?? "info";
}
