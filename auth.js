import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
auth.languageCode = "bn";

const $ = s => document.querySelector(s);

let mode = "register";
let method = "email";

if (new URLSearchParams(window.location.search).get("role") === "seller") {
  $("#seller").checked = true;
}

function update() {
  $("#heading").textContent = mode === "register"
    ? "অ্যাকাউন্ট তৈরি করুন" : "লগইন করুন";

  $("#nameLabel").style.display = mode === "register" ? "block" : "none";
  $("#name").style.display = mode === "register" ? "block" : "none";
  $("#passwordWrap").style.display = method === "email" ? "block" : "none";
  $("#identityLabel").textContent = method === "email" ? "ইমেল ঠিকানা" : "মোবাইল নম্বর";
  $("#identity").type = method === "email" ? "email" : "tel";
  $("#identity").placeholder = method === "email" ? "name@example.com" : "+91 00000 00000";
  $("#password").required = method === "email";
  $("#resetPasswordBtn").style.display = mode === "login" && method === "email" ? "inline-block" : "none";

  $("#submit").textContent = mode === "register"
    ? "অ্যাকাউন্ট তৈরি করুন"
    : method === "phone" ? "OTP পাঠান" : "লগইন";
}

function message(text) {
  $("#notice").textContent = text;
}

document.querySelectorAll(".tab").forEach(button => {
  button.onclick = () => {
    mode = button.dataset.mode;
    document.querySelectorAll(".tab").forEach(item => {
      item.classList.toggle("active", item === button);
    });
    update();
  };
});

document.querySelectorAll(".method-btn").forEach(button => {
  button.onclick = () => {
    method = button.dataset.method;
    document.querySelectorAll(".method-btn").forEach(item => {
      item.classList.toggle("active", item === button);
    });
    update();
  };
});

$("#authForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (method === "phone") {
    message("মোবাইল OTP সুবিধা পরের ধাপে তৈরি করা হবে।");
    return;
  }

  const email = $("#identity").value.trim();
  const password = $("#password").value;
  const name = $("#name").value.trim();

  const buyer = $("#buyer").checked;
  const seller = $("#seller").checked;

  const submit = $("#submit");
  submit.disabled = true;

  try {
    if (mode === "register") {
      if (!name) throw new Error("আপনার নাম লিখুন।");
      if (!buyer && !seller) throw new Error("কেনা অথবা বিক্রি নির্বাচন করুন।");

      const result = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(result.user, { displayName: name });

      const roles = [];
      if (buyer) roles.push("buyer");
      if (seller) roles.push("seller");

      await setDoc(doc(db, "users", result.user.uid), {
        name,
        email: result.user.email,
        roles,
        createdAt: serverTimestamp()
      });

      message("অ্যাকাউন্ট তৈরি ও তথ্য সংরক্ষণ সফল হয়েছে!");
    } else {
      const result = await signInWithEmailAndPassword(auth, email, password);
      const userRef = doc(db, "users", result.user.uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        const roles = [];
        if (buyer) roles.push("buyer");
        if (seller) roles.push("seller");
        if (roles.length === 0) roles.push("buyer");

        await setDoc(userRef, {
          name: result.user.displayName || "",
          email: result.user.email,
          roles,
          createdAt: serverTimestamp()
        });
      }

      message("লগইন সফল হয়েছে!");

      setTimeout(() => {
        window.location.href = "index.html";
      }, 1000);
    }
  } catch (error) {
    const errors = {
      "auth/email-already-in-use": "এই ইমেল আগে ব্যবহার হয়েছে।",
      "auth/invalid-email": "সঠিক ইমেল লিখুন।",
      "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
      "auth/invalid-credential": "ইমেল অথবা পাসওয়ার্ড ভুল।",
      "auth/network-request-failed": "ইন্টারনেট পরীক্ষা করুন।"
    };

    message(error.message && !error.code
      ? error.message
      : errors[error.code] || "আবার চেষ্টা করুন।");
  } finally {
    submit.disabled = false;
  }
});

update();

$("#resetPasswordBtn").addEventListener("click", async () => {
  const email = $("#identity").value.trim();
  if (!email) {
    message("আগে আপনার ইমেল ঠিকানা লিখুন।");
    $("#identity").focus();
    return;
  }
  const button = $("#resetPasswordBtn");
  button.disabled = true;
  try {
    await sendPasswordResetEmail(auth, email);
    message("পাসওয়ার্ড রিসেটের ইমেল পাঠানো হয়েছে। Gmail-এর Inbox বা Spam ফোল্ডার দেখুন।");
  } catch (error) {
    const errors = {
      "auth/invalid-email": "সঠিক ইমেল ঠিকানা লিখুন।",
      "auth/user-not-found": "এই ইমেলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
      "auth/network-request-failed": "ইন্টারনেট পরীক্ষা করুন।"
    };
    message(errors[error.code] || "রিসেট ইমেল পাঠানো যায়নি। আবার চেষ্টা করুন।");
  } finally {
    button.disabled = false;
  }
});

onAuthStateChanged(auth, user => {
  if (!user) return;
  const form = $("#authForm");
  const tabs = document.querySelector(".tabs");
  const methodSection = document.querySelector(".method");
  $("#heading").textContent = "আপনার অ্যাকাউন্ট";
  $(".sub").textContent = user.displayName || user.email || "আপনি লগইন করেছেন";
  form.style.display = "none";
  tabs.style.display = "none";
  methodSection.style.display = "none";
  const card = document.querySelector(".auth-card");
  let info = $("#accountInfo");
  if (!info) {
    info = document.createElement("div");
    info.id = "accountInfo";
    card.append(info);
  }

  info.replaceChildren();
  const status = document.createElement("p");
  const isAdmin = (user.email || "").toLowerCase() === "saheb68438@gmail.com";
  status.textContent = user.emailVerified
    ? "আপনার ইমেল ভেরিফাই করা আছে।"
    : "আপনার ইমেল এখনো ভেরিফাই হয়নি। ইমেল ভেরিফাই করলে অ্যাকাউন্ট ব্যবহার করতে পারবেন।";
  info.append(status);

  function addAdminDashboardLink() {
    if (!isAdmin || !user.emailVerified || $("#adminDashboardLink")) return;
    const adminLink = document.createElement("a");
    adminLink.id = "adminDashboardLink";
    adminLink.className = "submit";
    adminLink.href = "admin.html";
    adminLink.textContent = "Admin Dashboard";
    adminLink.style.display = "block";
    adminLink.style.textAlign = "center";
    adminLink.style.textDecoration = "none";
    info.append(adminLink);
  }
  addAdminDashboardLink();

  if (!user.emailVerified) {
    const verifyBtn = document.createElement("button");
    verifyBtn.className = "submit";
    verifyBtn.id = "verifyEmailBtn";
    verifyBtn.type = "button";
    verifyBtn.textContent = "ভেরিফিকেশন ইমেল পাঠান";
    verifyBtn.addEventListener("click", async () => {
      verifyBtn.disabled = true;
      try {
        await sendEmailVerification(auth.currentUser);
        status.textContent = "ভেরিফিকেশন ইমেল পাঠানো হয়েছে। Gmail-এর Inbox বা Spam ফোল্ডার দেখে লিংকে চাপ দিন।";
      } catch (error) {
        status.textContent = "ইমেল পাঠানো যায়নি: " + (error.code || error.message);
      } finally {
        verifyBtn.disabled = false;
      }
    });
    info.append(verifyBtn);

    const refreshBtn = document.createElement("button");
    refreshBtn.className = "submit";
    refreshBtn.type = "button";
    refreshBtn.textContent = "ভেরিফাই করেছি — আবার পরীক্ষা করুন";
    refreshBtn.addEventListener("click", async () => {
      refreshBtn.disabled = true;
      try {
        await reload(auth.currentUser);
        if (auth.currentUser.emailVerified) {
          status.textContent = "ইমেল ভেরিফিকেশন সফল হয়েছে।";
          verifyBtn.remove();
          refreshBtn.remove();
          addAdminDashboardLink();
        } else {
          status.textContent = "এখনো ভেরিফিকেশন পাওয়া যায়নি। Gmail-এর লিংকে চাপ দিয়েছেন কি না দেখুন।";
        }
      } catch (error) {
        status.textContent = "পরীক্ষা করা যায়নি: " + (error.code || error.message);
      } finally {
        refreshBtn.disabled = false;
      }
    });
    info.append(refreshBtn);
  }

  const logoutBtn = document.createElement("button");
  logoutBtn.className = "submit";
  logoutBtn.type = "button";
  logoutBtn.textContent = "লগআউট";
  logoutBtn.addEventListener("click", async () => {
    await signOut(auth);
    window.location.reload();
  });
  info.append(logoutBtn);
});
