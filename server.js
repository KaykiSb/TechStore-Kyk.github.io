require("dotenv").config();

const express = require("express");
const crypto = require("crypto");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const MP_ACCESS_TOKEN = process.env.MP_ACCESS_TOKEN;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PRODUCTS = {
  "fone-bluetooth": { id: "fone-bluetooth", name: "Fone Bluetooth", price: 189.90 },
  "smartwatch": { id: "smartwatch", name: "Smartwatch", price: 299.90 },
  "caixa-som": { id: "caixa-som", name: "Caixa de som portátil", price: 159.90 },
  "notebook": { id: "notebook", name: "Notebook", price: 2899.90 },
  "teclado": { id: "teclado", name: "Teclado mecânico", price: 249.90 },
  "mouse": { id: "mouse", name: "Mouse sem fio", price: 99.90 }
};

function money(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

app.get("/api/config", (_req, res) => {
  res.json({ pixConfigured: Boolean(MP_ACCESS_TOKEN) });
});

app.post("/api/create-pix", async (req, res) => {
  try {
    if (!MP_ACCESS_TOKEN) {
      return res.status(503).json({
        error: "O Pix ainda não está ativado. Configure MP_ACCESS_TOKEN no arquivo .env usando as credenciais da sua conta Mercado Pago."
      });
    }

    const { items, customer } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "Seu carrinho está vazio." });
    }
    if (!customer || !customer.name || !customer.email || !customer.cpf) {
      return res.status(400).json({ error: "Informe nome, e-mail e CPF do pagador para gerar o Pix." });
    }

    // O servidor confere os preços no catálogo. Nunca confia no valor enviado pelo navegador.
    const normalizedItems = [];
    for (const item of items) {
      const product = PRODUCTS[item.id];
      const quantity = Number(item.quantity);
      if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return res.status(400).json({ error: "Há um produto ou quantidade inválida no carrinho." });
      }
      normalizedItems.push({ ...product, quantity });
    }

    const total = money(normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0));
    const [firstName, ...lastParts] = String(customer.name).trim().split(/\s+/);
    const lastName = lastParts.join(" ") || firstName;

    const paymentBody = {
      transaction_amount: total,
      description: `Pedido TechStore - ${normalizedItems.map(i => `${i.quantity}x ${i.name}`).join(", ")}`.slice(0, 250),
      payment_method_id: "pix",
      payer: {
        email: String(customer.email).trim(),
        first_name: firstName,
        last_name: lastName,
        identification: {
          type: "CPF",
          number: String(customer.cpf).replace(/\D/g, "")
        }
      },
      notification_url: `${BASE_URL}/api/mercadopago-webhook`
    };

    const idempotencyKey = crypto.randomUUID();
    const mpResponse = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${MP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": idempotencyKey
      },
      body: JSON.stringify(paymentBody)
    });

    const payment = await mpResponse.json();
    if (!mpResponse.ok) {
      console.error("Mercado Pago API error:", payment);
      return res.status(502).json({
        error: payment.message || "Não foi possível gerar o Pix. Confira os dados e as credenciais do Mercado Pago."
      });
    }

    const pix = payment.point_of_interaction?.transaction_data || {};
    return res.status(201).json({
      paymentId: payment.id,
      status: payment.status,
      statusDetail: payment.status_detail,
      amount: total,
      qrCode: pix.qr_code || null,
      qrCodeBase64: pix.qr_code_base64 || null,
      ticketUrl: pix.ticket_url || null
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Erro interno ao processar o pedido." });
  }
});

app.get("/api/payment-status/:id", async (req, res) => {
  try {
    if (!MP_ACCESS_TOKEN) return res.status(503).json({ error: "Pix não configurado." });
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: "Identificador inválido." });

    const response = await fetch(`https://api.mercadopago.com/v1/payments/${req.params.id}`, {
      headers: { "Authorization": `Bearer ${MP_ACCESS_TOKEN}` }
    });
    const payment = await response.json();
    if (!response.ok) return res.status(502).json({ error: "Não foi possível consultar o pagamento." });

    res.json({
      id: payment.id,
      status: payment.status,
      statusDetail: payment.status_detail,
      approved: payment.status === "approved"
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Erro ao consultar o pagamento." });
  }
});

// Endpoint para notificações. A confirmação exibida ao comprador é consultada na API
// do Mercado Pago; não se deve considerar o conteúdo do webhook, sozinho, como prova de pagamento.
app.post("/api/mercadopago-webhook", async (req, res) => {
  console.log("Notificação Mercado Pago recebida:", JSON.stringify(req.body));
  res.sendStatus(200);
});

app.listen(PORT, () => {
  console.log(`TechStore disponível em ${BASE_URL}`);
});
