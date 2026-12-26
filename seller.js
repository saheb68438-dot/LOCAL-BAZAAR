import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, serverTimestamp, doc, getDoc, updateDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "seller-edit";
      editButton.textContent = "দাম পরিবর্তন";
      editButton.addEventListener("click", async () => {
        const entered = window.prompt("নতুন দাম লিখুন (₹):", String(data.price || ""));
        if (entered === null) return;
        const newPrice = Number(entered.trim());
        if (!Number.isSafeInteger(newPrice) || newPrice < 1) {
          notice("সঠিক দাম লিখুন।");
          return;
        }
        editButton.disabled = true;
        try {
          await updateDoc(doc(db, "products", item.id), { price: newPrice });
          notice("পণ্যের দাম সফলভাবে পরিবর্তন হয়েছে।");
          await loadMyProducts();
        } catch (error) {
          notice("দাম পরিবর্তন করা যায়নি। Firestore Rules পরীক্ষা করুন।");
        } finally {
          editButton.disabled = false;
        }
      });
      card.append(editButton);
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
    const userSnap = await getDoc(doc(db, "users", user.uid));
    const roles = userSnap.exists() ? (userSnap.data().roles || []) : [];
    $("sellerWelcome").textContent = "স্বাগতম, " + (user.displayName || user.email);
    if (!roles.includes("seller")) {
      $("productForm").hidden = true;
      $("myProducts").textContent = "বিক্রি শুরু করতে নিচের বোতাম চাপুন।";
      $("enableSeller").hidden = false;
      return;
    }
    await loadMyProducts();
  } catch (error) {
    $("sellerWelcome").textContent = "অ্যাকাউন্টের তথ্য পাওয়া যায়নি। Firestore Rules পরীক্ষা করুন।";
  }
});

$("enableSeller").addEventListener("click", async () => {
  if (!currentUser) return;
  const button = $("enableSeller");
  button.disabled = true;
  try {
    await updateDoc(doc(db, "users", currentUser.uid), { roles: arrayUnion("seller") });
    button.hidden = true;
    $("productForm").hidden = false;
    notice("Seller অ্যাকাউন্ট চালু হয়েছে। এখন পণ্য যোগ করতে পারবেন।");
    await loadMyProducts();
  } catch (error) {
    notice("Seller চালু করা যায়নি। Firestore Rules পরীক্ষা করুন।");
  } finally {
    button.disabled = false;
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
