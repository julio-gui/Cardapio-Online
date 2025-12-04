(function () {

    function fmtBRL(text) { return text; }

    // ler produto salvo
    const raw = localStorage.getItem('selected_product');
    if (!raw) {
        console.warn('Nenhum produto selecionado. Mantendo tela vazia.');
        return;
    }
    const p = JSON.parse(raw);

    // === Botão de voltar inteligente ===
    const backButton = document.querySelector('.fa-arrow-left').closest('a');
    if (backButton) {
        // Remover href para evitar comportamento padrão
        backButton.removeAttribute('href');
        backButton.addEventListener('click', function(e) {
            e.preventDefault();
            
            let shouldGoToCart = false;
            
            try {
                if (p && p.openedFromCart) {
                    shouldGoToCart = true;
                }
            } catch (err) {
                console.warn('Erro ao verificar origem do produto:', err);
            }
            
            if (shouldGoToCart) {
                // Limpar a flag
                try {
                    const selRaw = localStorage.getItem('selected_product');
                    if (selRaw) {
                        const selObj = JSON.parse(selRaw);
                        delete selObj.openedFromCart;
                        localStorage.setItem('selected_product', JSON.stringify(selObj));
                    }
                } catch(e) {}
                
                // Redirecionar para index com flag para abrir carrinho
                localStorage.setItem('open_cart', '1');
                window.location.href = '/index.html';
            } else {
                // Comportamento normal
                window.location.href = '/index.html';
            }
        });
    }

    // - preencher imagem
    const imgEl = document.querySelector('.detail-product-image');
    if (imgEl && p.image) imgEl.src = p.image;

    // - título
    const h1 = document.querySelector('.detail-content h1');
    if (h1) h1.textContent = p.title || '';

    // - tags: tempo e rating
    const tagTime = document.querySelector('.info-tags .tag:nth-child(1) span');
    const tagRating = document.querySelector('.info-tags .tag:nth-child(2) span');
    if (tagTime) tagTime.textContent = p.prepTime || '';
    if (tagRating) tagRating.textContent = p.rating || '';

    // - preço
    const priceEl = document.querySelector('.detail-price');
    if (priceEl) {
        const rawPrice = (p.price || 'R$ 0,00').toString().trim();
        const valueOnly = rawPrice.replace(/^R\$\s*/i, '');
        priceEl.innerHTML = 'R$ <span class="price-value">' + valueOnly + '</span>';
    }

    // Pegando referência ao HTML
    const descP = document.querySelector('.description-section p');
    const ingList = document.querySelector('.ingredients-section ul');

    // Produto salvo
    const productTitle = p?.title?.trim();

    // ⭐ Regra especial: NÃO sobrescrever se for o Churrasco
    const isChurrasco = productTitle === "Churrasco com Legumes Grelhados";

    // ================================
    //  DESCRIÇÃO
    // ================================
    if (!isChurrasco) {
    if (p && typeof p.description === "string" && p.description.trim().length) {
        descP.textContent = p.description.trim();
    } else {
        descP.textContent = "Descrição não disponível.";
    }
    }
    // (se for churrasco → deixa o que está no HTML)

    // ================================
    //  INGREDIENTES
    // ================================
    if (!isChurrasco) {
    ingList.innerHTML = ""; // limpa sempre para não sobrar lixo

    if (Array.isArray(p.ingredients) && p.ingredients.length) {
        p.ingredients.forEach(item => {
        const li = document.createElement("li");
        li.textContent = item;
        ingList.appendChild(li);
        });
    } else {
        ingList.innerHTML = "<li>Ingredientes não especificados.</li>";
    }
    }
    // (se for churrasco → mantém os ingredientes do HTML)


    // === quantidade / total ===
    const qtyNumber = document.querySelector('.quantity-number');
    const btns = document.querySelectorAll('.quantity-btn');
    const totalPriceEl = document.querySelector('.total-price');

    function parseBRLToNumber(str) {
        if (!str) return 0;
        const only = String(str).replace(/\s/g,'').replace(/R\$?/g,'').replace(/\./g,'').replace(',','.');
        const v = parseFloat(only);
        return isNaN(v) ? 0 : v;
    }
    const unitValue = parseBRLToNumber(p.price);

    // estado inicial
    let qty = Number(qtyNumber ? qtyNumber.textContent : 1) || 1;
    if (qtyNumber) qtyNumber.textContent = qty;

    function updateTotalUI() {
        const total = (unitValue * qty);
        if (totalPriceEl) totalPriceEl.textContent = 'R$ ' + total.toFixed(2).replace('.', ',');
    }
    updateTotalUI();

    // handlers + / -
    if (btns && btns.length === 2) {
        btns[0].addEventListener('click', () => {
        if (qty > 1) qty--;
        if (qtyNumber) qtyNumber.textContent = qty;
        updateTotalUI();
        });
        btns[1].addEventListener('click', () => {
        qty++;
        if (qtyNumber) qtyNumber.textContent = qty;
        updateTotalUI();
        });
    }

    // === adicionar ao carrinho ===
    const CART_KEY = 'myapp_cart_v1';
    function readCart() {
        try {
        const raw = localStorage.getItem(CART_KEY);
        return raw ? JSON.parse(raw) : [];
        } catch (e) { return []; }
    }
    function writeCart(arr) {
        localStorage.setItem(CART_KEY, JSON.stringify(arr));
    }

    const addBtn = document.querySelector('.add-to-cart-btn');
    if (addBtn) {

        // limpar listeners/estado prévio para evitar handlers duplicados
        addBtn.onclick = null;
        addBtn.disabled = false;

        // se veio do carrinho, colocamos o botão em modo REMOVER
        if (p && p.openedFromCart) {
            addBtn.classList.add('from-cart');
            addBtn.innerHTML = `
                <svg width="24" height="24" viewBox="0 0 30 30" fill="none"
                    xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
                    <g clip-path="url(#clip0_2_484)">
                        <path d="M7.5 23.75C7.5 25.125 8.625 26.25 10 26.25H20C21.375 26.25 22.5 25.125 22.5 23.75V11.25C22.5 9.875 21.375 8.75 20 8.75H10C8.625 8.75 7.5 9.875 7.5 11.25V23.75ZM22.5 5H19.375L18.4875 4.1125C18.2625 3.8875 17.9375 3.75 17.6125 3.75H12.3875C12.0625 3.75 11.7375 3.8875 11.5125 4.1125L10.625 5H7.5C6.8125 5 6.25 5.5625 6.25 6.25C6.25 6.9375 6.8125 7.5 7.5 7.5H22.5C23.1875 7.5 23.75 6.9375 23.75 6.25C23.75 5.5625 23.1875 5 22.5 5Z" fill="#EB0E0E"/>
                    </g>
                    <defs><clipPath id="clip0_2_484"><rect width="30" height="30" fill="white"/></clipPath></defs>
                </svg>
                Remover do carrinho
            `;

            // click handler para REMOVER do carrinho
            addBtn.addEventListener('click', function onRemoveClicked(e) {
                e.preventDefault();
                addBtn.disabled = true;

                try {
                    const cart = readCart();
                    const idx = cart.findIndex(it => String(it.id) === String(p.id));
                    if (idx !== -1) {
                        cart.splice(idx, 1);
                        writeCart(cart);
                    }
                    localStorage.setItem('open_cart', '1');

                } catch (err) {
                    console.error('Erro ao remover do carrinho', err);
                }

                addBtn.innerHTML = 'Removido ✓';
                addBtn.style.backgroundColor = '#FFFFFF';
                addBtn.style.color = '#EB0E0E';
                addBtn.style.border = '2px solid #EB0E0E';

                // Limpar flag openedFromCart
                try {
                    const selRaw = localStorage.getItem('selected_product');
                    if (selRaw) {
                        const selObj = JSON.parse(selRaw);
                        delete selObj.openedFromCart;
                        localStorage.setItem('selected_product', JSON.stringify(selObj));
                    }
                } catch(e){ }

                setTimeout(() => { 
                    localStorage.setItem('open_cart', '1');
                    window.location.href = '/index.html'; 
                }, 500);
            });

            return;
        }

        // ---------- modo NORMAL: adicionar ao carrinho ----------
        addBtn.classList.remove('from-cart');
        addBtn.innerHTML = `
            <img src="/assets/icons/add.svg">
            Adicionar ao carrinho
        `;

        addBtn.addEventListener('click', () => {
            const cart = readCart();
            const existing = cart.find(it => String(it.id) === String(p.id));
            if (existing) existing.qty = (existing.qty||0) + qty;
            else cart.push({ id: p.id, title: p.title, price: unitValue, qty: qty, image: p.image });
            writeCart(cart);

            // limpar flag openedFromCart se por acaso estava lá
            try {
                const selRaw = localStorage.getItem('selected_product');
                if (selRaw) {
                    const selObj = JSON.parse(selRaw);
                    delete selObj.openedFromCart;
                    localStorage.setItem('selected_product', JSON.stringify(selObj));
                }
            } catch(e){}

            localStorage.setItem('open_cart', '1');

            // feedback visual
            addBtn.innerHTML = `
                Adicionado ✓
            `;
            addBtn.disabled = true;
            addBtn.style.backgroundColor = '#51CC99';
            addBtn.style.color = '#fff';
            addBtn.style.border = 'none';

            setTimeout(() => { window.location.href = '/index.html'; }, 800);
        });
    }

})();

// ===== Favoritar / desfavoritar =====
(function setupFavoriteToggle() {
    const FAV_KEY = 'myapp_favorites_v1';

    function readFavs() {
        try { return JSON.parse(localStorage.getItem(FAV_KEY)) || {}; }
        catch (e) { return {}; }
    }
    function writeFavs(obj) {
        localStorage.setItem(FAV_KEY, JSON.stringify(obj));
    }

    const favImg = document.querySelector('.fav-icon');
    const selectedRaw = localStorage.getItem('selected_product');
    let productId = 'selected_product';
    try {
        const sel = selectedRaw ? JSON.parse(selectedRaw) : null;
        if (sel && sel.id) productId = sel.id;
        } catch(e) {
            productId = 'selected_product';
        }

    if (!favImg) return;

    // inicializa estado visual a partir do localStorage
    const favs = readFavs();
    const isFav = !!favs[productId];
    favImg.dataset.fav = isFav ? '1' : '0';
    if (isFav) favImg.classList.add('is-fav'), favImg.src = '/assets/icons/favorited.svg';
    else favImg.classList.remove('is-fav'), favImg.src = '/assets/icons/favorites.svg';

    // handler de clique: alterna estado, altera src e persiste
    favImg.addEventListener('click', function (ev) {
        ev.preventDefault && ev.preventDefault();
        const current = favImg.dataset.fav === '1';
        const newState = !current;

        // toggle visual
        if (newState) {
        favImg.dataset.fav = '1';
        favImg.classList.add('is-fav');
        favImg.src = '/assets/icons/favorited.svg';
        } else {
        favImg.dataset.fav = '0';
        favImg.classList.remove('is-fav');
        favImg.src = '/assets/icons/favorites.svg';
        }

        // persistir
        const f = readFavs();
        if (newState) f[productId] = true;
        else delete f[productId];
        writeFavs(f);

        try {
        window.dispatchEvent(new CustomEvent('favorites:changed', { detail: { productId, isFav: newState } }));
        } catch(e) {}
    });
})();