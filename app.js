import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyBdCkOspMgmdjw1dm2I_Xxf42wgJFDDBpE",
  authDomain: "local-bazaar-ab7cc.firebaseapp.com",
  projectId: "local-bazaar-ab7cc",
  storageBucket: "local-bazaar-ab7cc.firebasestorage.app",
  messagingSenderId: "867662193254",
  appId: "1:867662193254:web:a0efbbf8a32a7"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const accountLink = document.querySelector('.bottom a[href="auth.html"]');
onAuthStateChanged(auth, user => {
  if (!accountLink) return;
  const label = accountLink.querySelector("small");
  if (label) label.textContent = user ? "আমার অ্যাকাউন্ট" : "Account";
});

let products = [];
let cart = JSON.parse(localStorage.getItem("lbCart") || "[]");
let category = "সব";
let buyerLocation = null;
const grid = document.querySelector("#productGrid");

function render() {
  const q = document.querySelector("#search").value.toLowerCase();
  grid.replaceChildren();
  const visibleProducts = products.filter(p => (category === "সব" || p.cat === category) && p.name.toLowerCase().includes(q));
  if (buyerLocation) visibleProducts.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  visibleProducts.forEach(p => {
    const el = document.createElement("article");
    el.className = "product";
    const pic = document.createElement("div");
    pic.className = "pic";
    if (p.imageUrl) {
      const image = document.createElement("img");
      image.src = p.imageUrl;
      image.alt = p.name;
      image.loading = "lazy";
      pic.append(image);
    } else {
      pic.textContent = p.emoji || "🛍️";
    }
    const info = document.createElement("div");
    info.className = "info";
    const title = document.createElement("h3");
    title.textContent = p.name;
    title.tabIndex = 0;
    title.style.cursor = "pointer";
    title.addEventListener("click", () => {
      window.location.href = "product.html?id=" + encodeURIComponent(p.id);
    });
    pic.style.cursor = "pointer";
    pic.addEventListener("click", () => {
      window.location.href = "product.html?id=" + encodeURIComponent(p.id);
    });
    const price = document.createElement("div");
    price.className = "price";
    price.textContent = "₹" + p.price.toLocaleString("en-IN");
    const addButton = document.createElement("button");
    addButton.textContent = "কার্টে যোগ করুন";
    addButton.addEventListener("click", () => {
      cart.push({ id: p.id, name: p.name, price: p.price });
      localStorage.setItem("lbCart", JSON.stringify(cart));
      toast("কার্টে যোগ হয়েছে");
    });
    info.append(title, price);
    if (buyerLocation && Number.isFinite(p.distanceKm)) {
      const distance = document.createElement("small");
      distance.className = "shop-distance";
      distance.textContent = "📍 দোকান থেকে দূরত্ব: " + (p.distanceKm < 1 ? Math.round(p.distanceKm * 1000) + " মিটার" : p.distanceKm.toFixed(1) + " কিমি");
      info.append(distance);
    } else if (buyerLocation) {
      const missingLocation = document.createElement("small");
      missingLocation.className = "shop-distance";
      missingLocation.textContent = "📍 দোকানের লোকেশন দেওয়া হয়নি";
      info.append(missingLocation);
    }
    info.append(addButton);
    el.append(pic, info);
    grid.append(el);
  });
}

function toast(message) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.classList.add("show");
  setTimeout(() => element.classList.remove("show"), 1800);
}

document.querySelectorAll(".category").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".category").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  category = button.dataset.cat;
  render();
}));
document.querySelector("#search").addEventListener("input", render);
document.querySelector("#sellerBtn").addEventListener("click", () => { window.location.href = "auth.html?role=seller"; });
document.querySelector("#langBtn").addEventListener("click", () => toast("বাংলা + English interface"));
document.querySelector("#locBtn").addEventListener("click", () => {
  if (!navigator.geolocation) {
    toast("এই ব্রাউজারে লোকেশন পাওয়া যাচ্ছে না");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    position => {
      buyerLocation = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      products = products.map(product => ({ ...product, distanceKm: product.shopLocation ? distanceBetween(buyerLocation, product.shopLocation) : null }));
      document.querySelector("#locationText").textContent = "আপনার কাছের দোকান দেখানো হচ্ছে";
      render();
      toast("কাছের দোকানগুলো সাজানো হয়েছে");
    },
    () => toast("লোকেশন অনুমতি পাওয়া যায়নি")
  );
});

function distanceBetween(from, to) {
  const rad = value => value * Math.PI / 180;
  const dLat = rad(to.latitude - from.latitude);
  const dLon = rad(to.longitude - from.longitude);
  const lat1 = rad(from.latitude);
  const lat2 = rad(to.latitude);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

async function loadMarketplaceProducts() {
  try {
    const snapshot = await getDocs(collection(db, "products"));
    products = snapshot.docs.map(item => {
      const data = item.data();
      return {
        id: item.id,
        name: String(data.name || "পণ্য"),
        description: String(data.description || ""),
        sellerName: String(data.sellerName || ""),
        cat: String(data.category || "অন্যান্য"),
        price: Number(data.price || 0),
        imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
        shopLocation: data.shopLocation && Number.isFinite(data.shopLocation.latitude) && Number.isFinite(data.shopLocation.longitude) ? data.shopLocation : null,
        emoji: "🛍️"
      };
    });
    render();
  } catch (error) {
    console.warn("Marketplace products could not be loaded.", error);
  }
}

render();
loadMarketplaceProducts();