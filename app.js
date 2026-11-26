const cart = [];
let selectedCategory = "todos";
let currentPaymentId = null;
let statusTimer = null;

const money = value => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const productCards = [...document.querySelectorAll(".product-card")];

function renderCart() {
  const area = document.getElementById("cart-items");
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  document.getElementById("cart-count").textContent = count;
  document.getElementById("cart-total").textContent = money(total);

  if (!cart.length) {
    area.innerHTML = '<p class="empty-cart">Seu carrinho está vazio. Escolha um produto para começar.</p>';
    return;
  }

  area.innerHTML = cart.map((item, index) => `
    <div class="cart-line">
      <div><b>${escapeHtml(item.name)}</b><small>${money(item.price)} por unidade</small></div>
      <div class="quantity">
        <button type="button" data-action="minus" data-index="${index}" aria-label="Diminuir">−</button>
        <span>${item.quantity}</span>
        <button type="button" data-action="plus" data-index="${index}" aria-label="Aumentar">+</button>
        <button type="button" class="remove" data-action="remove" data-index="${index}">Remover</button>
      </div>
      <b class="line-total">${money(item.price * item.quantity)}</b>
    </div>`).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[char]));
}

productCards.forEach(card => {
  card.querySelector(".add-button").addEventListener("click", () => {
    const id = card.dataset.id;
    const existing = cart.find(item => item.id === id);
    if (existing) existing.quantity = Math.min(existing.quantity + 1, 20);
    else cart.push({
      id,
      name: card.dataset.name,
      price: Number(card.dataset.price),
      quantity: 1
    });
    renderCart();
    document.getElementById("carrinho").scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

document.getElementById("cart-items").addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const item = cart[Number(button.dataset.index)];
  if (!item) return;
  if (button.dataset.action === "plus") item.quantity = Math.min(item.quantity + 1, 20);
  if (button.dataset.action === "minus") item.quantity -= 1;
  if (button.dataset.action === "remove" || item.quantity <= 0) {
    cart.splice(Number(button.dataset.index), 1);
  }
  renderCart();
});

document.getElementById("go-cart").addEventListener("click", () => {
  document.getElementById("carrinho").scrollIntoView({ behavior: "smooth" });
});

document.getElementById("filters").addEventListener("click", event => {
  const button = event.target.closest("button[data-category]");
  if (!button) return;
  selectedCategory = button.dataset.category;
  document.querySelectorAll(".filter").forEach(el => el.classList.toggle("active", el === button));
  filterProducts();
});

document.getElementById("search").addEventListener("input", filterProducts);

function filterProducts() {
  const term = document.getElementById("search").value.trim().toLowerCase();
  productCards.forEach(card => {
    const matchesCategory = selectedCategory === "todos" || card.dataset.category === selectedCategory;
    const matchesSearch = card.dataset.name.toLowerCase().includes(term);
    card.hidden = !(matchesCategory && matchesSearch);
  });
}

document.getElementById("customer-cpf").addEventListener("input", event => {
  let value = event.target.value.replace(/\D/g, "").slice(0, 11);
  value = value.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  event.target.value = value;
});

document.getElementById("checkout-form").addEventListener("submit", async event => {
  event.preventDefault();
  const message = document.getElementById("checkout-message");
  const button = document.getElementById("pay-button");
  if (!cart.length) {
    message.textContent = "Adicione pelo menos um produto ao carrinho.";
    return;
  }

  const paymentMethod = document.querySelector('input[name="payment-method"]:checked').value;
  button.disabled = true;
  document.getElementById("pix-result").hidden = true;

  if (paymentMethod !== "pix") {
    const labels = {
      credit: "Cartão de crédito",
      debit: "Cartão de débito",
      boleto: "Boleto bancário",
      cash: "Dinheiro na entrega"
    };
    const orderNumber = "TS-" + Math.random().toString(36).slice(2, 8).toUpperCase();
    const orderTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const result = document.getElementById("pix-result");
    result.hidden = false;
    result.innerHTML = `
      <h3>Pedido demonstrativo criado!</h3>
      <p><b>Número do pedido:</b> ${orderNumber}</p>
      <p><b>Forma escolhida:</b> ${labels[paymentMethod]}</p>
      <p><b>Total:</b> ${money(orderTotal)}</p>
      <p class="demo-payment-warning">Esta é uma simulação para apresentação do projeto. Nenhum pagamento foi processado, nenhum boleto foi emitido e nenhum cartão foi cobrado.</p>
      <p>Obrigado por comprar na TechStore!</p>`;
    cart.length = 0;
    renderCart();
    document.getElementById("checkout-form").reset();
    document.querySelector('input[name="payment-method"][value="pix"]').checked = true;
    message.textContent = "Demonstração concluída.";
    button.disabled = false;
    button.innerHTML = 'Gerar Pix <span>→</span>';
    result.scrollIntoView({ behavior: "smooth" });
    return;
  }

  button.textContent = "Gerando Pix...";
  message.textContent = "Conectando ao provedor de pagamento Pix...";
  document.getElementById("pix-result").hidden = true;

  try {
    const response = await fetch("/api/create-pix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: cart.map(({ id, quantity }) => ({ id, quantity })),
        customer: {
          name: document.getElementById("customer-name").value.trim(),
          email: document.getElementById("customer-email").value.trim(),
          cpf: document.getElementById("customer-cpf").value.replace(/\D/g, "")
        }
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível gerar o Pix.");

    currentPaymentId = data.paymentId;
    document.getElementById("pix-result").hidden = false;
    document.getElementById("pix-status").textContent = "Status: " + data.status;
    document.getElementById("pix-copy").value = data.qrCode || "";
    const qr = document.getElementById("pix-qr");
    if (data.qrCodeBase64) {
      qr.src = `data:image/png;base64,${data.qrCodeBase64}`;
      qr.hidden = false;
    } else {
      qr.hidden = true;
    }
    const ticket = document.getElementById("open-ticket");
    if (data.ticketUrl) {
      ticket.href = data.ticketUrl;
      ticket.hidden = false;
    }
    message.textContent = "Cobrança criada. Faça o pagamento e aguarde a confirmação.";
    if (statusTimer) clearInterval(statusTimer);
    statusTimer = setInterval(checkPaymentStatus, 5000);
    document.getElementById("pix-result").scrollIntoView({ behavior: "smooth" });
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
    button.innerHTML = 'Gerar Pix <span>→</span>';
  }
});

async function checkPaymentStatus() {
  if (!currentPaymentId) return;
  try {
    const response = await fetch(`/api/payment-status/${encodeURIComponent(currentPaymentId)}`);
    if (!response.ok) return;
    const data = await response.json();
    document.getElementById("pix-status").textContent = `Status do pagamento: ${data.status}`;
    if (data.approved) {
      clearInterval(statusTimer);
      statusTimer = null;
      document.getElementById("pix-status").textContent = "Pagamento aprovado! Obrigado pela compra.";
      cart.length = 0;
      renderCart();
      document.getElementById("checkout-form").reset();
    }
  } catch (error) {
    console.warn("Não foi possível atualizar o status do Pix.", error);
  }
}

document.getElementById("copy-pix").addEventListener("click", async () => {
  const field = document.getElementById("pix-copy");
  if (!field.value) return;
  try {
    await navigator.clipboard.writeText(field.value);
    document.getElementById("copy-pix").textContent = "Código copiado!";
  } catch {
    field.select();
    document.execCommand("copy");
    document.getElementById("copy-pix").textContent = "Código copiado!";
  }
});

renderCart();
