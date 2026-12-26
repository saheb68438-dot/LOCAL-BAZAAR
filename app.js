import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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

const demoProducts = [];
let products = [];
let cart = JSON.parse(localStorage.getItem("lbCart") || "[]");
let category = "সব";
const grid = document.querySelector("#productGrid");

function render() {
  const q = document.querySelector("#search").value.toLowerCase();
  grid.replaceChildren();
  products.filter(p => (category === "সব" || p.cat === category) && p.name.toLowerCase().includes(q)).forEach(p => {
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
      document.querySelector("#menuCartCount").textContent = cart.length;
      toast("কার্টে যোগ হয়েছে");
    });
    info.append(title, price, addButton);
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
document.querySelector("#menuBtn").addEventListener("click", () => {
  const panel = document.querySelector("#menuPanel");
  panel.hidden = !panel.hidden;
  document.querySelector("#menuBtn").setAttribute("aria-expanded", String(!panel.hidden));
});
document.querySelector("#menuCartBtn").addEventListener("click", () => toast(cart.length ? `কার্টে ${cart.length}টি পণ্য আছে` : "কার্ট খালি"));
document.querySelector("#menuCartBtn").addEventListener("click", () => {
  document.querySelector("#menuCartCount").textContent = cart.length;
});
document.querySelector("#sellerBtn").addEventListener("click", () => { window.location.href = "seller.html"; });
document.querySelector("#langBtn").addEventListener("click", () => toast("বাংলা + English interface"));
document.querySelector("#locBtn").addEventListener("click", () => {
  if (!navigator.geolocation) {
    toast("এই ব্রাউজারে লোকেশন পাওয়া যাচ্ছে না");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    () => {
      document.querySelector("#locationText").textContent = "লোকেশন পাওয়া গেছে (ডেমো)";
      toast("লোকেশন অনুমতি দেওয়া হয়েছে");
    },
    () => toast("লোকেশন অনুমতি পাওয়া যায়নি")
  );
});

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
        emoji: "🛍️"
      };
    });
    render();
  } catch (error) {
    console.warn("Marketplace products could not be loaded.", error);
  }
}

document.querySelector("#menuCartCount").textContent = cart.length;
render();
loadMarketplaceProducts();