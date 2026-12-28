import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, getDocs, query, where, doc, updateDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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

const statusLabels = {
  pending: "নতুন অর্ডার",
  accepted: "অর্ডার গ্রহণ করা হয়েছে",
  shipped: "পাঠানো হয়েছে",
  delivered: "ডেলিভারি সম্পন্ন",
  cancelled: "অর্ডার বাতিল"
};
const statusSteps = ["pending", "accepted", "shipped", "delivered"];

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
      const currentStatus = [...statusSteps, "cancelled"].includes(order.status) ? order.status : "pending";
      addText(card, "p", "অবস্থা: " + statusLabels[currentStatus]);
      if (currentStatus === "delivered") {
        const deliveredNote = document.createElement("div");
        deliveredNote.textContent = "🎉 আপনার অর্ডারটি সফলভাবে ডেলিভারি সম্পন্ন হয়েছে। LOCAL BAZAAR থেকে কেনাকাটার জন্য ধন্যবাদ!";
        deliveredNote.setAttribute("role", "status");
        deliveredNote.style.cssText = "margin:12px 0;padding:14px;border:1px solid #a7d9b1;border-radius:12px;background:#effaf1;color:#176b2c;font-weight:700;line-height:1.6";
        card.append(deliveredNote);
      }
      const progress = document.createElement("ol");
      progress.className = "order-progress";
      progress.style.paddingLeft = "22px";
      progress.style.lineHeight = "1.9";
      const currentIndex = statusSteps.indexOf(currentStatus);
      statusSteps.forEach((step, index) => {
        const item = document.createElement("li");
        item.textContent = statusLabels[step] + (index < currentIndex ? " ✓" : index === currentIndex ? " ← এখন" : "");
        if (index <= currentIndex) item.style.fontWeight = "700";
        progress.append(item);
      });
      card.append(progress);
      addText(card, "p", "পেমেন্ট: পণ্য হাতে পেয়ে টাকা (COD)");
      addText(card, "p", String(order.productName || "পণ্য") + " — পণ্যের দাম ₹" + Number(order.price || 0).toLocaleString("en-IN"));
      const delivery = Number(order.deliveryCharge || 0);
      addText(card, "p", "ডেলিভারি চার্জ: ₹" + delivery.toLocaleString("en-IN"));
      addText(card, "strong", "এই পণ্যের মোট: ₹" + (Number(order.price || 0) + delivery).toLocaleString("en-IN"));
      if (order.buyerPincode) addText(card, "p", "পিনকোড: " + String(order.buyerPincode));
      addText(card, "p", "ডেলিভারি ঠিকানা: " + String(order.buyerAddress || ""));
      if (["pending", "accepted"].includes(currentStatus)) {
        const cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.textContent = "অর্ডার বাতিল করুন";
        cancelButton.className = "seller-edit";
        cancelButton.style.marginTop = "10px";
        cancelButton.addEventListener("click", async () => {
          if (!window.confirm("আপনি কি এই অর্ডারটি বাতিল করতে চান?")) return;
          cancelButton.disabled = true;
          try {
            await updateDoc(doc(db, "orders", snapshot.id), {
              status: "cancelled",
              cancelledAt: new Date()
            });
            window.location.reload();
          } catch (error) {
            console.error("Order cancellation failed:", error);
            cancelButton.disabled = false;
            alert(error.code === "permission-denied"
              ? "বাতিল করার অনুমতি নেই। Firebase Firestore Rules-এ ক্রেতার নিজের অর্ডার বাতিলের অনুমতি যোগ করতে হবে।"
              : "অর্ডার বাতিল করা যায়নি। আবার চেষ্টা করুন।");
          }
        });
        card.append(cancelButton);
      }
      root.append(card);
    });
  } catch (error) {
    console.error("Could not load orders:", error);
    renderEmpty(error.code === "permission-denied"
      ? "অর্ডার দেখার অনুমতি নেই। Firestore Rules-এ orders read অনুমতি যোগ করতে হবে।"
      : "অর্ডার লোড করা যায়নি। আবার চেষ্টা করুন।");
  }
});