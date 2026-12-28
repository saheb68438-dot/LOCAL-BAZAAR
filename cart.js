import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
const pincodeInput = document.querySelector("#buyerPincode");
const deliveryQuote = document.querySelector("#deliveryQuote");
let signedInUser = null;
let currentZone = null;
let quoteTimer = null;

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

async function lookupZone(pincode) {
  currentZone = null;
  if (!/^[1-9][0-9]{5}$/.test(pincode)) {
    deliveryQuote.textContent = "সঠিক ৬ সংখ্যার পিনকোড দিন।";
    return null;
  }
  deliveryQuote.textContent = "ডেলিভারি চার্জ দেখা হচ্ছে…";
  try {
    const zoneSnap = await getDoc(doc(db, "deliveryZones", pincode));
    if (!zoneSnap.exists() || zoneSnap.data().active !== true) {
      deliveryQuote.textContent = "এই পিনকোডে এখনো ডেলিভারি চার্জ নির্ধারণ করা হয়নি। অর্ডার করা যাবে না।";
      return null;
    }
    const data = zoneSnap.data();
    const charge = Number(data.deliveryCharge);
    if (!Number.isSafeInteger(charge) || charge < 0) {
      deliveryQuote.textContent = "এই এলাকার ডেলিভারি চার্জ সঠিকভাবে সেট করা নেই।";
      return null;
    }
    currentZone = { id: pincode, deliveryCharge: charge, zoneName: String(data.zoneName || "ডেলিভারি জোন") };
    const sellerCount = new Set(readCart().map(item => String(item.sellerId || ""))).size;
    deliveryQuote.textContent = "এলাকা: " + currentZone.zoneName
      + " · প্রতি বিক্রেতার অর্ডারে ডেলিভারি চার্জ: ₹" + charge.toLocaleString("en-IN")
      + " · আনুমানিক মোট: ₹" + (charge * sellerCount).toLocaleString("en-IN")
      + " (চূড়ান্ত কুরিয়ার ব্যবস্থা নিশ্চিত হলে কার্যকর হবে)";
    return currentZone;
  } catch (error) {
    deliveryQuote.textContent = error.code === "permission-denied"
      ? "ডেলিভারি জোন পড়ার অনুমতি নেই। Firestore Rules আপডেট করতে হবে।"
      : "ডেলিভারি চার্জ লোড করা যায়নি। আবার চেষ্টা করুন।";
    return null;
  }
}

pincodeInput.addEventListener("input", () => {
  clearTimeout(quoteTimer);
  currentZone = null;
  const value = pincodeInput.value.trim();
  if (value.length !== 6) {
    deliveryQuote.textContent = "৬ সংখ্যার পিনকোড দিলে ডেলিভারি চার্জ দেখা যাবে।";
    return;
  }
  quoteTimer = setTimeout(() => lookupZone(value), 300);
});
document.querySelector("#clearCart").addEventListener("click", () => saveCart([]));

onAuthStateChanged(auth, user => {
  signedInUser = user;
  if (user) document.querySelector("#buyerName").value = user.displayName || "";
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
  const buyerPincode = pincodeInput.value.trim();
  const buyerAddress = document.querySelector("#buyerAddress").value.trim();
  if (buyerName.length < 2 || buyerPhone.replace(/\D/g, "").length < 10 || buyerAddress.length < 8
      || !/^[1-9][0-9]{5}$/.test(buyerPincode)) {
    notice.textContent = "সঠিক নাম, ১০ সংখ্যার মোবাইল নম্বর, ৬ সংখ্যার পিনকোড এবং সম্পূর্ণ ঠিকানা দিন।";
    return;
  }
  placeButton.disabled = true;
  placeButton.textContent = "ডেলিভারি চার্জ যাচাই হচ্ছে…";
  try {
    const zone = await lookupZone(buyerPincode);
    if (!zone) throw new Error("এই পিনকোডের ডেলিভারি চার্জ সেট করা নেই। Admin-এর সঙ্গে যোগাযোগ করুন।");
    const batch = writeBatch(db);
    const orderGroupId = doc(collection(db, "orders")).id;
    const sellerFeeAssigned = new Set();
    const orderDocs = [];
    let productTotal = 0;
    let deliveryTotal = 0;
    for (const cartItem of cart) {
      if (!cartItem.id) throw new Error("কার্টের একটি পণ্যের তথ্য পাওয়া যায়নি। সেটি সরিয়ে আবার যোগ করুন।");
      const productSnap = await getDoc(doc(db, "products", String(cartItem.id)));
      if (!productSnap.exists()) throw new Error("কার্টের একটি পণ্য আর পাওয়া যাচ্ছে না। কার্ট থেকে সরিয়ে দিন।");
      const product = productSnap.data();
      const price = Number(product.price);
      if (!Number.isSafeInteger(price) || price < 1 || !product.sellerId) throw new Error("একটি পণ্যের দাম বা বিক্রেতার তথ্য সঠিক নয়।");
      const sellerId = String(product.sellerId);
      const deliveryCharge = sellerFeeAssigned.has(sellerId) ? 0 : zone.deliveryCharge;
      sellerFeeAssigned.add(sellerId);
      const orderRef = doc(collection(db, "orders"));
      batch.set(orderRef, {
        orderGroupId,
        buyerUid: user.uid,
        buyerName,
        buyerPhone,
        buyerAddress,
        buyerPincode,
        deliveryZoneId: zone.id,
        deliveryCharge,
        productId: productSnap.id,
        productName: String(product.name || "পণ্য"),
        price,
        sellerId,
        sellerName: String(product.sellerName || ""),
        paymentMethod: "COD",
        status: "pending",
        createdAt: serverTimestamp()
      });
      orderDocs.push(orderRef.id);
      productTotal += price;
      deliveryTotal += deliveryCharge;
    }
    await batch.commit();
    localStorage.removeItem("lbCart");
    checkoutForm.reset();
    currentZone = null;
    deliveryQuote.textContent = "পিনকোড দিলে ডেলিভারি চার্জ দেখা যাবে।";
    document.querySelector("#buyerName").value = user.displayName || buyerName;
    renderCart();
    notice.textContent = "অর্ডার সফলভাবে জমা হয়েছে! পণ্যের দাম ₹" + productTotal.toLocaleString("en-IN")
      + " + ডেলিভারি ₹" + deliveryTotal.toLocaleString("en-IN")
      + " · মোট COD ₹" + (productTotal + deliveryTotal).toLocaleString("en-IN");
    window.location.href = "orders.html";
  } catch (error) {
    console.error("Order placement failed:", error);
    notice.textContent = error.code === "permission-denied"
      ? "অর্ডার জমা হয়নি। Firestore Rules-এ নতুন পিনকোড ও ডেলিভারি ফিল্ডের অনুমতি যোগ করতে হবে।"
      : (error.message || "অর্ডার জমা হয়নি। আবার চেষ্টা করুন।");
  } finally {
    placeButton.disabled = false;
    placeButton.textContent = "অর্ডার নিশ্চিত করুন";
  }
});
renderCart();