import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, getDocs, query, where, orderBy } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
const root = document.querySelector("#ordersList");

function addText(parent, tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  parent.append(node);
  return node;
}
function renderEmpty(message) {
  root.replaceChildren();
  const box = document.createElement("div");
  box.className = "cart-empty";
  addText(box, "h2", message);
  const link = document.createElement("a");
  link.href = "index.html#products";
  link.textContent = "পণ্য দেখতে ফিরে যান";
  box.append(link);
  root.append(box);
}
onAuthStateChanged(auth, async user => {
  if (!user) {
    renderEmpty("অর্ডার দেখতে আগে লগইন করুন।");
    const link = root.querySelector("a");
    link.href = "auth.html";
    link.textContent = "লগইন করুন";
    return;
  }
  root.textContent = "অর্ডার লোড হচ্ছে…";
  try {
    const result = await getDocs(query(collection(db, "orders"), where("buyerUid", "==", user.uid)));
    if (result.empty) {
      renderEmpty("এখনো কোনো অর্ডার নেই।");
      return;
    }
    root.replaceChildren();
    const orders = result.docs.sort((a,b) => {
      const at = a.data().createdAt?.toMillis?.() || 0;
      const bt = b.data().createdAt?.toMillis?.() || 0;
      return bt-at;
    });
    orders.forEach(snapshot => {
      const order = snapshot.data();
      const card = document.createElement("article");
      card.className = "cart-item";
      addText(card, "h2", "অর্ডার #" + snapshot.id.slice(0,8));
      addText(card, "p", "অবস্থা: " + (order.status === "pending" ? "নতুন অর্ডার" : order.status));
      addText(card, "p", "পেমেন্ট: পণ্য হাতে পেয়ে টাকা (COD)");
      (Array.isArray(order.items) ? order.items : []).forEach(item => {
        addText(card, "p", String(item.name || "পণ্য") + " — ₹" + Number(item.price || 0).toLocaleString("en-IN"));
      });
      addText(card, "strong", "মোট: ₹" + Number(order.total || 0).toLocaleString("en-IN"));
      addText(card, "p", "ডেলিভারি ঠিকানা: " + String(order.buyerAddress || ""));
      root.append(card);
    });
  } catch (error) {
    console.error("Could not load orders:", error);
    renderEmpty(error.code === "permission-denied"
      ? "অর্ডার দেখার অনুমতি নেই। Firestore Rules-এ orders read অনুমতি যোগ করতে হবে।"
      : "অর্ডার লোড করা যায়নি। আবার চেষ্টা করুন।");
  }
});