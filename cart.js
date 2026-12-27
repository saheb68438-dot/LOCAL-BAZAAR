import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBdCkOspMgmdjw1dm2I_Xxf42wgJFDDBpE",
  authDomain: "local-bazaar-ab7cc.firebaseapp.com",
  projectId: "local-bazaar-ab7cc",
  storageBucket: "local-bazaar-ab7cc.firebasestorage.app",
  messagingSenderId: "867662193254",
  appId: "1:867662193254:web:a0efbbf8a32a7"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const itemsRoot = document.querySelector("#cartItems");
const summary = document.querySelector("#cartSummary");
const totalNode = document.querySelector("#cartTotal");
const checkoutPanel = document.querySelector("#checkoutPanel");
const checkoutForm = document.querySelector("#checkoutForm");
const notice = document.querySelector("#checkoutNotice");
const placeButton = document.querySelector("#placeOrder");
let signedInUser = null;

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem("lbCart") || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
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
    checkoutPanel.hidden = true;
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
  checkoutPanel.hidden = false;
}
document.querySelector("#clearCart").addEventListener("click", () => saveCart([]));

onAuthStateChanged(auth, user => {
  signedInUser = user;
  if (user) {
    document.querySelector("#buyerName").value = user.displayName || "";
  }
});

checkoutForm.addEventListener("submit", async event => {
  event.preventDefault();
  notice.textContent = "";
  const user = signedInUser;
  if (!user) {
    notice.textContent = "অর্ডার দিতে আগে আপনার অ্যাকাউন্টে লগইন করুন।";
    return;
  }
  const cart = readCart();
  if (!cart.length) {
    notice.textContent = "আপনার কার্ট খালি।";
    return;
  }
  const buyerName = document.querySelector("#buyerName").value.trim();
  const buyerPhone = document.querySelector("#buyerPhone").value.trim();
  const buyerAddress = document.querySelector("#buyerAddress").value.trim();
  if (buyerName.length < 2 || buyerPhone.replace(/\D/g, "").length < 10 || buyerAddress.length < 8) {
    notice.textContent = "সঠিক নাম, ১০ সংখ্যার মোবাইল নম্বর এবং সম্পূর্ণ ঠিকানা দিন।";
    return;
  }
  placeButton.disabled = true;
  placeButton.textContent = "অর্ডার জমা হচ্ছে…";
  try {
    const items = [];
    const sellerIds = new Set();
    let total = 0;
    for (const cartItem of cart) {
      if (!cartItem.id) throw new Error("কার্টের একটি পণ্যের তথ্য পাওয়া যায়নি। সেটি সরিয়ে আবার যোগ করুন।");
      const productSnap = await getDoc(doc(db, "products", String(cartItem.id)));
      if (!productSnap.exists()) throw new Error("কার্টের একটি পণ্য আর পাওয়া যাচ্ছে না। কার্ট থেকে সরিয়ে দিন।");
      const product = productSnap.data();
      const price = Number(product.price);
      if (!Number.isSafeInteger(price) || price < 1) throw new Error("একটি পণ্যের দাম সঠিক নয়।");
      if (product.sellerId) sellerIds.add(product.sellerId);
      items.push({
        productId: productSnap.id,
        name: String(product.name || "পণ্য"),
        price,
        sellerId: String(product.sellerId || ""),
        sellerName: String(product.sellerName || "")
      });
      total += price;
    }
    if (!sellerIds.size) throw new Error("বিক্রেতার তথ্য পাওয়া যায়নি; এখন এই পণ্য অর্ডার করা যাচ্ছে না।");
    const orderRef = await addDoc(collection(db, "orders"), {
      buyerUid: user.uid,
      buyerName,
      buyerPhone,
      buyerAddress,
      items,
      sellerIds: Array.from(sellerIds),
      total,
      paymentMethod: "COD",
      status: "pending",
      createdAt: serverTimestamp()
    });
    localStorage.removeItem("lbCart");
    checkoutForm.reset();
    document.querySelector("#buyerName").value = user.displayName || buyerName;
    renderCart();
    notice.textContent = "অর্ডার সফলভাবে জমা হয়েছে! অর্ডার নম্বর: " + orderRef.id;
    window.location.href = "orders.html";
  } catch (error) {
    console.error("Order placement failed:", error);
    notice.textContent = error.code === "permission-denied"
      ? "অর্ডার জমা হয়নি। Firebase Firestore Rules-এ orders অনুমতি যোগ করতে হবে।"
      : (error.message || "অর্ডার জমা হয়নি। আবার চেষ্টা করুন।");
  } finally {
    placeButton.disabled = false;
    placeButton.textContent = "অর্ডার নিশ্চিত করুন";
  }
});
renderCart();