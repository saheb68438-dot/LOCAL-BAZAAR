import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, getDocs, doc, updateDoc, deleteDoc, setDoc, serverTimestamp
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
  const [usersSnap, productsSnap, ordersSnap, payoutSnap, zonesSnap, deliverySettlementsSnap, advertisementPaymentsSnap] = await Promise.all([
    getDocs(collection(db, "users")),
    getDocs(collection(db, "products")),
    getDocs(collection(db, "orders")),
    getDocs(collection(db, "payoutRequests")),
    getDocs(collection(db, "deliveryZones")),
    getDocs(collection(db, "deliverySettlements")),
    getDocs(collection(db, "advertisementPayments"))
  ]);

  const zoneRows = zonesSnap.docs.sort((a,b) => a.id.localeCompare(b.id)).map(item => {
    const data = item.data();
    const row = document.createElement("tr");
    cell(row, item.id);
    cell(row, data.zoneName || "—");
    cell(row, "₹" + Number(data.deliveryCharge || 0).toLocaleString("en-IN"));
    cell(row, data.active === true ? "চালু" : "বন্ধ");
    const action = document.createElement("td");
    const remove = document.createElement("button");
    remove.className = "danger";
    remove.textContent = "মুছুন";
    remove.addEventListener("click", async () => {
      if (!confirm(item.id + " পিনকোডের জোন মুছবেন?")) return;
      remove.disabled = true;
      try {
        await deleteDoc(doc(db, "deliveryZones", item.id));
        message("ডেলিভারি জোন মুছে ফেলা হয়েছে।");
        await loadDashboard();
      } catch (error) {
        message("জোন মুছতে পারিনি: " + (error.code || error.message));
        remove.disabled = false;
      }
    });
    action.append(remove);
    row.append(action);
    return row;
  });
  $("deliveryZonesArea").replaceChildren(zoneRows.length
    ? table(["পিনকোড", "এলাকা", "চার্জ", "অবস্থা", "কাজ"], zoneRows)
    : empty("এখনো কোনো ডেলিভারি জোন যোগ করা হয়নি।"));

  // Admin Wallet: only records backed by completed delivery / received ad payment.
  const settlementRows = deliverySettlementsSnap.docs.map(item => {
    const data = item.data();
    const row = document.createElement("tr");
    cell(row, item.id);
    cell(row, "₹" + Number(data.buyerDeliveryCharge || 0).toLocaleString("en-IN"));
    cell(row, "₹" + Number(data.courierCost || 0).toLocaleString("en-IN"));
    cell(row, "₹" + (Number(data.buyerDeliveryCharge || 0) - Number(data.courierCost || 0)).toLocaleString("en-IN"));
    return row;
  });
  $("deliverySettlementList").replaceChildren(settlementRows.length
    ? table(["অর্ডার ID", "ক্রেতার চার্জ", "কুরিয়ার খরচ", "নেট আয়"], settlementRows)
    : empty("এখনো কোনো যাচাইকৃত সেটেলমেন্ট নেই।"));

  const adRows = advertisementPaymentsSnap.docs.map(item => {
    const data = item.data();
    const row = document.createElement("tr");
    cell(row, data.sellerName || "—");
    cell(row, "₹" + Number(data.amount || 0).toLocaleString("en-IN"));
    cell(row, data.paymentReference || "—");
    return row;
  });
  $("advertisementPaymentList").replaceChildren(adRows.length
    ? table(["বিক্রেতা", "প্রাপ্ত টাকা", "পেমেন্ট রেফারেন্স"], adRows)
    : empty("এখনো কোনো নিশ্চিত বিজ্ঞাপন পেমেন্ট নেই।"));

  const deliveryNet = deliverySettlementsSnap.docs.reduce((sum, item) => {
    const data = item.data();
    return sum + Number(data.buyerDeliveryCharge || 0) - Number(data.courierCost || 0);
  }, 0);
  const adTotal = advertisementPaymentsSnap.docs.reduce((sum, item) => sum + Number(item.data().amount || 0), 0);
  const money = value => "₹" + value.toLocaleString("en-IN");
  $("deliveryIncome").textContent = money(deliveryNet);
  $("adIncome").textContent = money(adTotal);
  $("totalIncome").textContent = money(deliveryNet + adTotal);
  // Withdrawal is intentionally unavailable until a real payout/settlement flow exists.
  $("withdrawableBalance").textContent = "₹0";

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
      cell(row, data.requestedAmount == null
        ? "পরিমাণ উল্লেখ নেই"
        : "₹" + Number(data.requestedAmount).toLocaleString("en-IN"));
      cell(row, item.id.slice(0, 8));
      const statusLabels = {
        pending: "অপেক্ষমাণ",
        approved: "অনুমোদিত",
        rejected: "বাতিল",
        paid: "টাকা দেওয়া হয়েছে",
        reviewed: "পুরোনো: পর্যালোচনা সম্পন্ন"
      };
      cell(row, statusLabels[data.status] || data.status || "অজানা");
      const action = document.createElement("td");
      const setStatus = async (nextStatus) => {
        if (nextStatus === "approved" && !data.upiId) {
          message("এই অনুরোধে UPI ID নেই। বিক্রেতাকে Seller Dashboard থেকে UPI ID যোগ করতে বলুন।");
          return;
        }
        if (nextStatus === "paid" && !confirm("বিক্রেতাকে টাকা পাঠানো হয়েছে কি? শুধু টাকা পাঠানোর পরেই Paid করুন।")) return;
        const buttons = action.querySelectorAll("button");
        buttons.forEach(button => button.disabled = true);
        try {
          const update = {
            status: nextStatus,
            reviewedAt: serverTimestamp(),
            reviewedBy: auth.currentUser?.email || ADMIN_EMAIL
          };
          if (nextStatus === "paid") update.paidAt = serverTimestamp();
          await updateDoc(doc(db, "payoutRequests", item.id), update);
          message(nextStatus === "approved" ? "অনুরোধ অনুমোদিত হয়েছে। এখনো টাকা পাঠানো হয়নি।"
            : nextStatus === "rejected" ? "অনুরোধ বাতিল করা হয়েছে।"
            : "অনুরোধ Paid হিসেবে চিহ্নিত হয়েছে।");
          await loadDashboard();
        } catch (error) {
          message("অনুরোধ আপডেট হয়নি: " + (error.code || error.message));
          buttons.forEach(button => button.disabled = false);
        }
      };
      if (data.status === "pending" || data.status === "reviewed") {
        const approve = document.createElement("button");
        approve.textContent = "অনুমোদন";
        approve.addEventListener("click", () => setStatus("approved"));
        const reject = document.createElement("button");
        reject.className = "danger";
        reject.textContent = "বাতিল";
        reject.addEventListener("click", () => setStatus("rejected"));
        action.append(approve, document.createTextNode(" "), reject);
      } else if (data.status === "approved") {
        const paid = document.createElement("button");
        paid.textContent = "টাকা পাঠানো হয়েছে · Paid";
        paid.addEventListener("click", () => setStatus("paid"));
        action.append(paid);
      } else {
        action.textContent = "—";
      }
      row.append(action);
      return row;
    });
  $("payoutRequestsArea").replaceChildren(payoutRows.length
    ? table(["বিক্রেতা", "UPI ID", "পরিমাণ", "অনুরোধ", "অবস্থা", "কাজ"], payoutRows)
    : empty("এখনো কোনো টাকা তোলার অনুরোধ নেই।"));

  $("productsArea").replaceChildren(productRows.length
    ? table(["পণ্যের নাম", "ক্যাটাগরি", "বিক্রেতা", "দাম", "কাজ"], productRows)
    : empty("এখনো কোনো পণ্য নেই।"));

  $("dashboard").hidden = false;
  message("অ্যাডমিন লগইন সফল। ড্যাশবোর্ড আপডেট হয়েছে।");
}

$("deliveryZoneForm").addEventListener("submit", async event => {
  event.preventDefault();
  const pincode = $("zonePincode").value.trim();
  const zoneName = $("zoneName").value.trim();
  const charge = Number($("zoneCharge").value);
  if (!/^[1-9][0-9]{5}$/.test(pincode) || !zoneName || !Number.isSafeInteger(charge) || charge < 0) {
    message("সঠিক পিনকোড, এলাকার নাম ও পূর্ণ টাকার চার্জ দিন।");
    return;
  }
  const submit = $("deliveryZoneForm").querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    await setDoc(doc(db, "deliveryZones", pincode), {
      pincode,
      zoneName,
      deliveryCharge: charge,
      active: true,
      updatedAt: serverTimestamp(),
      updatedBy: auth.currentUser?.email || ADMIN_EMAIL
    });
    $("deliveryZoneForm").reset();
    message("ডেলিভারি জোন সংরক্ষণ হয়েছে।");
    await loadDashboard();
  } catch (error) {
    message("জোন সংরক্ষণ হয়নি: " + (error.code || error.message));
  } finally {
    submit.disabled = false;
  }
});

$("deliverySettlementForm").addEventListener("submit", async event => {
  event.preventDefault();
  const orderId = $("settlementOrderId").value.trim();
  const courierCost = Number($("courierCost").value);
  if (!orderId || !Number.isSafeInteger(courierCost) || courierCost < 0) {
    message("সঠিক অর্ডার ID ও কুরিয়ারের প্রকৃত খরচ দিন।");
    return;
  }
  const submit = $("deliverySettlementForm").querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const orderSnap = await getDocs(collection(db, "orders"));
    const orderDoc = orderSnap.docs.find(item => item.id === orderId);
    if (!orderDoc) throw new Error("অর্ডার পাওয়া যায়নি।");
    const order = orderDoc.data();
    if (order.status !== "delivered") throw new Error("শুধু delivered অর্ডারের সেটেলমেন্ট করা যাবে।");
    if (!Number.isSafeInteger(order.deliveryCharge) || order.deliveryCharge < 0) throw new Error("অর্ডারের ডেলিভারি চার্জ সঠিক নয়।");
    await setDoc(doc(db, "deliverySettlements", orderId), {
      orderId,
      buyerDeliveryCharge: order.deliveryCharge,
      courierCost,
      settledAt: serverTimestamp(),
      settledBy: auth.currentUser?.email || ADMIN_EMAIL
    });
    $("deliverySettlementForm").reset();
    message("ডেলিভারি সেটেলমেন্ট রেকর্ড হয়েছে।");
    await loadDashboard();
  } catch (error) {
    message("সেটেলমেন্ট হয়নি: " + (error.code || error.message));
  } finally {
    submit.disabled = false;
  }
});

$("advertisementPaymentForm").addEventListener("submit", async event => {
  event.preventDefault();
  const sellerUid = $("adSellerUid").value.trim();
  const sellerName = $("adSellerName").value.trim();
  const amount = Number($("adAmount").value);
  const paymentReference = $("adPaymentReference").value.trim();
  if (!sellerUid || !sellerName || !Number.isSafeInteger(amount) || amount <= 0 || paymentReference.length < 3) {
    message("বিক্রেতার তথ্য, সঠিক টাকা ও পেমেন্ট রেফারেন্স দিন।");
    return;
  }
  const submit = $("advertisementPaymentForm").querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const sellerSnap = await getDocs(collection(db, "users"));
    const sellerDoc = sellerSnap.docs.find(item => item.id === sellerUid);
    if (!sellerDoc || !(sellerDoc.data().roles || []).includes("seller")) {
      throw new Error("এই Seller UID পাওয়া যায়নি।");
    }
    if ((sellerDoc.data().name || "") !== sellerName) {
      throw new Error("বিক্রেতার নাম User ID-এর সঙ্গে মিলছে না।");
    }
    const paymentId = crypto.randomUUID();
    await setDoc(doc(db, "advertisementPayments", paymentId), {
      sellerUid,
      sellerName,
      amount,
      paymentReference,
      recordedAt: serverTimestamp(),
      recordedBy: auth.currentUser?.email || ADMIN_EMAIL
    });
    $("advertisementPaymentForm").reset();
    message("বিজ্ঞাপন পেমেন্ট রেকর্ড হয়েছে।");
    await loadDashboard();
  } catch (error) {
    message("বিজ্ঞাপন পেমেন্ট রেকর্ড হয়নি: " + (error.code || error.message));
  } finally {
    submit.disabled = false;
  }
});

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
