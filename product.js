import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
const root = document.querySelector("#productDetail");
const toastBox = document.querySelector("#toast");
const productId = new URLSearchParams(window.location.search).get("id");

function showToast(message) {
  toastBox.textContent = message;
  toastBox.classList.add("show");
  setTimeout(() => toastBox.classList.remove("show"), 1800);
}

function addToCart(product) {
  const cart = JSON.parse(localStorage.getItem("lbCart") || "[]");
  cart.push({ id: product.id, name: product.name, price: product.price });
  localStorage.setItem("lbCart", JSON.stringify(cart));
  showToast("কার্টে যোগ হয়েছে");
}

function renderError(message) {
  root.replaceChildren();
  const p = document.createElement("p");
  p.textContent = message;
  root.append(p);
}

async function loadProduct() {
  if (!productId) {
    renderError("পণ্যের লিংকটি সঠিক নয়।");
    return;
  }
  try {
    const snap = await getDoc(doc(db, "products", productId));
    if (!snap.exists()) {
      renderError("পণ্যটি পাওয়া যায়নি।");
      return;
    }
    const data = snap.data();
    const product = {
      id: snap.id,
      name: String(data.name || "পণ্য"),
      category: String(data.category || "অন্যান্য"),
      price: Number(data.price || 0),
      description: String(data.description || ""),
      sellerName: String(data.sellerName || ""),
      imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : ""
    };
    root.replaceChildren();
    const imageWrap = document.createElement("div");
    imageWrap.className = "detail-image";
    if (product.imageUrl) {
      const image = document.createElement("img");
      image.src = product.imageUrl;
      image.alt = product.name;
      imageWrap.append(image);
    } else {
      imageWrap.textContent = "🛍️";
    }
    const info = document.createElement("div");
    info.className = "detail-info";
    const category = document.createElement("p");
    category.className = "detail-category";
    category.textContent = product.category;
    const title = document.createElement("h1");
    title.textContent = product.name;
    const price = document.createElement("p");
    price.className = "detail-price";
    price.textContent = "₹" + product.price.toLocaleString("en-IN");
    const descriptionTitle = document.createElement("h3");
    descriptionTitle.textContent = "পণ্যের বিবরণ";
    const description = document.createElement("p");
    description.textContent = product.description || "এই পণ্যের জন্য কোনো বিবরণ দেওয়া হয়নি।";
    info.append(category, title, price, descriptionTitle, description);
    if (product.sellerName) {
      const seller = document.createElement("p");
      seller.className = "detail-seller";
      seller.textContent = "বিক্রেতা: " + product.sellerName;
      info.append(seller);
    }
    const addButton = document.createElement("button");
    addButton.className = "detail-add";
    addButton.textContent = "কার্টে যোগ করুন";
    addButton.addEventListener("click", () => addToCart(product));

    const orderButton = document.createElement("button");
    orderButton.type = "button";
    orderButton.className = "detail-add";
    orderButton.textContent = "এখনই অর্ডার করুন";
    orderButton.style.marginLeft = "8px";
    orderButton.style.background = "#168447";
    orderButton.addEventListener("click", () => {
      localStorage.setItem("lbCart", JSON.stringify([{
        id: product.id,
        name: product.name,
        price: product.price
      }]));
      window.location.href = "cart.html";
    });

    info.append(addButton, orderButton);
    root.append(imageWrap, info);
  } catch (error) {
    console.warn("Could not load product details.", error);
    renderError("পণ্যের তথ্য লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।");
  }
}

loadProduct();