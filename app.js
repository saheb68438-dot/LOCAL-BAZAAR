import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBdCkOspMgmdjw1dm2I_Xxf42wgJFDDBpE",
  authDomain: "local-bazaar-ab7cc.firebaseapp.com",
  projectId: "local-bazaar-ab7cc",
  storageBucket: "local-bazaar-ab7cc.firebasestorage.app",
  messagingSenderId: "867662193254",
  appId: "1:867662193254:web:a0efbbf8a32a7a8ecc43a7"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const demoProducts=[{name:'স্মার্টফোন',cat:'মোবাইল',price:12999,emoji:'📱'},{name:'ক্যাজুয়াল টি-শার্ট',cat:'ফ্যাশন',price:499,emoji:'👕'},{name:'স্পোর্টস জুতো',cat:'জুতো',price:1199,emoji:'👟'},{name:'ক্লাসিক ঘড়ি',cat:'ঘড়ি',price:899,emoji:'⌚'},{name:'হোম ল্যাম্প',cat:'ঘর',price:699,emoji:'💡'},{name:'ওয়্যারলেস হেডফোন',cat:'মোবাইল',price:1499,emoji:'🎧'},{name:'ব্যাকপ্যাক',cat:'ফ্যাশন',price:799,emoji:'🎒'},{name:'কুশন সেট',cat:'ঘর',price:599,emoji:'🛋️'}];let products=[...demoProducts];let cart=[];let category='সব';const grid=document.querySelector('#productGrid');function render(){let q=document.querySelector('#search').value.toLowerCase();grid.innerHTML='';products.filter(p=>(category==='সব'||p.cat===category)&&p.name.toLowerCase().includes(q)).forEach(p=>{let el=document.createElement('article');el.className='product';el.innerHTML=`<div class="pic">${p.emoji}</div><div class="info"><h3>${p.name}</h3><div class="price">₹${p.price.toLocaleString('en-IN')}</div><button>কার্টে যোগ করুন</button></div>`;el.querySelector('button').onclick=()=>{cart.push(p);document.querySelector('#cartCount').textContent=cart.length;toast('কার্টে যোগ হয়েছে');};grid.append(el)})}function toast(t){let x=document.querySelector('#toast');x.textContent=t;x.classList.add('show');setTimeout(()=>x.classList.remove('show'),1800)}document.querySelectorAll('.category').forEach(b=>b.onclick=()=>{document.querySelectorAll('.category').forEach(x=>x.classList.remove('active'));b.classList.add('active');category=b.dataset.cat;render()});document.querySelector('#search').oninput=render;document.querySelector('#cartBtn').onclick=()=>toast(cart.length?`কার্টে ${cart.length}টি পণ্য আছে`:'কার্ট খালি');document.querySelector('#sellerBtn').onclick=()=>{window.location.href='seller.html'};document.querySelector('#langBtn').onclick=()=>toast('বাংলা + English interface');document.querySelector('#locBtn').onclick=()=>{if(!navigator.geolocation){toast('এই ব্রাউজারে লোকেশন পাওয়া যাচ্ছে না');return}navigator.geolocation.getCurrentPosition(()=>{document.querySelector('#locationText').textContent='লোকেশন পাওয়া গেছে (ডেমো)';toast('লোকেশন অনুমতি দেওয়া হয়েছে')},()=>toast('লোকেশন অনুমতি পাওয়া যায়নি'))};render();
async function loadMarketplaceProducts(){
  try {
    const snapshot = await getDocs(collection(db, "products"));
    const liveProducts = snapshot.docs.map(item => {
      const data = item.data();
      return {
        name: String(data.name || "পণ্য"),
        cat: String(data.category || "অন্যান্য"),
        price: Number(data.price || 0),
        emoji: "🛍️"
      };
    });
    products = [...demoProducts, ...liveProducts];
    render();
  } catch (error) {
    console.warn("Marketplace products could not be loaded.", error);
  }
}
loadMarketplaceProducts();
