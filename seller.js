import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, where, serverTimestamp, doc, getDoc, updateDoc, deleteDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
const $ = id => document.getElementById(id);

// Cloudinary unsigned image uploads for LOCAL BAZAAR.
const CLOUDINARY_CLOUD_NAME = "xctig4zf";
const CLOUDINARY_UPLOAD_PRESET = "local-bazaar";

async function uploadProductImage(file, userId) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", "products/" + userId);
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: "POST", body: formData }
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.secure_url) {
    console.error("Cloudinary upload failed:", result);
    throw new Error(result.error?.message || "ছবি আপলোড করা যায়নি। Upload Preset-এর নাম ও Unsigned সেটিং পরীক্ষা করুন।");
  }
  return result.secure_url;
}
let currentUser = null;
let currentShopLocation = null;

function notice(text) { $("sellerNotice").textContent = text; }


async function loadMyOrders() {
  const target = $("myOrders");
  if (!target) return;
  target.textContent = "অর্ডার লোড হচ্ছে…";
  try {
    const result = await getDocs(query(collection(db, "orders"), where("sellerId", "==", currentUser.uid)));
    target.replaceChildren();
    const orders = result.docs.sort((a, b) => {
      const at = a.data().createdAt?.toMillis?.() || 0;
      const bt = b.data().createdAt?.toMillis?.() || 0;
      return bt - at;
    });
    const totalOrders = orders.length;
    const newOrders = orders.filter(item => item.data().status === "pending").length;
    const totalSales = orders
      .filter(item => item.data().status === "delivered")
      .reduce((sum, item) => sum + Number(item.data().price || 0), 0);
    const activeOrderValue = orders
      .filter(item => item.data().status !== "cancelled")
      .reduce((sum, item) => sum + Number(item.data().price || 0), 0);
    $("statTotalOrders").textContent = totalOrders.toLocaleString("bn-IN");
    $("statNewOrders").textContent = newOrders.toLocaleString("bn-IN");
    $("statTotalSales").textContent = "₹" + totalSales.toLocaleString("en-IN");
    if ($("statOrderValue")) $("statOrderValue").textContent = "₹" + activeOrderValue.toLocaleString("en-IN");
    if (result.empty) {
      target.textContent = "এখনও কোনো অর্ডার আসেনি।";
      return;
    }
    orders.forEach(orderDoc => {
      const order = orderDoc.data();
      const card = document.createElement("article");
      card.className = "seller-product";
      const info = document.createElement("div");
      info.className = "seller-product-info";
      const title = document.createElement("strong");
      title.textContent = String(order.productName || "পণ্য") + " — ₹" + Number(order.price || 0).toLocaleString("en-IN");
      const buyer = document.createElement("small");
      buyer.textContent = "ক্রেতা: " + String(order.buyerName || "নাম নেই") + " | মোবাইল: " + String(order.buyerPhone || "");
      const address = document.createElement("small");
      address.textContent = "ঠিকানা: " + String(order.buyerAddress || "");
      const statusLabels = {
        pending: "নতুন অর্ডার",
        accepted: "অর্ডার গ্রহণ করা হয়েছে",
        shipped: "পাঠানো হয়েছে",
        delivered: "ডেলিভারি সম্পন্ন",
        cancelled: "ক্রেতা অর্ডার বাতিল করেছেন"
      };
      const status = document.createElement("small");
      status.textContent = "অবস্থা: " + (statusLabels[order.status] || String(order.status || ""));
      const statusSelect = document.createElement("select");
      statusSelect.className = "seller-edit";
      statusSelect.setAttribute("aria-label", "অর্ডারের অবস্থা পরিবর্তন");
      statusSelect.style.display = "block";
      statusSelect.style.width = "100%";
      statusSelect.style.marginTop = "8px";
      statusSelect.style.padding = "12px";
      statusSelect.style.border = "1px solid #d71920";
      statusSelect.style.borderRadius = "10px";
      statusSelect.style.background = "#fff";
      statusSelect.style.color = "#222";
      const nextSellerStatus = {
        pending: ["accepted", "অর্ডার গ্রহণ করা হয়েছে"],
        accepted: ["shipped", "পাঠানো হয়েছে"],
        shipped: ["delivered", "ডেলিভারি সম্পন্ন"]
      };
      const currentStatus = order.status || "pending";
      const currentOption = document.createElement("option");
      currentOption.value = currentStatus;
      currentOption.textContent = statusLabels[currentStatus] || "অজানা অবস্থা";
      statusSelect.append(currentOption);

      if (nextSellerStatus[currentStatus]) {
        const [nextValue, nextLabel] = nextSellerStatus[currentStatus];
        const nextOption = document.createElement("option");
        nextOption.value = nextValue;
        nextOption.textContent = nextLabel;
        statusSelect.append(nextOption);
      } else {
        statusSelect.disabled = true;
      }
      statusSelect.value = currentStatus;
      statusSelect.addEventListener("change", async () => {
        const nextStatus = statusSelect.value;
        statusSelect.disabled = true;
        try {
          await updateDoc(doc(db, "orders", orderDoc.id), { status: nextStatus });
          notice("অর্ডারের অবস্থা পরিবর্তন হয়েছে।");
          await loadMyOrders();
    await loadMyPayoutRequests();
        } catch (error) {
          console.error("Order status update failed:", error);
          notice(error.code === "permission-denied"
            ? "অবস্থা বদলানোর অনুমতি নেই। Firestore Rules আপডেট করতে হবে।"
            : "অর্ডারের অবস্থা পরিবর্তন করা যায়নি।");
          statusSelect.value = order.status || "pending";
        } finally {
          statusSelect.disabled = false;
        }
      });
      info.append(title, buyer, address, status);
      card.append(info, statusSelect);
      target.append(card);
    });
  } catch (error) {
    console.error("Could not load seller orders:", error);
    target.textContent = error.code === "permission-denied"
      ? "অর্ডার দেখার অনুমতি নেই। Firestore Rules-এ orders read অনুমতি যোগ করতে হবে।"
      : "অর্ডার লোড করা যায়নি।";
  }
}

async function loadMyPayoutRequests() {
  const target = $("myPayoutRequests");
  if (!target) return;
  target.textContent = "অনুরোধ লোড হচ্ছে…";
  try {
    const result = await getDocs(query(collection(db, "payoutRequests"), where("sellerUid", "==", currentUser.uid)));
    target.replaceChildren();
    if (result.empty) {
      target.textContent = "এখনও কোনো অনুরোধ করা হয়নি।";
      return;
    }
    result.docs
      .sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0))
      .forEach(item => {
        const data = item.data();
        const line = document.createElement("p");
        const payoutLabels = {
          pending: "অপেক্ষমাণ",
          approved: "অ্যাডমিন অনুমোদন করেছেন — টাকা এখনো পাঠানো হয়নি",
          rejected: "অ্যাডমিন অনুরোধ বাতিল করেছেন",
          paid: "টাকা পাঠানো হয়েছে",
          reviewed: "অ্যাডমিন পর্যালোচনা করেছেন"
        };
        line.textContent = "অনুরোধ: " + (payoutLabels[data.status] || data.status || "অজানা");
        target.append(line);
      });
  } catch (error) {
    console.error("Payout requests load failed:", error);
    target.textContent = error.code === "permission-denied"
      ? "অনুরোধ দেখার অনুমতি নেই। Firestore Rules আপডেট করতে হবে।"
      : "অনুরোধ লোড করা যায়নি।";
  }
}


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
      if (data.imageUrl) {
        const image = document.createElement("img");
        image.className = "seller-thumb";
        image.src = data.imageUrl;
        image.alt = data.name || "পণ্যের ছবি";
        card.append(image);
      }
      const info = document.createElement("div");
      info.className = "seller-product-info";
      const title = document.createElement("strong");
      title.textContent = data.name || "নাম নেই";
      const detail = document.createElement("small");
      detail.textContent = (data.category || "অন্যান্য") + " • ₹" + Number(data.price || 0).toLocaleString("en-IN");
      info.append(title, detail);
      card.append(info);

      const renameButton = document.createElement("button");
      renameButton.type = "button";
      renameButton.className = "seller-edit";
      renameButton.textContent = "নাম পরিবর্তন";
      renameButton.addEventListener("click", async () => {
        const entered = window.prompt("নতুন পণ্যের নাম লিখুন:", data.name || "");
        if (entered === null) return;
        const newName = entered.trim();
        if (!newName || newName.length > 80) {
          notice("পণ্যের নাম ১ থেকে ৮০ অক্ষরের মধ্যে লিখুন।");
          return;
        }
        renameButton.disabled = true;
        try {
          await updateDoc(doc(db, "products", item.id), { name: newName });
          notice("পণ্যের নাম সফলভাবে পরিবর্তন হয়েছে।");
          await loadMyProducts();
        } catch (error) {
          notice("নাম পরিবর্তন করা যায়নি। Firestore Rules পরীক্ষা করুন।");
        } finally {
          renameButton.disabled = false;
        }
      });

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

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "seller-edit";
      deleteButton.textContent = "পণ্য ডিলিট";
      deleteButton.addEventListener("click", async () => {
        if (!window.confirm("এই পণ্যটি ডিলিট করতে চান?")) return;
        deleteButton.disabled = true;
        try {
          await deleteDoc(doc(db, "products", item.id));
          notice("পণ্য সফলভাবে ডিলিট হয়েছে।");
          await loadMyProducts();
        } catch (error) {
          notice("পণ্য ডিলিট করা যায়নি। Firestore Rules পরীক্ষা করুন।");
        } finally {
          deleteButton.disabled = false;
        }
      });

      card.append(renameButton, editButton, deleteButton);
      target.append(card);
    });
  } catch (error) {
    target.textContent = "পণ্য তালিকা লোড করা যায়নি। Rules Publish হয়েছে কি না পরীক্ষা করুন।";
  }
}

if ($("sellerWelcome")) $("sellerWelcome").textContent = "লগইন যাচাই হচ্ছে…";

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.href = "auth.html";
    return;
  }
  currentUser = user;
  $("sellerWelcome").textContent = "স্বাগতম, " + (user.displayName || user.email || "বিক্রেতা");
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
    try {
      const savedLocation = localStorage.getItem("lbShopLocation_" + currentUser.uid);
      currentShopLocation = savedLocation ? JSON.parse(savedLocation) : null;
      if (currentShopLocation && Number.isFinite(currentShopLocation.latitude) && Number.isFinite(currentShopLocation.longitude)) {
        $("shopLocationStatus").textContent = "দোকানের লোকেশন সেট করা আছে।";
      }
    } catch (_) { currentShopLocation = null; }
    notice("আপনি Seller হিসেবে লগইন আছেন। পণ্য যোগ করতে পারবেন।");
    await loadMyProducts();
    await loadMyOrders();
    await loadMyPayoutRequests();
  } catch (error) {
    console.error("Seller account load failed:", error);
    $("sellerWelcome").textContent = error.code === "permission-denied"
      ? "লগইন হয়েছে, কিন্তু অ্যাকাউন্টের তথ্য পড়ার অনুমতি নেই। Firestore Rules পরীক্ষা করতে হবে।"
      : "লগইন হয়েছে, কিন্তু অ্যাকাউন্টের তথ্য লোড হয়নি। আবার চেষ্টা করুন।";
    notice("অ্যাকাউন্ট লোড সমস্যা: " + (error.code || error.message || "অজানা সমস্যা"));
  }
}, error => {
  console.error("Seller authentication failed:", error);
  $("sellerWelcome").textContent = "লগইন যাচাই করা যায়নি: " + (error.code || error.message || "অজানা সমস্যা");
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

$("setShopLocation").addEventListener("click", () => {
  if (!currentUser) return;
  if (!navigator.geolocation) {
    $("shopLocationStatus").textContent = "এই ব্রাউজারে GPS লোকেশন পাওয়া যাচ্ছে না।";
    return;
  }
  $("setShopLocation").disabled = true;
  $("shopLocationStatus").textContent = "লোকেশন নেওয়া হচ্ছে…";
  navigator.geolocation.getCurrentPosition(async position => {
    const location = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude
    };
    try {
      const result = await getDocs(query(collection(db, "products"), where("sellerId", "==", currentUser.uid)));
      const updates = result.docs.map(item => updateDoc(doc(db, "products", item.id), { shopLocation: location }));
      await Promise.all(updates);
      currentShopLocation = location;
      localStorage.setItem("lbShopLocation_" + currentUser.uid, JSON.stringify(location));
      $("shopLocationStatus").textContent = "দোকানের লোকেশন সফলভাবে সেট হয়েছে।";
      notice("দোকানের লোকেশন সংরক্ষণ হয়েছে।");
    } catch (error) {
      console.error("Shop location save failed:", error);
      $("shopLocationStatus").textContent = "লোকেশন সংরক্ষণ হয়নি। পণ্যের Update Rules অনুমতি দিচ্ছে কি না পরীক্ষা করতে হবে।";
    } finally {
      $("setShopLocation").disabled = false;
    }
  }, error => {
    $("shopLocationStatus").textContent = error.code === "PERMISSION_DENIED"
      ? "লোকেশন অনুমতি দেওয়া হয়নি। ব্রাউজারের Location permission চালু করুন।"
      : "লোকেশন পাওয়া যায়নি। আবার চেষ্টা করুন।";
    $("setShopLocation").disabled = false;
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
});

$("productForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser) return;
  const name = $("productName").value.trim();
  const category = $("productCategory").value;
  const price = Number($("productPrice").value);
  const description = $("productDescription").value.trim();
  const imageFile = $("productImage").files[0];
  if (!name || !category || !Number.isSafeInteger(price) || price < 1) {
    notice("পণ্যের নাম, ক্যাটাগরি এবং সঠিক দাম দিন।");
    return;
  }
  if (imageFile && !imageFile.type.startsWith("image/")) {
    notice("শুধু ছবির ফাইল বেছে নিন।");
    return;
  }
  if (imageFile && imageFile.size > 5 * 1024 * 1024) {
    notice("ছবির সাইজ 5 MB-এর কম হতে হবে।");
    return;
  }
  const button = $("saveProduct");
  button.disabled = true;
  try {
    let imageUrl = "";
    if (imageFile) {
      notice("ছবি আপলোড হচ্ছে…");
      imageUrl = await uploadProductImage(imageFile, currentUser.uid);
    }
    await addDoc(collection(db, "products"), {
      name, category, price, description, imageUrl,
      sellerId: currentUser.uid,
      sellerName: currentUser.displayName || "",
      ...(currentShopLocation ? { shopLocation: currentShopLocation } : {}),
      createdAt: serverTimestamp()
    });
    $("productForm").reset();
    notice("পণ্য সফলভাবে যোগ হয়েছে!");
    await loadMyProducts();
  } catch (error) {
    console.error("Product upload failed:", error);
    notice("পণ্য যোগ হয়নি। আসল ত্রুটি: " + (error.code || error.message || "অজানা সমস্যা") + "। স্ক্রিনশট পাঠান।");
  } finally {
    button.disabled = false;
  }
});

const payoutButton = $("requestPayout");
if (payoutButton) payoutButton.addEventListener("click", async () => {
  if (!currentUser) return;
  const upiInput = $("sellerUpiId");
  const upiId = (upiInput?.value || "").trim();
  if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(upiId)) {
    notice("সঠিক UPI ID লিখুন। উদাহরণ: name@bank");
    upiInput?.focus();
    return;
  }
  payoutButton.disabled = true;
  try {
    const existing = await getDocs(query(
      collection(db, "payoutRequests"),
      where("sellerUid", "==", currentUser.uid)
    ));
    const pendingRequest = existing.docs.find(item => item.data().status === "pending");
    if (pendingRequest) {
      await updateDoc(doc(db, "payoutRequests", pendingRequest.id), {
        upiId,
        upiUpdatedAt: serverTimestamp()
      });
      notice("আগের অপেক্ষমাণ অনুরোধে UPI ID যোগ হয়েছে। অ্যাডমিন এখন এটি দেখতে পারবেন।");
    } else {
      await addDoc(collection(db, "payoutRequests"), {
        sellerUid: currentUser.uid,
        sellerName: currentUser.displayName || currentUser.email || "বিক্রেতা",
        upiId,
        status: "pending",
        createdAt: serverTimestamp()
      });
      notice("UPI ID-সহ টাকা তোলার অনুরোধ জমা হয়েছে। অ্যাডমিন যাচাই করবেন।");
    }
    await loadMyPayoutRequests();
  } catch (error) {
    console.error("Payout request failed:", error);
    notice(error.code === "permission-denied"
      ? "অনুরোধ জমা দেওয়ার অনুমতি নেই। Firestore Rules-এ upiId ফিল্ড অনুমোদন করতে হবে।"
      : "অনুরোধ জমা হয়নি: " + (error.code || error.message));
  } finally {
    payoutButton.disabled = false;
  }
});
