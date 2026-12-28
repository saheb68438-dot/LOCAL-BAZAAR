import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, getDocs, doc, updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
const ADMIN_EMAIL = "saheb68438@gmail.com";
const statusNames = {
  pending: "নতুন", accepted: "গ্রহণ করা হয়েছে",
  shipped: "পাঠানো হয়েছে", delivered: "ডেলিভারি সম্পন্ন",
  cancelled: "বাতিল"
};
const allowedStatuses = Object.keys(statusNames);

function message(text) { $("adminNotice").textContent = text; }
function cell(row, value) {
  const td = document.createElement("td");
  td.textContent = value == null ? "" : String(value);
  row.append(td);
  return td;
}
function table(headers, rows) {
  const wrapper = document.createElement("table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  headers.forEach(value => cell(headRow, value));
  thead.append(headRow);
  const tbody = document.createElement("tbody");
  rows.forEach(row => tbody.append(row));
  wrapper.append(thead, tbody);
  return wrapper;
}
function empty(text) {
  const p = document.createElement("p");
  p.className = "empty";
  p.textContent = text;
  return p;
}

async function loadDashboard() {
  message("ড্যাশবোর্ডের তথ্য লোড হচ্ছে…");
  const [usersSnap, productsSnap, ordersSnap, payoutSnap] = await Promise.all([
    getDocs(collection(db, "users")),
    getDocs(collection(db, "products")),
    getDocs(collection(db, "orders")),
    getDocs(collection(db, "payoutRequests"))
  ]);

  const sellers = usersSnap.docs.filter(item => (item.data().roles || []).includes("seller"));
  $("sellerCount").textContent = sellers.length;
  $("productCount").textContent = productsSnap.size;
  $("orderCount").textContent = ordersSnap.size;

  const sellerRows = sellers.map(item => {
    const data = item.data();
    const row = document.createElement("tr");
    cell(row, data.name || "নাম নেই");
    cell(row, data.email || "ইমেল নেই");
    cell(row, item.id);
    return row;
  });
  $("sellersArea").replaceChildren(sellerRows.length
    ? table(["নাম", "ইমেল", "Seller ID"], sellerRows)
    : empty("এখনো কোনো বিক্রেতা নেই।"));

  const orderRows = ordersSnap.docs.map(item => ({ id: item.id, data: item.data() }))
    .sort((a,b) => (b.data.createdAt?.toMillis?.() || 0) - (a.data.createdAt?.toMillis?.() || 0))
    .map(item => {
      const row = document.createElement("tr");
      cell(row, item.id.slice(0, 8));
      cell(row, item.data.productName || "পণ্য");
      cell(row, item.data.buyerName || "—");
      cell(row, item.data.sellerName || "—");
      cell(row, "₹" + Number(item.data.price || 0).toLocaleString("en-IN"));
      const statusCell = document.createElement("td");
      const select = document.createElement("select");
      allowedStatuses.forEach(status => {
        const option = document.createElement("option");
        option.value = status;
        option.textContent = statusNames[status];
        select.append(option);
      });
      select.value = allowedStatuses.includes(item.data.status) ? item.data.status : "pending";
      select.addEventListener("change", async () => {
        select.disabled = true;
        try {
          await updateDoc(doc(db, "orders", item.id), { status: select.value });
          message("অর্ডারের অবস্থা আপডেট হয়েছে।");
        } catch (error) {
          message("অর্ডার আপডেট হয়নি: " + (error.code || error.message));
          select.value = item.data.status || "pending";
        } finally {
          select.disabled = false;
        }
      });
      statusCell.append(select);
      row.append(statusCell);
      return row;
    });
  $("ordersArea").replaceChildren(orderRows.length
    ? table(["অর্ডার", "পণ্য", "ক্রেতা", "বিক্রেতা", "দাম", "অবস্থা"], orderRows)
    : empty("এখনো কোনো অর্ডার নেই।"));

  const productRows = productsSnap.docs.map(item => {
    const data = item.data();
    const row = document.createElement("tr");
    cell(row, data.name || "নাম নেই");
    cell(row, data.category || "—");
    cell(row, data.sellerName || "—");
    cell(row, "₹" + Number(data.price || 0).toLocaleString("en-IN"));
    const action = document.createElement("td");
    const button = document.createElement("button");
    button.className = "danger";
    button.textContent = "পণ্য মুছুন";
    button.addEventListener("click", async () => {
      if (!confirm("এই পণ্যটি মুছে ফেলতে চান?")) return;
      button.disabled = true;
      try {
        await deleteDoc(doc(db, "products", item.id));
        message("পণ্য মুছে ফেলা হয়েছে।");
        await loadDashboard();
      } catch (error) {
        message("পণ্য মুছতে পারিনি: " + (error.code || error.message));
        button.disabled = false;
      }
    });
    action.append(button);
    row.append(action);
    return row;
  });

  const payoutRows = payoutSnap.docs
    .sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0))
    .map(item => {
      const data = item.data();
      const row = document.createElement("tr");
      cell(row, data.sellerName || "বিক্রেতা");
      cell(row, data.upiId || "UPI ID দেওয়া হয়নি");
      cell(row, item.id.slice(0, 8));
      cell(row, data.status === "reviewed" ? "পর্যালোচনা সম্পন্ন" : "অপেক্ষমাণ");
      const action = document.createElement("td");
      if (data.status !== "reviewed") {
        const button = document.createElement("button");
        button.textContent = "পর্যালোচনা সম্পন্ন";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try {
            await updateDoc(doc(db, "payoutRequests", item.id), {
              status: "reviewed",
              reviewedAt: serverTimestamp()
            });
            message("অনুরোধটি পর্যালোচনা সম্পন্ন হিসেবে চিহ্নিত হয়েছে। এটি টাকা পাঠানোর নিশ্চয়তা নয়।");
            await loadDashboard();
          } catch (error) {
            message("অনুরোধ আপডেট হয়নি: " + (error.code || error.message));
            button.disabled = false;
          }
        });
        action.append(button);
      } else {
        action.textContent = "—";
      }
      row.append(action);
      return row;
    });
  $("payoutRequestsArea").replaceChildren(payoutRows.length
    ? table(["বিক্রেতা", "UPI ID", "অনুরোধ", "অবস্থা", "কাজ"], payoutRows)
    : empty("এখনো কোনো টাকা তোলার অনুরোধ নেই।"));

  $("productsArea").replaceChildren(productRows.length
    ? table(["পণ্যের নাম", "ক্যাটাগরি", "বিক্রেতা", "দাম", "কাজ"], productRows)
    : empty("এখনো কোনো পণ্য নেই।"));

  $("dashboard").hidden = false;
  message("অ্যাডমিন লগইন সফল। ড্যাশবোর্ড আপডেট হয়েছে।");
}

onAuthStateChanged(auth, async user => {
  if (!user) {
    $("dashboard").hidden = true;
    message("প্রথমে saheb68438@gmail.com অ্যাকাউন্ট দিয়ে লগইন করুন।");
    return;
  }
  try {
    await user.getIdToken(true);
    if (user.email !== ADMIN_EMAIL || !user.emailVerified) {
      $("dashboard").hidden = true;
      message("এই পেজে প্রবেশের অনুমতি নেই। নির্দিষ্ট verified Admin ইমেল দিয়ে লগইন করুন।");
      return;
    }
    await loadDashboard();
  } catch (error) {
    $("dashboard").hidden = true;
    message("ড্যাশবোর্ড লোড হয়নি: " + (error.code || error.message || "অজানা সমস্যা"));
  }
});
