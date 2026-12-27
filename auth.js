import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  signOut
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


onAuthStateChanged(auth, user => {
  if (!user) return;
  const form = $("#authForm");
  const tabs = document.querySelector(".tabs");
  const method = document.querySelector(".method");
  $("#heading").textContent = "আপনার অ্যাকাউন্ট";
  $(".sub").textContent = user.displayName || user.email || "আপনি লগইন করেছেন";
  form.style.display = "none";
  tabs.style.display = "none";
  method.style.display = "none";
  const card = document.querySelector(".auth-card");
  if (!$("#accountInfo")) {
    const info = document.createElement("div");
    info.id = "accountInfo";
    info.innerHTML = '<p>আপনি সফলভাবে লগইন করেছেন।</p><button class="submit" id="logoutBtn" type="button">লগআউট</button>';
    card.append(info);
    $("#logoutBtn").addEventListener("click", async () => {
      await signOut(auth);
      window.location.reload();
    });
  }
});
