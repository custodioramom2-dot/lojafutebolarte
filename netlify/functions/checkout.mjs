// Os preços cobrados saem DESTA lista, nunca do navegador.
// Ao mudar um preço, mude também em public/index.html.
const FRETE = 0;
const PRODUTOS = [
  ["Chuteira Campo Nike Mercurial Vapor 17 Club", 349.9, ["33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43"]],
  ["Chuteira Campo Nike Tiempo Maestro Club Low", 299.99, ["33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43"]],
  ["Chuteira Campo Costurada Original Futebol Profissional", 89.99, ["33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43"]],
  ["Chuteira Masculina Campo Kappa Milan II Original Adulto Leve Confortável", 79.99, ["33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43"]],
  ["Chuteira Futsal Salão Profissional Palmilha Gel Quadra Masculina Infantil Feminina Colada Costurada", 65.9, ["33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43"]],
  ["Chuteira Futsal Profissional Tênis Salão Quadra Antiderrapante Solado Reforçado Masculino e Feminino", 49.99, ["33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43"]],
  ["Meião Penalty Matis Adulto 39-44", 35.9, ["39-44"]],
  ["Manguito Kanxa Caminhada Ciclismo Vôlei Atividade Física LIGHT", 29.99, ["P/M", "G/GG"]],
  ["Bolsa Mala Academia Viagem Imagem Impermeável T60 Original Fitness Transversal Casual Masculino Feminino Multineos", 35.9, [""]],
  ["Meia Antiderrapante Esportiva MDL 01", 9.99, ["Preta", "Laranja", "Roxa", "Branca", "Vermelha", "Azul-clara", "Azul", "Amarela", "Verde"]]
];

export default async (req) => {
  if (req.method !== "POST") return new Response("Método não permitido", { status: 405 });
  const token = Netlify.env.get("MP_ACCESS_TOKEN");
  if (!token) return new Response("MP_ACCESS_TOKEN não configurado", { status: 500 });

  let itens;
  try { ({ itens } = await req.json()); } catch { return new Response("Pedido inválido", { status: 400 }); }
  if (!Array.isArray(itens) || !itens.length || itens.length > 30) return new Response("Carrinho inválido", { status: 400 });

  const lista = [];
  for (const item of itens) {
    const p = PRODUTOS[item?.i];
    const tamanho = String(item?.s ?? "");
    if (!Number.isInteger(item?.i) || !p || !p[2].includes(tamanho)) return new Response("Produto inválido", { status: 400 });
    lista.push({ title: tamanho ? `${p[0]} (${item.i === 9 ? "cor" : "tam."} ${tamanho})` : p[0], quantity: 1, currency_id: "BRL", unit_price: p[1] });
  }
  if (FRETE) lista.push({ title: "Frete", quantity: 1, currency_id: "BRL", unit_price: FRETE });

  const pedido = "FA-" + crypto.randomUUID().slice(0, 8).toUpperCase();
  const site = new URL(req.url).origin;
  const resposta = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      items: lista,
      external_reference: pedido,
      back_urls: {
        success: `${site}/?pagamento=retorno`,
        pending: `${site}/?pagamento=pendente`,
        failure: `${site}/?pagamento=falha`,
      },
      auto_return: "approved",
      payment_methods: { installments: 6 },
    }),
  });
  if (!resposta.ok) {
    console.error("Mercado Pago", resposta.status, await resposta.text());
    return new Response("Erro ao criar o pagamento", { status: 502 });
  }
  const { init_point } = await resposta.json();
  return Response.json({
    url: init_point,
    pedido,
    itens: lista.map((x) => x.title).join(" | "),
    total: (lista.reduce((a, x) => a + Math.round(x.unit_price * 100), 0) / 100).toFixed(2),
  });
};

export const config = { path: "/api/checkout" };
