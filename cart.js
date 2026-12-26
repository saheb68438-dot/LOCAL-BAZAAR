const itemsRoot = document.querySelector("#cartItems");
const summary = document.querySelector("#cartSummary");
const totalNode = document.querySelector("#cartTotal");

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem("lbCart") || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem("lbCart", JSON.stringify(cart));
  renderCart();
}

function renderCart() {
  const cart = readCart();
  itemsRoot.replaceChildren();

  if (!cart.length) {
    const empty = document.createElement("div");
    empty.className = "cart-empty";
    const message = document.createElement("p");
    message.textContent = "আপনার কার্ট এখন খালি।";
    const link = document.createElement("a");
    link.href = "index.html#products";
    link.textContent = "পণ্য দেখতে ফিরে যান";
    empty.append(message, link);
    itemsRoot.append(empty);
    summary.hidden = true;
    return;
  }

  let total = 0;
  cart.forEach((item, index) => {
    const price = Number(item.price);
    const safePrice = Number.isFinite(price) && price >= 0 ? price : 0;
    total += safePrice;

    const row = document.createElement("article");
    row.className = "cart-item";
    const details = document.createElement("div");
    details.className = "cart-item-details";
    const name = document.createElement("h2");
    name.textContent = String(item.name || "পণ্য");
    const amount = document.createElement("p");
    amount.textContent = "₹" + safePrice.toLocaleString("en-IN");
    details.append(name, amount);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-cart-item";
    remove.textContent = "সরান";
    remove.addEventListener("click", () => {
      const latest = readCart();
      latest.splice(index, 1);
      saveCart(latest);
    });

    row.append(details, remove);
    itemsRoot.append(row);
  });

  totalNode.textContent = "₹" + total.toLocaleString("en-IN");
  summary.hidden = false;
}

document.querySelector("#clearCart").addEventListener("click", () => {
  saveCart([]);
});

renderCart();