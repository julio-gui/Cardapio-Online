/* ---------- Helpers ---------- */
const RECT_IMG = '/assets/img/Rectangle_29.png';
const STAR_SVG = '/assets/icons/star_24dp_1F1F1F.svg';
const FAV_OFF = '/assets/icons/favorites.svg';
const FAV_ON  = '/assets/icons/favorited.svg';
const STORAGE_FAVS = 'myapp_favorites_v1';
const CART_KEY = 'myapp_cart_v1';
const DELIVERY_FEE = 14.90;

const bottomNav = document.querySelector('.bottom-nav');
const header = document.querySelector(".header");
const cartScreen = document.getElementById("cart-screen");

document.querySelector('[data-nav="cart"]').addEventListener("click", () => {
    header.style.display = "none";     // esconde busca
});

document.getElementById("cart-back").addEventListener("click", () => {
    hideCartScreen();
    showHomeScreen();
});

/* ---------- Favorites (read/write) ---------- */
function readFavorites() {
  try {
    const raw = localStorage.getItem(STORAGE_FAVS);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}
function writeFavorites(obj) {
  try { localStorage.setItem(STORAGE_FAVS, JSON.stringify(obj)); } catch (e) {}
}

/* ---------- Rating badges (initial pass) ---------- */
(function addRatingBadges(){
  document.querySelectorAll('.product-link').forEach(link => {
    const rating = link.dataset.rating;
    if (!rating) return;
    const card = link.querySelector('.product-card');
    if (!card || card.querySelector('.rating-badge')) return;
    const badge = document.createElement('div');
    badge.className = 'rating-badge';
    const star = document.createElement('img');
    star.className = 'star';
    star.src = STAR_SVG;
    star.alt = 'star';
    const span = document.createElement('span');
    span.className = 'rating';
    span.textContent = rating;
    badge.appendChild(star);
    badge.appendChild(span);
    card.appendChild(badge);
  });
})();

/* ---------- Favorites button injection ---------- */
(function setupFavoritesButtons(){
  const favorites = readFavorites();
  document.querySelectorAll('.product-card').forEach(card => {
    if (card.querySelector('.favorite-btn')) return;
    const favBtn = document.createElement('div');
    favBtn.className = 'favorite-btn';
    const img = document.createElement('img');
    img.className = 'fav-icon';
    img.src = FAV_OFF;
    img.dataset.fav = "0";
    const id = (card.closest('.product-link') || {}).dataset?.productId;
    if (id && favorites[id]) {
      img.src = FAV_ON;
      img.dataset.fav = "1";
    }
    favBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!id) return;
      const favs = readFavorites();
      const isFav = img.dataset.fav === "1";
      if (isFav) {
        img.src = FAV_OFF; img.dataset.fav = "0"; delete favs[id];
      } else {
        img.src = FAV_ON; img.dataset.fav = "1"; favs[id] = true;
      }
      writeFavorites(favs);
    });
    favBtn.appendChild(img);
    card.appendChild(favBtn);
  });
})();

/* ---------- Price original + discount badge (idempotent) ---------- */
(function decoratePrices(){
  function parsePriceText(text) {
    if (!text) return NaN;
    const only = text.replace(/\s/g, '').replace(/R\$/g, '').replace(/\./g, '').replace(',', '.');
    const v = parseFloat(only);
    return isNaN(v) ? NaN : v;
  }
  function formatBRL(num) {
    return 'R$ ' + Number(num).toFixed(2).replace('.', ',');
  }
  document.querySelectorAll('.product-link').forEach(link => {
    const card = link.querySelector('.product-card');
    if (!card) return;
    const productInfo = card.querySelector('.product-info');
    if (!productInfo) return;
    if (productInfo.querySelector('.original-price') || productInfo.querySelector('.discount-badge')) return;
    const dataOrig = link.dataset.originalPrice;
    const dataDisc = link.dataset.discount;
    const priceEl = productInfo.querySelector('.price');
    let currentPrice = priceEl ? parsePriceText(priceEl.textContent || '') : NaN;
    if (!dataOrig && !dataDisc) { if (priceEl) productInfo.appendChild(priceEl); return; }
    let originalPrice = NaN;
    if (dataOrig) originalPrice = parseFloat(String(dataOrig).replace(',', '.'));
    else if (dataDisc && !isNaN(currentPrice)) {
      const disc = parseFloat(dataDisc);
      if (!isNaN(disc) && disc > 0 && disc < 100) originalPrice = currentPrice / (1 - disc / 100);
    }
    const priceRow = document.createElement('div');
    priceRow.className = 'price-row';
    if (!isNaN(originalPrice)) {
      const origEl = document.createElement('span');
      origEl.className = 'original-price';
      origEl.textContent = formatBRL(originalPrice);
      priceRow.appendChild(origEl);
    }
    if (dataDisc) {
      const discEl = document.createElement('div');
      discEl.className = 'discount-badge';
      const inner = document.createElement('span');
      inner.textContent = String(dataDisc).trim() + '%';
      discEl.appendChild(inner);
      priceRow.appendChild(discEl);
    }
    productInfo.insertBefore(priceRow, productInfo.firstChild);
    const title = productInfo.querySelector('h3');
    if (title) productInfo.insertBefore(title, priceRow.nextSibling);
    if (priceEl) productInfo.appendChild(priceEl);
    const prep = productInfo.querySelector('.prep-time');
    if (prep) productInfo.appendChild(prep);
  });
})();

/* ---------- Category filtering (uses infer heuristics) ---------- */
(function categoriesInit(){
    /* ===== underline móvel para categorias ===== */
    (function categoriesUnderlineInit(){
    const categoriesEl = document.querySelector('.categories');
    if (!categoriesEl) return;

    const ul = categoriesEl.querySelector('ul');
    const underline = categoriesEl.querySelector('.category-underline');

    function placeUnderlineOn(el) {
        if (!el || !underline || !ul) return;
        const liRect = el.getBoundingClientRect();
        const ulRect = ul.getBoundingClientRect();

        // calcular left relativo ao container .categories (ul)
        const left = liRect.left - ulRect.left + ul.scrollLeft;
        const width = Math.max(48, Math.round(liRect.width)); // largura mínima 59px mas cresce com texto

        // aplicar com um pequeno offset para centralizar se quiser:
        underline.style.left = (left + 0) + 'px';
        underline.style.width = width + 'px';
    }

    // inicializar na active
    const active = ul.querySelector('li.active') || ul.querySelector('li');
    placeUnderlineOn(active);

    // ao clicar em uma categoria movemos underline e atualizamos classes
    ul.querySelectorAll('li').forEach(li => {
        li.addEventListener('click', function (e) {
        // atualizar classes visuais
        ul.querySelectorAll('li').forEach(x => x.classList.remove('active'));
        this.classList.add('active');

        // mover a barra
        placeUnderlineOn(this);

        // disparar o filtro de categoria existente (se sua função usa o texto ou data-cat)
        const span = this.querySelector('span');
        const catName = this.dataset.cat || (span ? span.textContent.trim() : '');
        // se sua função filterCardsByCategory já existe, chama ela:
        try { if (typeof filterCardsByCategory === 'function') filterCardsByCategory(catName); }
        catch (err) { /* ignore */ }
        });
    });

    // reposicionar underline quando redimensionar a tela (responsivo)
    window.addEventListener('resize', () => {
        const cur = ul.querySelector('li.active') || ul.querySelector('li');
        placeUnderlineOn(cur);
    });

    // também reposicionar ao carregar a página (caso fonte/fotos alterem o layout)
    window.addEventListener('load', () => {
        const cur = ul.querySelector('li.active') || ul.querySelector('li');
        setTimeout(() => placeUnderlineOn(cur), 40);
    });
    })();

    const keywordToCategory = [   
        { kw: ['pizza', 'calabresa', 'mussarela', 'queijo', 'pepperoni'], cat: 'pizzas' },
        { kw: ['massa', 'espaguete', 'penne', 'rigatoni', 'macarron', 'macarrão', 'macarrao'], cat: 'massas' },
        { kw: ['sorvete', 'bolo', 'sobremesa', 'doce', 'torta', 'pudim'], cat: 'sobremesas' },

        // tudo que não encaixa nas categorias acima vai para 'pratos' (categoria genérica)
        // inclua termos comuns para churrasco, saladas, sushi, combinados, bebidas etc.
        { kw: ['churrasco', 'churras', 'carne', 'picanha', 'linguiça', 'grelhado', 'grelhado', 'salada', 'sushi', 'combinado', 'peixe', 'frango', 'risoto', 'hamburguer', 'hambúrguer', 'hamburgueres', 'prato', 'bebida', 'suco', 'refrigerante', 'drink', 'cerveja', 'vinho'], cat: 'pratos' }
        ];

  function normalize(str) { if (!str) return ''; return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function inferCategoryFromLink(link) {
    const dc = link.dataset.category;
    if (dc) return normalize(dc);
    const img = link.querySelector('img');
    if (img && img.src) {
      const src = img.src.split('/').pop();
      const name = normalize(src.replace(/\.[^/.]+$/, ''));
      for (const map of keywordToCategory) {
        for (const kw of map.kw) {
          if (name.includes(kw)) return map.cat;
        }
      }
    }
    const titleEl = link.querySelector('.product-info h3, .product-info > h3');
    if (titleEl) {
      const title = normalize(titleEl.textContent || '');
      for (const map of keywordToCategory) {
        for (const kw of map.kw) {
          if (title.includes(kw)) return map.cat;
        }
      }
    }
    return 'outros';
  }
  function filterCardsByCategory(categoryName) {
    const allLinks = document.querySelectorAll('.product-link');
    const target = normalize(categoryName);
    if (target === 'todos' || target === 'all' || target === '') {
      allLinks.forEach(l => l.style.display = '');
      return;
    }
    allLinks.forEach(link => {
      const cat = inferCategoryFromLink(link);
      link.style.display = (cat === target) ? '' : 'none';
    });
  }
  document.querySelectorAll('.categories li').forEach(catEl => {
    catEl.addEventListener('click', function () {
      document.querySelectorAll('.categories li').forEach(li => li.classList.remove('active'));
      this.classList.add('active');
      const span = this.querySelector('span');
      const catName = span ? span.textContent : this.textContent;
      filterCardsByCategory(catName);
    });
  });
})();

/* ---------- Search (debounced) ---------- */
(function searchInit(){
  function debounce(fn, wait) { let t; return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), wait); }; }
  function normalize(str) { if (!str) return ''; return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function getActiveCategoryName() {
    const activeLi = document.querySelector('.categories li.active');
    if (!activeLi) return '';
    const span = activeLi.querySelector('span');
    return span ? span.textContent.trim() : activeLi.textContent.trim();
  }
  function isFavoritesScreen() {
    const cats = document.querySelector('.categories');
    return cats && getComputedStyle(cats).display === 'none';
  }
  function readFavsSafe() {
    try { if (typeof readFavorites === 'function') return readFavorites(); } catch (e) {}
    try { const raw = localStorage.getItem(STORAGE_FAVS); return raw ? JSON.parse(raw) : {}; } catch (e) { return {}; }
  }
  function applySearchFilter() {
    const q = normalize(document.querySelector('.search-bar input').value || '');
    const activeCategory = normalize(getActiveCategoryName());
    const favs = readFavsSafe();
    const favScreen = isFavoritesScreen();
    document.querySelectorAll('.product-link').forEach(link => {
      const titleEl = link.querySelector('.product-info h3');
      const title = normalize(titleEl ? titleEl.textContent : '');
      const img = link.querySelector('img');
      const imgName = img && img.src ? normalize(img.src.split('/').pop().replace(/\.[^.]+$/, '')) : '';
      const dataCat = link.dataset.category ? normalize(link.dataset.category) : '';
      let inferredCat = dataCat;
      if (!inferredCat) {
        try { if (typeof inferCategoryFromLink === 'function') inferredCat = normalize(inferCategoryFromLink(link)); } catch(e) { inferredCat = 'outros'; }
      }
      const id = link.dataset.productId;
      const isFav = !!favs[id];
      let show = true;
      if (favScreen && !isFav) show = false;
      if (q) {
        show = (title.indexOf(q) !== -1) || (imgName.indexOf(q) !== -1);
        if (favScreen) show = show && isFav;
      } else {
        if (activeCategory && activeCategory !== 'Todos' && activeCategory !== 'todos') {
          const target = normalize(activeCategory);
          show = inferredCat.indexOf(target) !== -1;
          if (favScreen) show = show && isFav;
        } else {
          if (favScreen) show = isFav; else show = true;
        }
      }
      link.style.display = show ? '' : 'none';
    });
  }
  const debouncedApply = debounce(applySearchFilter, 180);
  const searchInput = document.querySelector('.search-bar input');
  if (searchInput) {
    searchInput.addEventListener('input', debouncedApply);
    searchInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applySearchFilter(); } });
  }
  document.querySelectorAll('.categories li').forEach(li => { li.addEventListener('click', () => setTimeout(applySearchFilter, 10)); });
  window.addEventListener('load', () => setTimeout(applySearchFilter, 50));
})();

/* ---------- Product click -> detalhe ---------- */
document.querySelectorAll('.product-link').forEach(link => {
  link.addEventListener('click', function (e) {
    e.preventDefault();
    const product = {};
    const card = this;
    product.id = card.dataset.productId || ('p-' + Date.now());
    product.rating = card.dataset.rating || '';
    product.discount = card.dataset.discount || '';
    product.originalPrice = card.dataset.originalPrice || '';
    const img = card.querySelector('.product-card img');
    product.image = img ? img.getAttribute('src') : '';
    const titleEl = card.querySelector('.product-info h3');
    product.title = titleEl ? titleEl.textContent.trim() : '';
    const priceEl = card.querySelector('.product-info .price');
    product.price = priceEl ? priceEl.textContent.trim() : '';
    const prepEl = card.querySelector('.prep-time span');
    product.prepTime = prepEl ? prepEl.textContent.trim() : '';
    product.description = card.dataset.description || 'Descrição não disponível.';
    product.ingredients = card.dataset.ingredients ? card.dataset.ingredients.split('|') : [];
    localStorage.setItem('selected_product', JSON.stringify(product));
    window.location.href = this.getAttribute('href') || '/pages/detalhamento.html';
  });
});

/* ------- CART MODULE ------- */
function readCart(){
  try { const raw = localStorage.getItem(CART_KEY); return raw ? JSON.parse(raw) : []; } catch(e){ return []; }
}
function writeCart(cart){ try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch(e){} }
function fmtBRL(num){ return 'R$ ' + Number(num).toFixed(2).replace('.', ','); }

function updateFooterBadge(){
  const cart = readCart();
  const count = cart.reduce((s,i)=> s + (i.qty||0), 0);
  const badgeEl = document.querySelector('.cart-count');
  if(badgeEl){ badgeEl.textContent = count; badgeEl.style.display = count>0 ? '' : 'none'; }
}

function updateCartPinkBadge() {
    const badge = document.getElementById('cart-badge');
    const text = document.getElementById('cart-badge-text');

    if (!badge || !text) return;

    const cart = readCart();
    const totalItens = cart.reduce((sum, item) => sum + (item.qty || 1), 0);

    text.textContent = `${totalItens} Itens no carrinho`;

    // esconder se carrinho estiver vazio
    badge.style.display = totalItens > 0 ? 'flex' : 'none';
}


function updateCounterUI(itemId, qty) {
  const decBtn = document.querySelector(`.dec-btn[data-id="${itemId}"]`);
  if (!decBtn) return;

  if (qty > 1) {
    decBtn.innerHTML = '−';
    // caso queira colorir o hífen:
    decBtn.style.color = "#000";
  } else {
    decBtn.innerHTML = `
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g clip-path="url(#clip0_2_686)">
          <path d="M6 19C6 20.1 6.9 21 8 21H16C17.1 21 18 20.1 18 19V9C18 7.9 17.1 7 16 7H8C6.9 7 6 7.9 6 9V19ZM18 4H15.5L14.79 3.29C14.61 3.11 14.35 3 14.09 3H9.91C9.65 3 9.39 3.11 9.21 3.29L8.5 4H6C5.45 4 5 4.45 5 5C5 5.55 5.45 6 6 6H18C18.55 6 19 5.55 19 5C19 4.45 18.55 4 18 4Z" fill="#EB0E0E"/>
        </g>
        <defs>
          <clipPath id="clip0_2_686">
            <rect width="24" height="24" fill="white"/>
          </clipPath>
        </defs>
      </svg>
    `;
  }
}

const checkoutBtn = document.getElementById('checkout-btn');
if (checkoutBtn) {
  checkoutBtn.addEventListener('click', function () {
    const cart = readCart();
    if (!cart || cart.length === 0) {
      showToast({
        title: 'Carrinho Vazio',
        text: 'Seu carrinho está vazio.',
        type: 'error',
        duration: 4000
      });
      return;
    }

    writeCart([]);          // zera o localStorage
    renderCartItems();      // atualiza UI do carrinho
    updateFooterBadge();    // atualiza badge do rodapé
    updateCartPinkBadge();  // atualiza "X itens no carrinho"

    showToast({
      title: 'Pedido Enviado',
      text: 'O seu pedido foi enviado com sucesso!\n\nAcompanhe o status do pedido enviado ao restaurante.',
      type: 'info',
      duration: 4000
    });
  });
}

// renderCartItems atualizado
function renderCartItems(){
  const container = document.getElementById('cart-items');
  if(!container) return;
  container.innerHTML = '';
  const cart = readCart();
  if(cart.length === 0){
    container.innerHTML = '<div style="padding:20px;background:#fff;border-radius:12px;text-align:center;color:#1F1F1F">Seu carrinho está vazio.</div>';
    const totalEl = document.getElementById('cart-total'); if(totalEl) totalEl.textContent = fmtBRL(0);
    updateFooterBadge(); return;
  }

  cart.forEach(item => {
    const unit = Number(item.price) || 0;
    const qty = item.qty || 1;
    const card = document.createElement('div');
    card.className = 'cart-item';
    card.style = 'display:flex;align-items:center;gap:12px;background:#fff;padding:12px;border-radius:12px;';
    
    // decide conteúdo do botão dec aqui
    const decInner = qty > 1 ? '−' : `
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g clip-path="url(#clip0_2_686)">
          <path d="M6 19C6 20.1 6.9 21 8 21H16C17.1 21 18 20.1 18 19V9C18 7.9 17.1 7 16 7H8C6.9 7 6 7.9 6 9V19ZM18 4H15.5L14.79 3.29C14.61 3.11 14.35 3 14.09 3H9.91C9.65 3 9.39 3.11 9.21 3.29L8.5 4H6C5.45 4 5 4.45 5 5C5 5.55 5.45 6 6 6H18C18.55 6 19 5.55 19 5C19 4.45 18.55 4 18 4Z" fill="#EB0E0E"/>
        </g>
        <defs>
          <clipPath id="clip0_2_686">
            <rect width="24" height="24" fill="white"/>
          </clipPath>
        </defs>
      </svg>
    `;

    card.innerHTML = `
      <img src="${item.image||'img/default.png'}" alt="${(item.title||'')}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;flex-shrink:0">
      <div style="flex:1;">
        <div style="font-weight:600;margin-bottom:6px">${item.title||''}</div>
        <div style="color:#222;font-size:18px;font-weight:400; display:flex; align-items:flex-end; gap:6px;">
          R$
          <span style="font-size:32px; font-weight:400; line-height:1;">
              ${unit.toFixed(2).replace('.', ',')}
          </span>
          <span style="font-size:12px; color:#1F1F1F;">unidade</span>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
        <div style="display:flex;flex-direction:column;align-items:center;background:#fff;border:1px solid #ddd;border-radius:10px;padding:6px 8px;">
          <button class="qty-btn" data-id="${item.id}" data-action="inc" style="background:none;border:none;font-size:20px;line-height:1">+</button>
          <div class="qty-number" data-id="${item.id}" style="font-weight:600">${qty}</div>
          <button class="qty-btn dec-btn" data-id="${item.id}" data-action="dec" style="background:none;border:none;font-size:20px;line-height:1">${decInner}</button>
        </div>
      </div>
    `;
    container.appendChild(card);
    // === permitir clicar no item do carrinho para abrir detalhamento ===
    card.style.cursor = "pointer";

    card.addEventListener("click", () => {
      const selected = {
          id: item.id,
          title: item.title,
          price: "R$ " + (Number(item.price || 0).toFixed(2)).replace(".", ","),
          image: item.image,
          prepTime: item.prepTime || "30 minutos",
          rating: item.rating || "4.5",
          description: item.description || "Descrição não disponível.",
          ingredients: item.ingredients || [],
          openedFromCart: true   // <-- AQUI: flag indicando origem
      };

      localStorage.setItem("selected_product", JSON.stringify(selected));
      // também garantir que não sobrou flag antiga (opcional)
      // localStorage.setItem('selected_product_source', 'cart');
      window.location.href = "/pages/detalhamento.html";
    });
  });

  // garante que os botões estão prontos
  attachCartListeners();
  updateTotals();
  updateFooterBadge();
  updateCartPinkBadge();
}

function updateTotals(){
  const cart = readCart();
  const subtotal = cart.reduce((s,i)=> s + ((Number(i.price)||0) * (Number(i.qty)||0)), 0);
  const total = subtotal + DELIVERY_FEE;
  const totalEl = document.getElementById('cart-total'); if(totalEl) totalEl.textContent = fmtBRL(total);
  const itemsTotal = cart.reduce((s,i)=> s + (i.qty||0), 0);
  const cartTextBadge = document.querySelector('.cart-item-count-text');
  if(cartTextBadge) cartTextBadge.textContent = `${itemsTotal} Itens no carrinho`;
}

function attachCartListeners(){
  // remove handlers antigos para evitar duplicação
  document.querySelectorAll('.qty-btn').forEach(btn => btn.onclick = null);
  document.querySelectorAll('.remove-btn').forEach(btn => btn.onclick = null);

  // botões + / - (dec)
  document.querySelectorAll('.qty-btn').forEach(btn=>{
    btn.onclick = function(e){
      e.stopPropagation(); // Não reagir ao redirecionamento pro detalhamento
      const id = this.dataset.id;
      const action = this.dataset.action;
      const cart = readCart();
      const idx = cart.findIndex(it=> it.id === id);
      if(idx === -1) return;

      if(action === 'inc'){
        cart[idx].qty = (cart[idx].qty||0) + 1;
        writeCart(cart);
        // atualiza apenas a parte necessária para evitar flicker: qty e botão dec
        const qtyEl = document.querySelector(`.qty-number[data-id="${id}"]`);
        if(qtyEl) qtyEl.textContent = cart[idx].qty;
        updateCounterUI(id, cart[idx].qty);
      } else if(action === 'dec'){
        // SE qty > 1: decrementa; SENÃO (qty === 1): remove item
        if ((cart[idx].qty||1) > 1) {
          cart[idx].qty = (cart[idx].qty||1) - 1;
          writeCart(cart);
          const qtyEl = document.querySelector(`.qty-number[data-id="${id}"]`);
          if(qtyEl) qtyEl.textContent = cart[idx].qty;
          updateCounterUI(id, cart[idx].qty);
        } else {
          // remove o item do carrinho
          const newCart = cart.filter(it => it.id !== id);
          writeCart(newCart);
          renderCartItems(); // re-render completo
          return;
        }
      }

      // atualiza totais e badge
      updateTotals();
      updateFooterBadge();
      updateCartPinkBadge();
    };
  });

  // botões de remover explícito (lixeira fora do contador)
  document.querySelectorAll('.remove-btn').forEach(btn=>{
    btn.onclick = function(e){
      const id = this.dataset.id;
      let cart = readCart();
      cart = cart.filter(it => it.id !== id);
      writeCart(cart);
      renderCartItems();
    };
  });
}


function showCartScreen(){
  const emptyFavMsg = document.getElementById('empty-favorites-msg');
  if (emptyFavMsg) emptyFavMsg.style.display = 'none';
  document.body.classList.add('cart-active');
  const cats = document.querySelector('.categories'); if(cats) cats.style.display = 'none';
  const grid = document.querySelector('section.product-grid'); if(grid) grid.style.display = 'none';
  const cs = document.getElementById('cart-screen');
  if (header) header.style.display = 'none';
  bottomNav.style.display = "none";
  if(cs) {
      cs.style.display = '';
      cs.classList.add('cart-screen-bg');
  }  
  document.querySelectorAll('.bottom-nav .nav-item').forEach(n=>n.classList.remove('active'));
  const cartBtn = document.querySelector('.bottom-nav .nav-item.cart'); if(cartBtn) cartBtn.classList.add('active');
  renderCartItems();
  window.scrollTo({top:0,behavior:'smooth'});
}

document.addEventListener('DOMContentLoaded', () => {
  showHomeScreen();
  updateFooterBadge();
  
  // CORREÇÃO: Verificar e abrir carrinho se necessário
  try {
    if (localStorage.getItem('open_cart') === '1') {
      localStorage.removeItem('open_cart');
      // Pequeno delay para garantir que o DOM esteja totalmente pronto
      setTimeout(() => {
        if (typeof showCartScreen === 'function') {
          showCartScreen();
        } else {
          // Fallback manual
          const cats = document.querySelector('.categories');
          const grid = document.querySelector('section.product-grid');
          const cs = document.getElementById('cart-screen');
          if (cats) cats.style.display = 'none';
          if (grid) grid.style.display = 'none';
          if (cs) cs.style.display = '';
          
          // Atualizar navegação
          document.querySelectorAll('.bottom-nav .nav-item').forEach(n => n.classList.remove('active'));
          const cartBtn = document.querySelector('.bottom-nav .nav-item.cart');
          if (cartBtn) cartBtn.classList.add('active');
          
          // Renderizar itens do carrinho
          renderCartItems();
        }
      }, 100);
    }
  } catch (e) {
    console.warn('Erro ao abrir carrinho automaticamente:', e);
  }
});

function hideCartScreen(){
  document.body.classList.remove('cart-active');
  const cats = document.querySelector('.categories'); if(cats) cats.style.display = '';
  const grid = document.querySelector('section.product-grid'); if(grid) grid.style.display = '';
  const cs = document.getElementById('cart-screen'); if(cs) cs.style.display = 'none';
  const hs = document.getElementById('history-screen'); if (hs) hs.style.display = 'none';
  document.querySelectorAll('.bottom-nav .nav-item').forEach(n=>n.classList.remove('active'));
  bottomNav.style.display = "flex";
  if (header) header.style.display = "flex";
  const homeBtn = document.querySelector('.bottom-nav .nav-item[data-nav="home"]'); if(homeBtn) homeBtn.classList.add('active');
  updateFooterBadge();
}

function hideHistoryScreen(){
  // remove qualquer classe de tela específica
  const hs = document.getElementById('history-screen');
  if (hs) hs.style.display = 'none';

  // reexibir elementos padrão da home
  const cats = document.querySelector('.categories'); if(cats) cats.style.display = '';
  const grid = document.querySelector('section.product-grid'); if(grid) grid.style.display = '';

  // reset navegação visual (sem botão ativo) e mostrar bottomNav se estava escondido
  document.querySelectorAll('.bottom-nav .nav-item').forEach(n=>n.classList.remove('active'));
  bottomNav.style.display = "flex";
  if (header) header.style.display = "flex";

  // reset do título/underline se for o caso
  const title = document.querySelector('.page-title'); if (title) title.textContent = '';
  const underline = document.querySelector('.title-underline'); if (underline) underline.style.display = 'none';
  const tabs2 = document.getElementById('tabs2'); if (tabs2) tabs2.style.display = 'none';
  const septab = document.getElementById('septab'); if (septab) septab.style.display = 'none';

  // atualiza badges / estado
  updateFooterBadge();
}

/* ---------- Navigation (unified footer handlers) ---------- */
(function unifyFooterNav(){
  document.querySelectorAll('.bottom-nav .nav-item').forEach(item => {
    item.addEventListener('click', function (e) {
      e.preventDefault();
      document.querySelectorAll('.bottom-nav .nav-item').forEach(n => n.classList.remove('active'));
      this.classList.add('active');
      const nav = this.dataset.nav;
      if (nav === 'cart') {
        hideHistoryScreen();
        showCartScreen();
        return;
      }
      if (nav === 'favorites') {
        hideCartScreen();
        showFavoritesScreen();
        return;
      }
      if (nav === 'history') {
        showHistoryScreen();
        return;
      }
      // default: home
      showHomeScreen();
    });
  });
})();

function initCaretsForContainer(container) {
  if (!container) return;
  const carets = container.querySelectorAll('.card-head .caret');
  carets.forEach(caret => {
    // remove listeners antigos clonando o nó (idempotente)
    const newCaret = caret.cloneNode(true);
    caret.parentNode.replaceChild(newCaret, caret);

    const orderCard = newCaret.closest('.order-card');
    if (!orderCard) return;
    const cardBody = orderCard.querySelector('.card-body');
    if (!cardBody) return;

    let isCollapsed = cardBody.classList.contains('is-collapsed') || cardBody.style.maxHeight === '0px';
        newCaret.setAttribute('role', 'button');
        newCaret.setAttribute('tabindex', '0');
        newCaret.setAttribute('aria-expanded', String(!isCollapsed));
        if (!isCollapsed) newCaret.classList.add('is-open');

    // acessibilidade / atributos
    newCaret.setAttribute('role', 'button');
    newCaret.setAttribute('tabindex', '0');
    newCaret.setAttribute('aria-expanded', String(!isCollapsed));
    if (!isCollapsed) newCaret.classList.add('is-open');

    // recolher
    function collapse() {
      // set explicit height -> trigger transition -> set to 0
      cardBody.style.maxHeight = cardBody.scrollHeight + 'px';
      requestAnimationFrame(() => {
        cardBody.classList.add('is-collapsed');
        cardBody.style.maxHeight = '0';
      });
      newCaret.classList.remove('is-open');
      newCaret.setAttribute('aria-expanded', 'false');
      isCollapsed = true;
    }

    // expandir
    function expand() {
      cardBody.classList.remove('is-collapsed');
      cardBody.style.maxHeight = '0';
      requestAnimationFrame(() => {
        cardBody.style.maxHeight = cardBody.scrollHeight + 'px';
      });

      // depois da transição remove o max-height inline
      const once = () => {
        cardBody.style.maxHeight = '';
        cardBody.removeEventListener('transitionend', once);
      };
      cardBody.addEventListener('transitionend', once);

      newCaret.classList.add('is-open');
      newCaret.setAttribute('aria-expanded', 'true');
      isCollapsed = false;
    }

    function toggle() { if (isCollapsed) expand(); else collapse(); }

    newCaret.addEventListener('click', (e) => { e.preventDefault(); toggle(); });
    newCaret.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        toggle();
      }
    });
  });
}

/* ---------- show/hide screens ---------- */
const ordersData = {
  "23421": {
    id: "23421",
    date: "12/08/25 16:08",
    items: [
      { title: "Churrasco com Legumes Grelhados", qty: 2, unit: 28.00, img: "/assets/img/thumb-p2.png" },
      { title: "Bolo de Chocolate com Sorvete de Baunilha", qty: 1, unit: 14.00, img: "/assets/img/thumb-p3.png" }
    ],
    deliveryFee: 14.90
  }
  // adicione mais pedidos aqui se precisar
};

/* formata preço em BRL (R$ 1.234,56) */
function fmt(v) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function populateOrder(orderId) {
  const data = ordersData[orderId];
  if (!data) return;

  const headerMeta = document.getElementById('pedido-' + orderId);
  if (!headerMeta) return;
  const orderCard = headerMeta.closest('.order-card');
  if (!orderCard) return;

  const totalValueElem = headerMeta.querySelector('.group:last-child .value');

  let cardBody = orderCard.querySelector('.card-body');
  if (!cardBody) {
    cardBody = document.createElement('div');
    cardBody.className = 'card-body is-collapsed';
    cardBody.id = 'body-' + orderId;
    orderCard.appendChild(cardBody);
  }

  // monta lista de itens
  const itemsWrap = document.createElement('div');
  itemsWrap.className = 'items';
  itemsWrap.setAttribute('aria-label', 'Itens do pedido');

  let subtotal = 0;
  data.items.forEach(it => {
    const lineTotal = it.qty * it.unit;
    subtotal += lineTotal;

    const maskId = 'mask-' + orderId + '-' + Math.random().toString(36).slice(2, 8);

    const item = document.createElement('div');
    item.className = 'item';
    item.setAttribute('role', 'listitem');

    item.innerHTML = `
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
        <mask id="${maskId}" maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
          <circle cx="20" cy="20" r="20" fill="#fff"></circle>
        </mask>
        <g mask="url(#${maskId})">
          <image href="${it.img}" x="0" y="0" width="40" height="40" preserveAspectRatio="xMidYMid slice"></image>
        </g>
      </svg>
      <div class="info">
        <div class="title">${it.title}</div>
        <div class="qty">${it.qty} x <span class="price">${fmt(it.unit)} = ${fmt(lineTotal)}</span></div>
      </div>
    `;
    itemsWrap.appendChild(item);
  });

  // delivery block
  const deliveryDiv = document.createElement('div');
  deliveryDiv.className = 'delivery';
  deliveryDiv.setAttribute('aria-label', 'Taxa de entrega');
  deliveryDiv.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g clip-path="url(#clip0_19_108)">
        <path d="M19 7C19 5.9 18.1 5 17 5H15C14.45 5 14 5.45 14 6C14 6.55 14.45 7 15 7H17V9.65L13.52 14H10V10C10 9.45 9.55 9 9 9H6C3.79 9 2 10.79 2 13V16H4C4 17.66 5.34 19 7 19C8.66 19 10 17.66 10 16H14.48L19 10.35V7ZM7 17C6.45 17 6 16.55 6 16H8C8 16.55 7.55 17 7 17Z" fill="black"/>
        <path d="M9 6H6C5.45 6 5 6.45 5 7C5 7.55 5.45 8 6 8H9C9.55 8 10 7.55 10 7C10 6.45 9.55 6 9 6Z" fill="black"/>
        <path d="M19 13C17.34 13 16 14.34 16 16C16 17.66 17.34 19 19 19C20.66 19 22 17.66 22 16C22 14.34 20.66 13 19 13ZM19 17C18.45 17 18 16.55 18 16C18 15.45 18.45 15 19 15C19.55 15 20 15.45 20 16C20 16.55 19.55 17 19 17Z" fill="black"/>
      </g>
      <defs>
        <clipPath id="clip0_19_108">
          <rect width="24" height="24" fill="white"/>
        </clipPath>
      </defs>
    </svg>
    <div><strong style="color: #000; font-weight: 500;">Taxa de Entrega</strong><div style="margin-left:-26px; color: #000;">${fmt(data.deliveryFee)}</div></div>
  `;

  // resumo de valores
  const resumo = document.createElement('div');
  resumo.className = 'order-summary';
  const total = subtotal + (Number(data.deliveryFee) || 0);
  resumo.innerHTML = `
    <div style="margin-top:12px; display:flex; justify-content:space-between; gap:8px;">
      <div>Subtotal</div>
      <div style="font-weight:700">${fmt(subtotal)}</div>
    </div>
    <div style="display:flex; justify-content:space-between; gap:8px;">
      <div>Entrega</div>
      <div>${fmt(data.deliveryFee)}</div>
    </div>
    <div style="margin-top:6px; display:flex; justify-content:space-between; gap:8px; font-weight:700;">
      <div>Total</div>
      <div>${fmt(total)}</div>
    </div>
  `;

  // limpa e anexa
  cardBody.innerHTML = "";
  cardBody.appendChild(itemsWrap);
  cardBody.appendChild(deliveryDiv);
  cardBody.appendChild(resumo);

  // atualiza total no header, se existir
  if (totalValueElem) totalValueElem.textContent = fmt(total);
}

const oldOrdersData = [
    {
        id: "22167",
        date: "02/08/25 16:25",
        items: [
        { title: "Churrasco com Legumes Grelhados", qty: 2, unit: 28.00, img: "/assets/img/thumb-p2.png" },
        { title: "Bolo de Chocolate com Sorvete de Baunilha", qty: 2, unit: 14.00, img: "/assets/img/thumb-p3.png" },
        { title: "Salada Verde Mediterrânea", qty: 1, unit: 9.00, img: "/assets/img/thumb-p4.png" }
        ],
        deliveryFee: 14.90,
        statusText: "Pedido Confirmado"
    }
    ];

    /* Renderização do card no formato da imagem */
    function renderOldOrder(order) {
    const totalProdutos = order.items.reduce((acc, i) => acc + (i.qty * i.unit), 0);
    const totalGeral = totalProdutos + order.deliveryFee;

    const art = document.createElement("article");
    art.className = "order-card";

    art.innerHTML = `

        <header class="card-head">
        <div class="meta">
            <div class="group">
            <div class="label">Pedido</div>
            <div class="value">#${order.id}</div>
            </div>
            <div class="group">
            <div class="label">Data do Pedido</div>
            <div class="value">${order.date}</div>
            </div>
            <div class="group">
            <div class="label">Total</div>
            <div class="value">R$ ${totalGeral.toFixed(2)}</div>
            </div>
        </div>

        <div class="caret" role="button" tabindex="0" aria-expanded="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M21.01 16.6201C21.5 16.1301 21.5 15.3401 21.01 14.8501L12.7 6.54006C12.31 6.15006 11.68 6.15006 11.29 6.54006L2.98 14.8501C2.49 15.3401 2.49 16.1301 2.98 16.6201C3.47 17.1101 4.26 17.1101 4.75 16.6201L12 9.38006L19.25 16.6301C19.73 17.1101 20.53 17.1101 21.01 16.6201Z" fill="white"/>
                </svg>
        </div>
        </header>

        <div class="card-body is-collapsed">
        <div class="detalhes-pedido">Detalhes do Pedido</div>

        <div class="items">
            ${order.items.map(i => `
            <div class="item">
                <img src="${i.img}" class="thumb">
                <div class="info">
                <div class="title">${i.title}</div>
                <div class="qty">${i.qty} x <span class="price">R$ ${i.unit.toFixed(2)} = R$ ${(i.qty * i.unit).toFixed(2)}</span></div>
                </div>
            </div>
            `).join("")}
        </div>

        <div class="delivery">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g clip-path="url(#clip0_19_108)">
                  <path d="M19 7C19 5.9 18.1 5 17 5H15C14.45 5 14 5.45 14 6C14 6.55 14.45 7 15 7H17V9.65L13.52 14H10V10C10 9.45 9.55 9 9 9H6C3.79 9 2 10.79 2 13V16H4C4 17.66 5.34 19 7 19C8.66 19 10 17.66 10 16H14.48L19 10.35V7ZM7 17C6.45 17 6 16.55 6 16H8C8 16.55 7.55 17 7 17Z" fill="black"/>
                  <path d="M9 6H6C5.45 6 5 6.45 5 7C5 7.55 5.45 8 6 8H9C9.55 8 10 7.55 10 7C10 6.45 9.55 6 9 6Z" fill="black"/>
                  <path d="M19 13C17.34 13 16 14.34 16 16C16 17.66 17.34 19 19 19C20.66 19 22 17.66 22 16C22 14.34 20.66 13 19 13ZM19 17C18.45 17 18 16.55 18 16C18 15.45 18.45 15 19 15C19.55 15 20 15.45 20 16C20 16.55 19.55 17 19 17Z" fill="black"/>
                </g>
                <defs>
                  <clipPath id="clip0_19_108">
                    <rect width="24" height="24" fill="white"/>
                  </clipPath>
                </defs>
              </svg>
            <div>
              <strong style="color:#000; font-weight:500;">Taxa de Entrega</strong>
              <div style="margin-left:-26px; color:#000;">
                  R$ ${order.deliveryFee.toFixed(2)}
              </div>
            </div>

        </div>

        <div style="margin-top:22px; display:flex; justify-content:center;">
            <button class="refazer-btn" style="
            background:#7451DE;
            color:#fff;
            border:none;
            font-size:16px;
            border-radius:8px;
            padding:14px 32px;
            display:flex;
            align-items:center;
            gap:10px;
            cursor:pointer;
            ">
            <svg width="30" height="30" viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
              <g clip-path="url(#clip0_66_471)">
                <path d="M15 2.5C8.1 2.5 2.5 8.1 2.5 15C2.5 21.9 8.1 27.5 15 27.5C21.9 27.5 27.5 21.9 27.5 15C27.5 8.1 21.9 2.5 15 2.5ZM21.25 16.25H16.25V21.25H13.75V16.25H8.75V13.75H13.75V8.75H16.25V13.75H21.25V16.25Z" fill="white"/>
              </g>
              <defs>
                <clipPath id="clip0_66_471">
                  <rect width="30" height="30" fill="white"/>
                </clipPath>
              </defs>
            </svg>
            Refazer pedido
            </button>
        </div>
        </div>
    `;

    return art;
    }

// agora que os cards foram inseridos, inicialize os carets para esses cards
initCaretsForContainer(oldPanel);

function showHistoryScreen() {

  // esconder Home
  const cats = document.querySelector(".categories");
  if (cats) cats.style.display = "none";

  const grid = document.querySelector(".product-grid");
  if (grid) grid.style.display = "none";

  const title = document.querySelector(".page-title"); if (title) title.textContent = "";
  const underline = document.querySelector(".title-underline"); if (underline) underline.style.display = "none";
  const emptyFavMsg = document.getElementById('empty-favorites-msg');
  if (emptyFavMsg) emptyFavMsg.style.display = 'none';

  // mostrar tela
  const historyScreen = document.getElementById("history-screen");
  if (!historyScreen) {
    console.warn('history-screen não encontrado');
    return;
  }
  historyScreen.style.display = "";
  historyScreen.style.margin = "12px 12px 20px";
  historyScreen.style.borderRadius = "14px";

  const tabs2 = document.getElementById("tabs2");
  if (tabs2) tabs2.style.display = "";
  const septab = document.getElementById("septab");
  if (septab) septab.style.display = "";

  const container = historyScreen.querySelector('.history-inner') || historyScreen;
  if (!container) {
    console.warn('history container não encontrado — abortando inicialização das tabs.');
    return;
  }

  // localiza barra de tabs (prioriza a que existe dentro do historyScreen)
  const tabsNav = historyScreen.querySelector('.tabs') || tabs2 || null;
  if (!tabsNav) {
    console.warn('Elemento .tabs não encontrado dentro de #history-screen — verifique seu HTML.');
    return;
  }

  // painéis (podem já existir ou serão criados)
  let pendingPanel = container.querySelector('#panel-pending');
  let oldPanel = container.querySelector('#panel-old');

  if (!pendingPanel) {
    pendingPanel = document.createElement('div');
    pendingPanel.id = 'panel-pending';
    pendingPanel.className = 'tab-panel';
    pendingPanel.setAttribute('role', 'tabpanel');
    pendingPanel.setAttribute('aria-labelledby', 'tab-pending');

    // mover apenas .order-card que já estiverem DENTRO do historyScreen/container
    const existingCards = Array.from(container.querySelectorAll('.order-card'));
    existingCards.forEach(c => pendingPanel.appendChild(c));

    // inserir no container (mantendo a estrutura mobile)
    container.insertBefore(pendingPanel, container.firstChild);
  }

  if (!oldPanel) {
    oldPanel = document.createElement('div');
    oldPanel.id = 'panel-old';
    oldPanel.className = 'tab-panel';
    oldPanel.setAttribute('role', 'tabpanel');
    oldPanel.setAttribute('aria-labelledby', 'tab-old');
    oldPanel.setAttribute('aria-hidden', 'true');
    oldPanel.style.display = 'none';
    pendingPanel.after(oldPanel);
    oldOrdersData.forEach(order => {
      const art = renderOldOrder(order);
      oldPanel.appendChild(art);
      if (typeof populateOrderFn === 'function') populateOrderFn(order.id);
    });
  }

  populateOrder('23421');

// init carets for newly created oldPanel content
  initCaretsForContainer(oldPanel);

  // ---------- Aqui: após panels existirem, inicialize os carets ----------
  // (evita chamar com pendingPanel/oldPanel undefined)
  if (typeof initCaretsForContainer === 'function') {
    try {
      initCaretsForContainer(pendingPanel);
      initCaretsForContainer(oldPanel);
    } catch (err) {
      console.warn('Erro ao inicializar carets:', err);
    }
  }

  // wire up tabs (buttons)
  const tabButtons = Array.from(tabsNav.querySelectorAll('.tab'));
  const tabMap = {
    'Pedidos Pendentes': { btn: null, panel: pendingPanel },
    'Pedidos Antigos': { btn: null, panel: oldPanel }
  };

  tabButtons.forEach((btn, idx) => {
    const text = btn.textContent.trim();
    if (tabMap[text]) tabMap[text].btn = btn;

    // ensure aria attributes / ids
    const id = btn.id || (idx === 0 ? 'tab-pending' : 'tab-old');
    btn.id = id;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', idx === 0 ? 'panel-pending' : 'panel-old');
    // keyboard support
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        // find next/prev
        const currentIdx = tabButtons.indexOf(document.activeElement);
        const nextIdx = e.key === 'ArrowRight' ? (currentIdx + 1) % tabButtons.length : (currentIdx - 1 + tabButtons.length) % tabButtons.length;
        tabButtons[nextIdx].focus();
      }
    });
  });

  // tab activation helper
  function activateTab(targetBtn) {
    tabButtons.forEach(btn => {
      const isActive = btn === targetBtn;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    // show/hide panels accordingly
    Object.values(tabMap).forEach(({ btn, panel }) => {
      if (!btn || !panel) return;
      const show = btn === targetBtn;
      panel.setAttribute('aria-hidden', String(!show));
      panel.style.display = show ? '' : 'none';
    });
  }

  // initial state: keep whichever .tab has .active in markup (fallback to first)
  const initial = tabButtons.find(b => b.classList.contains('active')) || tabButtons[0];
  if (initial) activateTab(initial);

  // click handlers
  tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      activateTab(btn);
    });
  });

  

  // ---------- Se você renderiza pedidos antigos dinamicamente ----------
  // Se você tem função que renderiza/insere artigos em oldPanel, chame initCaretsForContainer(oldPanel)
  // novamenete logo após inserir esses artigos. Exemplo:
  // renderOldOrdersInto(oldPanel);
  // initCaretsForContainer(oldPanel);

  // esconder bottom nav se quiser igual carrinho
  // bottomNav.style.display = "none";
}



function showHomeScreen() {
  const emptyFavMsg = document.getElementById('empty-favorites-msg');
  if (emptyFavMsg) emptyFavMsg.style.display = 'none';
  // ensure cart hidden (fix for the mixed-screen bug)
  hideCartScreen();
  hideHistoryScreen();
  document.querySelectorAll('.bottom-nav .nav-item').forEach(n => n.classList.remove('active'));
  const homeBtn = document.querySelector('.bottom-nav .nav-item[data-nav="home"]');
  if (homeBtn) homeBtn.classList.add('active');
  const title = document.querySelector(".page-title"); if (title) title.textContent = "";
  const underline = document.querySelector(".title-underline"); if (underline) underline.style.display = "none";
  const cats = document.querySelector(".categories"); if (cats) cats.style.display = "";
  document.querySelectorAll(".product-link").forEach(link => { link.style.display = ""; });
  window.scrollTo({top:0,behavior:'smooth'});
}

/* ---------- Cart footer button (explicit binding) ---------- */
const cartNavBtn = document.querySelector('.bottom-nav .nav-item.cart');
if(cartNavBtn){
  cartNavBtn.addEventListener('click', function(e){
    e.preventDefault();
    showCartScreen();
  });
}

document.addEventListener("click", function(e){
    if (e.target.closest("#history-back")) {
        document.getElementById("history-screen").style.display = "none";
        showHomeScreen();
    }
});

/* ---------- Cart header back button ---------- */
// handler para o botão de voltar do cabeçalho do carrinho
document.addEventListener('click', function(e){
  if (e.target && (e.target.id === 'cart-back' || (e.target.closest && e.target.closest('#cart-back')))) {
    e.preventDefault();

    try {
      // Garantir que a tela do carrinho seja fechada e mostrar a Home (lista de produtos)
      // showHomeScreen() já chama hideCartScreen() internamente, então usar showHomeScreen() é suficiente.
      if (typeof showHomeScreen === 'function') {
        showHomeScreen();
      } else {
        // fallback seguro: esconder a tela de carrinho e forçar home visual
        try { hideCartScreen(); } catch (err) {}
        const title = document.querySelector(".page-title"); if (title) title.textContent = "";
        const underline = document.querySelector(".title-underline"); if (underline) underline.style.display = "none";
        const cats = document.querySelector(".categories"); if (cats) cats.style.display = "";
        document.querySelectorAll(".product-link").forEach(link => link.style.display = "");
        // atualizar nav visual
        document.querySelectorAll('.bottom-nav .nav-item').forEach(n => n.classList.remove('active'));
        const homeBtn = document.querySelector('.bottom-nav .nav-item[data-nav="home"]');
        if (homeBtn) homeBtn.classList.add('active');
      }

      // garantir foco / scroll no topo para melhor UX
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.warn('Erro ao processar cart-back:', err);
    }
  }
});

/* ---------- Checkout (toast em tela) ---------- */
function ensureToastElement() {
  let t = document.getElementById('checkout-toast');
  if (t) return t;
  t = document.createElement('div');
  t.id = 'checkout-toast';
  t.className = 'checkout-toast';
  t.innerHTML = `
    <div class="toast-icon" aria-hidden="true">
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="28" height="28" rx="6" fill="url(#gradientToastIcon)"/>
        <path d="M11.5 17.4751L8.60833 14.5834C8.28333 14.2584 7.75833 14.2584 7.43333 14.5834C7.10833 14.9084 7.10833 15.4334 7.43333 15.7584L10.9167 19.2418C11.2417 19.5668 11.7667 19.5668 12.0917 19.2418L20.9083 10.4251C21.2333 10.1001 21.2333 9.5751 20.9083 9.2501C20.5833 8.9251 20.0583 8.9251 19.7333 9.2501L11.5 17.4751Z" fill="white"/>
        <defs>
          <linearGradient id="gradientToastIcon" x1="14" y1="0" x2="14" y2="28" gradientUnits="userSpaceOnUse">
            <stop stop-color="#51CC99"/>
            <stop offset="1" stop-color="#48BBC8"/>
          </linearGradient>
        </defs>
      </svg>
    </div>

    <div class="toast-body">
      <div class="toast-title"></div>
      <div class="toast-text">
        <p class="line1"></p>
        <p class="line2"></p>
      </div>
    </div>
    <button class="toast-close" aria-label="Fechar">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g clip-path="url(#clip0_16_102)">
          <path d="M18.3 5.70997C17.91 5.31997 17.28 5.31997 16.89 5.70997L12 10.59L7.10997 5.69997C6.71997 5.30997 6.08997 5.30997 5.69997 5.69997C5.30997 6.08997 5.30997 6.71997 5.69997 7.10997L10.59 12L5.69997 16.89C5.30997 17.28 5.30997 17.91 5.69997 18.3C6.08997 18.69 6.71997 18.69 7.10997 18.3L12 13.41L16.89 18.3C17.28 18.69 17.91 18.69 18.3 18.3C18.69 17.91 18.69 17.28 18.3 16.89L13.41 12L18.3 7.10997C18.68 6.72997 18.68 6.08997 18.3 5.70997Z" fill="#A8DACE"/>
        </g>
        <defs>
          <clipPath id="clip0_16_102">
            <rect width="24" height="24" fill="white"/>
          </clipPath>
        </defs>
      </svg>

    </button>
  `;
  document.body.appendChild(t);

  // fechar ao clicar no X
  t.querySelector('.toast-close').addEventListener('click', () => {
    hideToast();
  });

  // fechar ao clicar fora (opcional): clique fecha
  t.addEventListener('click', (ev) => {
    // se clicar no próprio container fora dos filhos, fecha
    if (ev.target === t) hideToast();
  });

  return t;
}

let toastTimeoutHandle = null;
function showToast({ title = '', text = '', type = 'info', duration = 5000 } = {}) {
  const t = ensureToastElement();

  t.classList.remove('toast-error');
  if (type === 'error') t.classList.add('toast-error');

  t.querySelector('.toast-title').textContent = title;

  const cleanText = text.trimStart();
  t.querySelector('.toast-text').textContent = cleanText;

  t.style.display = 'flex';

  if (toastTimeoutHandle) clearTimeout(toastTimeoutHandle);
  if (duration > 0) {
    toastTimeoutHandle = setTimeout(() => hideToast(), duration);
  }
}

function hideToast() {
  const t = document.getElementById('checkout-toast');
  if (!t) return;
  t.style.display = 'none';
  if (toastTimeoutHandle) {
    clearTimeout(toastTimeoutHandle);
    toastTimeoutHandle = null;
  }
}

// atualiza ícone do card e/ou lista de favoritos quando detail muda
window.addEventListener('favorites:changed', function (ev) {
  try {
    const d = ev && ev.detail ? ev.detail : {};
    const productId = d.productId;
    const isFav = !!d.isFav;
    if (!productId) return;

    // atualiza o ícone dentro do card na index (se existir)
    const link = document.querySelector('.product-link[data-product-id="' + productId + '"]');
    if (link) {
      const img = link.querySelector('.favorite-btn .fav-icon');
      if (img) {
        img.src = isFav ? FAV_ON : FAV_OFF;
        img.dataset.fav = isFav ? '1' : '0';
      }
    }

    // se estivermos com a tela de Favoritos aberta, reaplica o filtro
    const cats = document.querySelector('.categories');
    const showingFavs = cats && getComputedStyle(cats).display === 'none';
    if (showingFavs) {
      // re-executa a função que mostra favoritos (usa a implementação atual do script)
      try { showFavoritesScreen(); } catch(err) {}
    }
  } catch (e) { /* fail silently */ }
});

window.addEventListener('pageshow', () => {
  // reaplica favs visuais (recria os botões se necessário)
  try {
    // se as buttons já foram injetadas no DOM, apenas reaplica o estado lendo localStorage
    const favs = readFavorites();
    document.querySelectorAll('.product-link').forEach(link => {
      const id = link.dataset.productId;
      const img = link.querySelector('.favorite-btn .fav-icon');
      if (img) {
        const isFav = !!favs[id];
        img.src = isFav ? FAV_ON : FAV_OFF;
        img.dataset.fav = isFav ? '1' : '0';
      }
    });
  } catch(e){}
});

/* ---------- Init ---------- */
updateFooterBadge();
// ensure home visible on load
document.addEventListener('DOMContentLoaded', () => {
  showHomeScreen();
  updateFooterBadge();
});

// Garantir que também verifique quando a página é mostrada (back/forward navigation)
window.addEventListener('pageshow', function(event) {
  try {
    if (localStorage.getItem('open_cart') === '1') {
      localStorage.removeItem('open_cart');
      setTimeout(() => {
        if (typeof showCartScreen === 'function') {
          showCartScreen();
        }
      }, 50);
    }
  } catch (e) {
    console.warn('Erro no pageshow:', e);
  }
});

function showFavoritesScreen() {
  // Ensure cart is hidden so screens don't overlap
  try { hideCartScreen(); } catch (e) {}
  // Update title/underline
  const title = document.querySelector(".page-title"); if (title) title.textContent = "Favoritos";
  const underline = document.querySelector(".title-underline"); if (underline) underline.style.display = "block";
  // Hide category strip (we show only favorites)
  const cats = document.querySelector(".categories"); if (cats) cats.style.display = "none";
  const tabs2 = document.getElementById('tabs2'); if (tabs2) tabs2.style.display = 'none';
  const septab = document.getElementById('septab'); if (septab) septab.style.display = 'none';
  // Show only favorite product links
  const favs = readFavorites();
  document.querySelectorAll(".product-link").forEach(link => {
    const id = link.dataset.productId;
    const isFav = !!(id && favs[id]);
    link.style.display = isFav ? "" : "none";
  });
  // Update footer active state
  document.querySelectorAll('.bottom-nav .nav-item').forEach(n=>n.classList.remove('active'));
  const favBtn = document.querySelector('.bottom-nav .nav-item[data-nav="favorites"]');
  if(favBtn) favBtn.classList.add('active');
  // Scroll to top for better UX
  window.scrollTo({top:0, behavior: 'smooth'});

    // ---- Feedback de "nenhum favorito" ----
  const grid = document.querySelector("section.product-grid");
  let emptyFavMsg = document.getElementById("empty-favorites-msg");

  // criar o elemento apenas 1x
  if (!emptyFavMsg) {
      emptyFavMsg = document.createElement("div");
      emptyFavMsg.id = "empty-favorites-msg";
      emptyFavMsg.textContent = "Você ainda não salvou nenhum item nos favoritos.";
      emptyFavMsg.style.textAlign = "center";
      emptyFavMsg.style.marginTop = "40px";
      emptyFavMsg.style.fontSize = "16px";
      emptyFavMsg.style.fontWeight = "500";
      emptyFavMsg.style.color = "#666";
      emptyFavMsg.style.padding = "18px 12px";
      emptyFavMsg.style.background = "transparent";
      emptyFavMsg.style.borderRadius = "10px";
      emptyFavMsg.style.display = "none";
      // inserir antes do grid (caso não exista, insere no main)
      if (grid) grid.parentNode.insertBefore(emptyFavMsg, grid);
      else {
        const main = document.querySelector('main') || document.body;
        main.insertBefore(emptyFavMsg, main.firstChild);
      }
  }

  // verificar se há algum favorito visível na tela (após o filtro)
  const anyVisible = Array.from(document.querySelectorAll(".product-link"))
    .some(a => a.style.display !== "none");

  emptyFavMsg.style.display = anyVisible ? "none" : "block";
}

function writeOrders(arr) {
  try { localStorage.setItem('myapp_orders_v1', JSON.stringify(arr)); } catch(e){}
}

if (!localStorage.getItem('myapp_orders_v1_demo')) {
  const demo = [
    {
      id: 'ord-23422',
      date: '12/08/25 16:23',
      total: '107,90',
      status: 'Confirmado',
      items: [
        { title: 'Churrasco com Legumes Grelhados', qty: 2, unit: '28,00', image: 'assets/icons/prato-churrasco.svg' },
        { title: 'Bolo de Chocolate com Sorvete de Baunilha', qty: 2, unit: '14,00', image: 'assets/icons/prato-sorvete.svg' }
      ]
    },
    {
      id: 'ord-23423',
      date: '12/08/25 16:08',
      total: '122,00',
      status: 'Saiu para Entrega',
      items: [
        { title: 'Salada Verde Mediterrânea', qty: 1, unit: '18,00', image: 'assets/icons/prato-salada.svg' }
      ]
    }
  ];
  writeOrders(demo);
  localStorage.setItem('myapp_orders_v1_demo', '1');
}

function renderOrders(){
  const list = document.getElementById('orders-list');
  const empty = document.getElementById('orders-empty');
  if (!list) return;
  const orders = readOrders();
  list.innerHTML = '';
  if (!orders || orders.length === 0) {
    if (empty) empty.style.display = '';
    return;
  } else {
    if (empty) empty.style.display = 'none';
  }

  orders.forEach(ord => {
    const card = document.createElement('div');
    card.className = 'order-card';

    // header resumo (status / id / total / chevron)
    const header = document.createElement('div');
    header.className = 'order-summary';
    header.innerHTML = `
      <div class="order-meta">
        <div style="font-weight:700;">Pedido</div>
        <div style="margin-left:8px;color:#666;">#${ord.id.replace(/^ord-?/,'')}</div>
      </div>

      <div style="text-align:right;">
        <div style="font-size:0.9rem;color:#666;">${ord.date}</div>
        <div style="font-weight:700;font-size:1rem;">R$ ${ord.total}</div>
      </div>
    `;

    // status em destaque (abaixo do header, alinhado a esquerda)
    const statusRow = document.createElement('div');
    statusRow.style.display = 'flex';
    statusRow.style.justifyContent = 'space-between';
    statusRow.style.alignItems = 'center';
    statusRow.style.marginTop = '8px';

    const left = document.createElement('div');
    left.className = 'order-meta';
    const statusBadge = document.createElement('div');
    statusBadge.className = 'order-status';
    statusBadge.textContent = ord.status || 'Pendente';
    left.appendChild(statusBadge);

    const chevron = document.createElement('div');
    chevron.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" style="transform:rotate(-90deg)"><path d="M9 18l6-6-6-6" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    statusRow.appendChild(left);
    statusRow.appendChild(chevron);

    // items list (simples)
    const itemsWrap = document.createElement('div');
    itemsWrap.className = 'order-items';
    ord.items.forEach(it => {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <img src="${it.image || 'img/default.png'}" alt="${it.title}">
        <div style="flex:1">
          <div style="font-weight:600">${it.title}</div>
          <div style="color:#666;font-size:13px">${it.qty} x R$ ${it.unit} = R$ ${(Number(it.qty) * Number(String(it.unit).replace(',','.'))).toFixed(2).replace('.',',')}</div>
        </div>
        <div style="font-weight:700">R$ ${(Number(it.qty) * Number(String(it.unit).replace(',','.'))).toFixed(2).replace('.',',')}</div>
      `;
      itemsWrap.appendChild(row);
    });

    card.appendChild(header);
    card.appendChild(statusRow);
    card.appendChild(itemsWrap);

    // permitir expandir / colapsar (opcional)
    let expanded = false;
    card.addEventListener('click', function(e){
      expanded = !expanded;
      if (expanded) {
        itemsWrap.style.display = '';
      } else {
        itemsWrap.style.display = 'none';
      }
    });
    // por padrão escondemos items (se quiser mostrar, remova)
    itemsWrap.style.display = 'none';

    list.appendChild(card);
  });
}

// back button para fechar a tela de pedidos (comportamento igual cart-back)
document.addEventListener('click', function(e){
  if (e.target && (e.target.id === 'orders-back' || (e.target.closest && e.target.closest('#orders-back')))) {
    e.preventDefault();
    // reexibir home
    try { showHomeScreen(); } catch(e) { hideCartScreen(); }
  }
});
