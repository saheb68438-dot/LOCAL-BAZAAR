import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBdCkOspMgmdjw1dm2I_Xxf42wgJFDDBpE",
  authDomain: "local-bazaar-ab7cc.firebaseapp.com",
  projectId: "local-bazaar-ab7cc",
  storageBucket: "local-bazaar-ab7cc.firebasestorage.app",
  messagingSenderId: "867662193254",
  appId: "1:867662193254:web:a0efbbf8a32a7a8ecc43a7"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
let currentUser = null;

function notice(text) { $("sellerNotice").textContent = text; }

async function loadMyProducts() {
  const target = $("myProducts");
  target.textContent = "পণ্য লোড হচ্ছে…";
  try {
    const result = await getDocs(query(collection(db, "products"), where("sellerId", "==", currentUser.uid)));
    target.replaceChildren();
    if (result.empty) {
      target.textContent = "এখনও কোনো পণ্য যোগ করেননি।";
      return;
    }
    result.forEach(item => {
      const data = item.data();
      const card = document.createElement("article");
      card.className = "seller-product";
      const title = document.createElement("strong");
      title.textContent = data.name || "নাম নেই";
      const detail = document.createElement("small");
      detail.textContent = (data.category || "অন্যান্য") + " • ₹" + Number(data.price || 0).toLocaleString("en-IN");
      card.append(title, detail);
      target.append(card);
    });
  } catch (error) {
    target.textContent = "পণ্য তালিকা লোড করা যায়নি। Rules Publish হয়েছে কি না পরীক্ষা করুন।";
  }
}

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.href = "auth.html";
    return;
  }
  currentUser = user;
  try {
    const { doc, getDoc } = await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js");
    const userSnap = await getDoc(doc(db, "users", user.uid));
    const roles = userSnap.exists() ? (userSnap.data().roles || []) : [];
    if (!roles.includes("seller")) {
      $("sellerWelcome").textContent = "এই অ্যাকাউন্টে Seller অনুমতি নেই। Account পেজে Seller নির্বাচন করে অ্যাকাউন্টের ভূমিকা আপডেট করতে হবে।";
      $("productForm").hidden = true;
      $("myProducts").textContent = "Seller অনুমতি না থাকায় পণ্য যোগ করা যাবে না।";
      return;
    }
    $("sellerWelcome").textContent = "স্বাগতম, " + (user.displayName || user.email);
    await loadMyProducts();
  } catch (error) {
    $("sellerWelcome").textContent = "অ্যাকাউন্টের তথ্য পাওয়া যায়নি। Firestore Rules পরীক্ষা করুন।";
  }
});

$("productForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser) return;
  const name = $("productName").value.trim();
  const category = $("productCategory").value;
  const price = Number($("productPrice").value);
  const description = $("productDescription").value.trim();
  if (!name || !category || !Number.isSafeInteger(price) || price < 1) {
    notice("পণ্যের নাম, ক্যাটাগরি এবং সঠিক দাম দিন।");
    return;
  }
  const button = $("saveProduct");
  button.disabled = true;
  try {
    await addDoc(collection(db, "products"), {
      name, category, price, description,
      sellerId: currentUser.uid,
      sellerName: currentUser.displayName || "",
      createdAt: serverTimestamp()
    });
    $("productForm").reset();
    notice("পণ্য সফলভাবে যোগ হয়েছে!");
    await loadMyProducts();
  } catch (error) {
    notice("পণ্য যোগ হয়নি। Firestore Rules আপডেট ও Publish করতে হবে।");
  } finally {
    button.disabled = false;
  }
});
