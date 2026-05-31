// AgroBudget Kerala - Core Application Logic

// Application State
let state = {
    totalBudget: 2000,
    remainingBudget: 2000,
    tripsCount: 0,
    tripsHistory: [], // Array of { date: string, spent: number }
    cart: [], // Array of { id, commodity, variety, grade, market, district, basePrice, pricePerKg, quantity, isFruit }
    mandiData: [],
    retailMarkup: 35, // default percentage
    currentTab: 'tab-assistance',
    purchasedIngredients: [], // Log of ingredients bought in the last trip
    theme: 'dark-theme'
};

// DOM Elements
const elements = {
    themeToggle: document.getElementById('theme-toggle'),
    markupSlider: document.getElementById('markup-slider'),
    markupVal: document.getElementById('markup-val'),
    budgetInput: document.getElementById('budget-input'),
    remainingBudget: document.getElementById('remaining-budget'),
    budgetProgressBar: document.getElementById('budget-progress-bar'),
    tripsCount: document.getElementById('trips-count'),
    spendingScore: document.getElementById('spending-score'),
    spendingScoreDesc: document.getElementById('spending-score-desc'),
    scoreIconContainer: document.getElementById('score-icon-container'),
    
    // Tab Elements
    tabButtons: document.querySelectorAll('.tab-btn'),
    tabPanels: document.querySelectorAll('.tab-panel'),
    cartBadgeCount: document.getElementById('cart-badge-count'),
    
    // Tab 1 (Budget Assistant)
    assistDistrict: document.getElementById('assist-district'),
    assistBudget: document.getElementById('assist-budget'),
    assistPreference: document.getElementById('assist-preference'),
    generateBasketBtn: document.getElementById('generate-basket-btn'),
    basketResultSection: document.getElementById('basket-result-section'),
    basketCost: document.getElementById('basket-cost'),
    basketWeight: document.getElementById('basket-weight'),
    basketItemsCount: document.getElementById('basket-items-count'),
    basketLeftover: document.getElementById('basket-leftover'),
    addBasketToCartBtn: document.getElementById('add-basket-to-cart-btn'),
    basketItemsGrid: document.getElementById('basket-items-grid'),
    
    // Tab 2 (Dashboard & Predictor)
    finderDistrict: document.getElementById('finder-district'),
    finderMarket: document.getElementById('finder-market'),
    finderCommodity: document.getElementById('finder-commodity'),
    finderResultReceipt: document.getElementById('finder-result-receipt'),
    rDistrict: document.getElementById('r-district'),
    rMarket: document.getElementById('r-market'),
    rCommodity: document.getElementById('r-commodity'),
    rVarietyGrade: document.getElementById('r-variety-grade'),
    rWholesale: document.getElementById('r-wholesale'),
    rWholesaleKg: document.getElementById('r-wholesale-kg'),
    rRetail: document.getElementById('r-retail'),
    receiptAddCartBtn: document.getElementById('receipt-add-cart-btn'),
    
    // Prediction Elements
    predictDistrict: document.getElementById('predict-district'),
    predictCommodity: document.getElementById('predict-commodity'),
    runPredictionBtn: document.getElementById('run-prediction-btn'),
    predictionDisplaySection: document.getElementById('prediction-display-section'),
    pDirectionBadge: document.getElementById('p-direction-badge'),
    pChangeVal: document.getElementById('p-change-val'),
    pSummaryText: document.getElementById('p-summary-text'),

    // Dashboard Items
    dashboardSearch: document.getElementById('dashboard-search'),
    dashboardFilterDistrict: document.getElementById('dashboard-filter-district'),
    dashboardItemsGrid: document.getElementById('dashboard-items-grid'),
    
    // Tab 3 (Cart)
    cartItemsList: document.getElementById('cart-items-list'),
    summaryTotalItems: document.getElementById('summary-total-items'),
    summaryTotalWeight: document.getElementById('summary-total-weight'),
    summaryWholesaleTotal: document.getElementById('summary-wholesale-total'),
    summaryMarkupPercent: document.getElementById('summary-markup-percent'),
    summaryMarkupAmount: document.getElementById('summary-markup-amount'),
    summaryRetailTotal: document.getElementById('summary-retail-total'),
    cartBudgetAlert: document.getElementById('cart-budget-alert'),
    checkoutCartBtn: document.getElementById('checkout-cart-btn'),
    
    // Tab 4 (Tracker & Suggestions)
    smartSavingsTips: document.getElementById('smart-savings-tips'),
    
    // Chatbot Elements
    chatLauncher: document.getElementById('chat-launcher'),
    chatNotifBadge: document.getElementById('chat-notif-badge'),
    chatDrawer: document.getElementById('chat-drawer'),
    chatClose: document.getElementById('chat-close'),
    chatHistoryLog: document.getElementById('chat-history-log'),
    chatInputText: document.getElementById('chat-input-text'),
    chatSendBtn: document.getElementById('chat-send-btn'),
    quickActionChips: document.getElementById('quick-action-chips')
};

// Global Chart Instances for Destruction on Redraw
let predictionChartInstance = null;
let budgetUtilChartInstance = null;
let categoryChartInstance = null;
let tripHistoryChartInstance = null;

// Fruit Keywords for categorization
const FRUIT_KEYWORDS = ["apple", "banana", "pineapple", "mango", "orange", "papaya", "pomegranate", "watermelon", "grapes", "guava", "lime", "lemon"];

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    loadLocalStorage();
    initTheme();
    initEventListeners();
    fetchPrices();
});

// Load state from local storage
function loadLocalStorage() {
    const savedState = localStorage.getItem('agrobudget_state');
    if (savedState) {
        try {
            const parsed = JSON.parse(savedState);
            state.totalBudget = parseFloat(parsed.totalBudget) || 2000;
            state.remainingBudget = parseFloat(parsed.remainingBudget) || 2000;
            state.tripsCount = parsed.tripsCount || 0;
            state.tripsHistory = parsed.tripsHistory || [];
            state.retailMarkup = parsed.retailMarkup || 35;
            state.cart = parsed.cart || [];
            
            // Sync values to UI
            elements.budgetInput.value = state.totalBudget;
            elements.markupSlider.value = state.retailMarkup;
            elements.markupVal.textContent = state.retailMarkup + '%';
        } catch (e) {
            console.error("Error loading local storage state", e);
        }
    }
    updateKPIs();
}

// Save state to local storage
function saveLocalStorage() {
    localStorage.setItem('agrobudget_state', JSON.stringify({
        totalBudget: state.totalBudget,
        remainingBudget: state.remainingBudget,
        tripsCount: state.tripsCount,
        tripsHistory: state.tripsHistory,
        retailMarkup: state.retailMarkup,
        cart: state.cart
    }));
}

// Fetch Mandi Prices from Server
async function fetchPrices() {
    try {
        const response = await fetch('/api/prices');
        const data = await response.json();
        
        if (data && data.records) {
            state.mandiData = data.records;
            populateDropdowns();
            renderDashboard();
            updateKPIs(); // Recalculate score based on fetched averages
        }
    } catch (e) {
        console.error("Error fetching commodity price reports", e);
    }
}

// Populate Dropdown Menus in Tabs
function populateDropdowns() {
    // Unique Districts
    const districts = [...new Set(state.mandiData.map(r => r.district))].sort();
    
    // 1. Budget Assistant Districts
    elements.assistDistrict.innerHTML = districts.map(d => `<option value="${d}">${d}</option>`).join('');
    // Select Ernakulam by default if present
    if (districts.includes("Ernakulam")) {
        elements.assistDistrict.value = "Ernakulam";
    }
    
    // 2. Finder Districts
    elements.finderDistrict.innerHTML = '<option value="">-- Choose District --</option>' + 
        districts.map(d => `<option value="${d}">${d}</option>`).join('');
        
    // 3. Predictor Districts
    elements.predictDistrict.innerHTML = districts.map(d => `<option value="${d}">${d}</option>`).join('');
    if (districts.includes("Ernakulam")) {
        elements.predictDistrict.value = "Ernakulam";
    }
    
    // 4. Dashboard Filter District
    elements.dashboardFilterDistrict.innerHTML = '<option value="">All Districts</option>' + 
        districts.map(d => `<option value="${d}">${d}</option>`).join('');
        
    // Trigger initial dropdown cascading for Predictor commodities
    updatePredictorCommodities();
}

// Populate Market & Commodity depending on selected District
function updateFinderMarkets() {
    const dist = elements.finderDistrict.value;
    if (!dist) {
        elements.finderMarket.innerHTML = '<option value="">-- Select Market --</option>';
        elements.finderMarket.disabled = true;
        elements.finderCommodity.innerHTML = '<option value="">-- Select Commodity --</option>';
        elements.finderCommodity.disabled = true;
        elements.finderResultReceipt.classList.add('hidden');
        return;
    }
    
    // Get unique markets in this district
    const markets = [...new Set(state.mandiData.filter(r => r.district === dist).map(r => r.market))].sort();
    elements.finderMarket.innerHTML = '<option value="">-- Select Market --</option>' + 
        markets.map(m => `<option value="${m}">${m}</option>`).join('');
    elements.finderMarket.disabled = false;
    
    elements.finderCommodity.innerHTML = '<option value="">-- Select Commodity --</option>';
    elements.finderCommodity.disabled = true;
    elements.finderResultReceipt.classList.add('hidden');
}

function updateFinderCommodities() {
    const dist = elements.finderDistrict.value;
    const market = elements.finderMarket.value;
    if (!dist || !market) {
        elements.finderCommodity.innerHTML = '<option value="">-- Select Commodity --</option>';
        elements.finderCommodity.disabled = true;
        elements.finderResultReceipt.classList.add('hidden');
        return;
    }
    
    // Get unique commodities in this market
    const commodities = [...new Set(state.mandiData.filter(r => r.district === dist && r.market === market).map(r => r.commodity))].sort();
    elements.finderCommodity.innerHTML = '<option value="">-- Select Commodity --</option>' + 
        commodities.map(c => `<option value="${c}">${c}</option>`).join('');
    elements.finderCommodity.disabled = false;
    elements.finderResultReceipt.classList.add('hidden');
}

// Populate prediction commodities based on selected Predictor District
function updatePredictorCommodities() {
    const dist = elements.predictDistrict.value;
    if (!dist) return;
    
    const commodities = [...new Set(state.mandiData.filter(r => r.district === dist).map(r => r.commodity))].sort();
    elements.predictCommodity.innerHTML = commodities.map(c => `<option value="${c}">${c}</option>`).join('');
}

// Render Dashboard (Tab 2 Rates Grid)
function renderDashboard() {
    const query = elements.dashboardSearch.value.toLowerCase();
    const districtFilter = elements.dashboardFilterDistrict.value;
    
    // Filter records
    let records = state.mandiData;
    if (districtFilter) {
        records = records.filter(r => r.district === districtFilter);
    }
    if (query) {
        records = records.filter(r => r.commodity.toLowerCase().includes(query) || r.market.toLowerCase().includes(query));
    }
    
    // Sort records so cheapest per kg comes first (premium sort default)
    records.sort((a, b) => {
        const priceA = a.modal_price / 100;
        const priceB = b.modal_price / 100;
        return priceA - priceB;
    });
    
    if (records.length === 0) {
        elements.dashboardItemsGrid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">
                <i class="fa-solid fa-folder-open" style="font-size:36px; margin-bottom: 12px; opacity: 0.5;"></i>
                <p>No commodities match your criteria.</p>
            </div>
        `;
        return;
    }
    
    elements.dashboardItemsGrid.innerHTML = records.map(rec => {
        const wholesaleKg = rec.modal_price / 100;
        const retailKg = wholesaleKg * (1 + state.retailMarkup / 100);
        const isFruit = isCommodityFruit(rec.commodity);
        const cardClass = isFruit ? 'prod-card glass-panel fruit-card' : 'prod-card glass-panel';
        const badgeClass = wholesaleKg < 35 ? 'card-badge badge-cheap' : 'card-badge badge-regular';
        const badgeText = wholesaleKg < 35 ? 'Budget Staple' : 'Fresh Rate';
        
        // Generate unique identifier using values
        const id = `${rec.district}_${rec.market}_${rec.commodity}`.replace(/\s+/g, '_');
        
        return `
            <div class="${cardClass}">
                <span class="${badgeClass}">${badgeText}</span>
                <div class="prod-info">
                    <h4>${rec.commodity}</h4>
                    <p class="prod-variety">Variety: ${rec.variety} (${rec.grade})</p>
                    <p class="prod-market"><i class="fa-solid fa-shop"></i> ${rec.market}, ${rec.district}</p>
                </div>
                <div class="price-box">
                    <div class="price-item">
                        <span class="lbl">Wholesale</span>
                        <span class="amt">₹${wholesaleKg.toFixed(1)}/kg</span>
                    </div>
                    <div class="price-item retail">
                        <span class="lbl">Retail</span>
                        <span class="amt">₹${retailKg.toFixed(1)}/kg</span>
                    </div>
                </div>
                <div class="card-action-bar">
                    <span style="font-size:11px; color: var(--text-muted)">Arrival: ${rec.arrival_date}</span>
                    <button class="quick-add-btn" onclick="addToCart('${rec.district}', '${rec.market}', '${rec.commodity}', ${rec.modal_price}, ${isFruit})" title="Add 1 kg to cart">
                        <i class="fa-solid fa-plus"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// Check if a commodity is classified as fruit
function isCommodityFruit(commodity) {
    const lower = commodity.toLowerCase();
    return FRUIT_KEYWORDS.some(k => lower.includes(k));
}

// Tab 1: Smart Budget Assistant optimization algorithm
// "Location selection + cheapest-first high quantity allocation"
function generateValueBasket() {
    const district = elements.assistDistrict.value;
    const budgetVal = parseFloat(elements.assistBudget.value);
    const preference = elements.assistPreference.value;
    
    if (isNaN(budgetVal) || budgetVal <= 0) {
        alert("Please enter a valid allocation budget!");
        return;
    }
    
    // Filter commodities for the selected district
    let districtRecords = state.mandiData.filter(r => r.district === district);
    
    if (districtRecords.length === 0) {
        alert(`No data found for district ${district}. Using all-district fallbacks.`);
        districtRecords = state.mandiData;
    }
    
    // Group records by commodity to find the cheapest market rate for each commodity in that district
    const lowestPrices = {};
    districtRecords.forEach(rec => {
        const wholesaleKg = rec.modal_price / 100;
        const retailKg = wholesaleKg * (1 + state.retailMarkup / 100);
        const isFruit = isCommodityFruit(rec.commodity);
        
        if (!lowestPrices[rec.commodity] || lowestPrices[rec.commodity].retailKg > retailKg) {
            lowestPrices[rec.commodity] = {
                commodity: rec.commodity,
                variety: rec.variety,
                grade: rec.grade,
                market: rec.market,
                district: rec.district,
                basePrice: rec.modal_price,
                retailKg: retailKg,
                isFruit: isFruit
            };
        }
    });
    
    // Transform map to array
    let candidates = Object.values(lowestPrices);
    
    // Apply filters based on Preference / Heuristics
    if (preference === 'vegetables') {
        // Filter candidates that are NOT fruits
        candidates = candidates.filter(c => !c.isFruit);
    } else if (preference === 'fruits') {
        // Filter candidates that ARE fruits
        candidates = candidates.filter(c => c.isFruit);
    }
    
    // Optimization sorting
    if (preference === 'max-quantity') {
        // Prioritize CHEAPEST first to get maximum weight
        candidates.sort((a, b) => a.retailKg - b.retailKg);
    } else if (preference === 'variety') {
        // Interweave fruits and vegetables, sorted by price
        candidates.sort((a, b) => a.retailKg - b.retailKg);
        // Interleave fruits and veggies
        const fruits = candidates.filter(c => c.isFruit);
        const veg = candidates.filter(c => !c.isFruit);
        const merged = [];
        let fIdx = 0, vIdx = 0;
        while (fIdx < fruits.length || vIdx < veg.length) {
            if (vIdx < veg.length) merged.push(veg[vIdx++]);
            if (fIdx < fruits.length) merged.push(fruits[fIdx++]);
        }
        candidates = merged;
    } else {
        // Default sort ascending
        candidates.sort((a, b) => a.retailKg - b.retailKg);
    }
    
    // Smart Greedy Allocation
    let remaining = budgetVal;
    const basket = [];
    
    // Target staple weights (Onion, Potato, Tomato get higher weights)
    const staples = ["onion", "potato", "tomato"];
    
    candidates.forEach(item => {
        if (remaining <= 5) return; // insignificant amount
        
        const isStaple = staples.some(s => item.commodity.toLowerCase().includes(s));
        
        // Define baseline target weight (kg)
        let targetWeight = 1.0;
        if (isStaple) {
            targetWeight = 2.0; // Allocating 2 kg of staples first
        } else if (item.isFruit) {
            targetWeight = 1.0; // Allocating 1 kg of fruits
        } else {
            targetWeight = 1.5; // Allocating 1.5 kg of other veggies
        }
        
        // Calculate subtotal
        let cost = item.retailKg * targetWeight;
        
        if (cost <= remaining) {
            // Can afford full target weight
            basket.push({
                ...item,
                quantity: targetWeight,
                subtotal: cost
            });
            remaining -= cost;
        } else {
            // Can only afford a fraction. Compute how much we can buy
            let affordableQty = remaining / item.retailKg;
            // Round to 0.1 kg steps
            affordableQty = Math.floor(affordableQty * 10) / 10;
            
            if (affordableQty >= 0.2) { // Only add if at least 200g
                let finalCost = item.retailKg * affordableQty;
                basket.push({
                    ...item,
                    quantity: affordableQty,
                    subtotal: finalCost
                });
                remaining -= finalCost;
            }
        }
    });
    
    // Render the generated basket
    renderValueBasketResult(basket, remaining, budgetVal);
}

// Render generated basket cards
function renderValueBasketResult(basket, leftover, inputBudget) {
    if (basket.length === 0) {
        alert("The input budget is too low to purchase items!");
        return;
    }
    
    // Cache basket temporarily on button for checkout copying
    elements.addBasketToCartBtn.dataset.basket = JSON.stringify(basket);
    
    // Calculate summary statistics
    const totalCost = inputBudget - leftover;
    const totalWeight = basket.reduce((acc, item) => acc + item.quantity, 0);
    const totalItems = basket.length;
    
    elements.basketCost.textContent = `₹${totalCost.toFixed(2)}`;
    elements.basketWeight.textContent = `${totalWeight.toFixed(2)} kg`;
    elements.basketItemsCount.textContent = totalItems;
    elements.basketLeftover.textContent = `₹${leftover.toFixed(2)}`;
    
    elements.basketItemsGrid.innerHTML = basket.map((item, idx) => {
        const badgeClass = item.isFruit ? 'card-badge badge-cheap' : 'card-badge badge-regular';
        const badgeText = item.isFruit ? 'Fruit Variety' : 'Vegetable Staple';
        
        return `
            <div class="prod-card glass-panel" style="border-left: 4px solid ${item.isFruit ? 'var(--accent-color)' : 'var(--primary-color)'}">
                <span class="${badgeClass}">${badgeText}</span>
                <div class="prod-info">
                    <h4>${item.commodity}</h4>
                    <p class="prod-variety">Variety: ${item.variety}</p>
                    <p class="prod-market"><i class="fa-solid fa-shop"></i> ${item.market}</p>
                </div>
                <div class="price-box" style="margin-bottom: 8px;">
                    <div class="price-item">
                        <span class="lbl">Retail Rate</span>
                        <span class="amt" style="font-size: 15px;">₹${item.retailKg.toFixed(1)}/kg</span>
                    </div>
                    <div class="price-item" style="text-align: right;">
                        <span class="lbl">Subtotal</span>
                        <span class="amt" style="font-size: 18px; color: var(--secondary-color)">₹${item.subtotal.toFixed(1)}</span>
                    </div>
                </div>
                <div class="card-action-bar">
                    <span class="weight-indicator"><i class="fa-solid fa-weight-scale"></i> Qty: ${item.quantity.toFixed(1)} kg</span>
                    <label class="custom-checkbox-container" style="display:flex; align-items:center; gap: 8px; cursor:pointer;">
                        <input type="checkbox" checked class="basket-item-checkbox" data-idx="${idx}" style="width:16px; height:16px; accent-color: var(--primary-color);">
                        <span style="font-size:12px; color: var(--text-muted)">Include</span>
                    </label>
                </div>
            </div>
        `;
    }).join('');
    
    elements.basketResultSection.classList.remove('hidden');
    
    // Add event listeners to checkboxes to dynamically update summary metrics
    const checkboxes = document.querySelectorAll('.basket-item-checkbox');
    checkboxes.forEach(cb => {
        cb.addEventListener('change', () => {
            recalculateBasketSummary(basket, inputBudget);
        });
    });
}

// Recalculate basket metrics if checkboxes are toggled
function recalculateBasketSummary(basket, inputBudget) {
    const checkboxes = document.querySelectorAll('.basket-item-checkbox');
    let selectedCost = 0;
    let selectedWeight = 0;
    let selectedCount = 0;
    
    checkboxes.forEach(cb => {
        if (cb.checked) {
            const idx = parseInt(cb.dataset.idx);
            selectedCost += basket[idx].subtotal;
            selectedWeight += basket[idx].quantity;
            selectedCount++;
        }
    });
    
    const leftover = inputBudget - selectedCost;
    elements.basketCost.textContent = `₹${selectedCost.toFixed(2)}`;
    elements.basketWeight.textContent = `${selectedWeight.toFixed(2)} kg`;
    elements.basketItemsCount.textContent = selectedCount;
    elements.basketLeftover.textContent = `₹${leftover.toFixed(2)}`;
}

// Copy selected Budget Assistant items into the main Shopping Cart
function addBasketToCart() {
    const basketDataStr = elements.addBasketToCartBtn.dataset.basket;
    if (!basketDataStr) return;
    
    const basket = JSON.parse(basketDataStr);
    const checkboxes = document.querySelectorAll('.basket-item-checkbox');
    
    let addedCount = 0;
    checkboxes.forEach(cb => {
        if (cb.checked) {
            const idx = parseInt(cb.dataset.idx);
            const item = basket[idx];
            
            // Check if item is already in cart
            const cartIndex = state.cart.findIndex(c => 
                c.district === item.district && 
                c.market === item.market && 
                c.commodity === item.commodity && 
                c.variety === item.variety
            );
            
            if (cartIndex !== -1) {
                // Add quantities
                state.cart[cartIndex].quantity += item.quantity;
                state.cart[cartIndex].subtotal = state.cart[cartIndex].quantity * state.cart[cartIndex].pricePerKg;
            } else {
                // Create unique ID
                const cartId = Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                state.cart.push({
                    id: cartId,
                    commodity: item.commodity,
                    variety: item.variety,
                    grade: item.grade,
                    market: item.market,
                    district: item.district,
                    basePrice: item.basePrice,
                    pricePerKg: item.retailKg,
                    quantity: item.quantity,
                    subtotal: item.subtotal,
                    isFruit: item.isFruit
                });
            }
            addedCount++;
        }
    });
    
    if (addedCount > 0) {
        saveLocalStorage();
        updateKPIs();
        renderCart();
        alert(`Successfully added ${addedCount} items to your shopping cart!`);
        
        // Switch tab to Cart
        switchTab('tab-cart');
    } else {
        alert("Please select at least one item from the basket to add!");
    }
}

// Single Mandi Price Checker (Tab 2 receipt)
function runSinglePriceCheck() {
    const dist = elements.finderDistrict.value;
    const market = elements.finderMarket.value;
    const comm = elements.finderCommodity.value;
    
    if (!dist || !market || !comm) return;
    
    const record = state.mandiData.find(r => r.district === dist && r.market === market && r.commodity === comm);
    if (!record) return;
    
    const wholesale = record.modal_price;
    const wholesaleKg = wholesale / 100;
    const retailKg = wholesaleKg * (1 + state.retailMarkup / 100);
    
    elements.rDistrict.textContent = record.district;
    elements.rMarket.textContent = record.market;
    elements.rCommodity.textContent = record.commodity;
    elements.rVarietyGrade.textContent = `${record.variety} / ${record.grade}`;
    elements.rWholesale.textContent = `₹${wholesale.toLocaleString('en-IN')}.00`;
    elements.rWholesaleKg.textContent = `₹${wholesaleKg.toFixed(2)}`;
    elements.rRetail.textContent = `₹${retailKg.toFixed(2)}`;
    
    // Store receipt record for cart adding
    elements.receiptAddCartBtn.dataset.record = JSON.stringify(record);
    
    elements.finderResultReceipt.classList.remove('hidden');
}

// Add to cart from Single checker receipt
function addToCartFromReceipt() {
    const recStr = elements.receiptAddCartBtn.dataset.record;
    if (!recStr) return;
    const rec = JSON.parse(recStr);
    const isFruit = isCommodityFruit(rec.commodity);
    addToCart(rec.district, rec.market, rec.commodity, rec.modal_price, isFruit);
    alert(`Added 1 kg of ${rec.commodity} to your cart!`);
}

// Machine Learning 7-Day Forecasting Trend
async function runPricePrediction() {
    const district = elements.predictDistrict.value;
    const commodity = elements.predictCommodity.value;
    
    if (!district || !commodity) return;
    
    elements.runPredictionBtn.disabled = true;
    elements.runPredictionBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Analyzing Trends...`;
    
    try {
        const query = `district=${encodeURIComponent(district)}&commodity=${encodeURIComponent(commodity)}`;
        const response = await fetch(`/api/predict?${query}`);
        const data = await response.json();
        
        if (data && !data.error) {
            renderPredictionResults(data);
        } else {
            alert("Error: Failed to process forecasting regression.");
        }
    } catch (e) {
        console.error("Forecaster connection failed", e);
        alert("Failed to connect to ML server model.");
    } finally {
        elements.runPredictionBtn.disabled = false;
        elements.runPredictionBtn.innerHTML = `<i class="fa-solid fa-chart-line"></i> Predict Future Trend`;
    }
}

// Render predictions and forecast receipt card
function renderPredictionResults(data) {
    elements.pChangeVal.textContent = (data.pct_change >= 0 ? '+' : '') + data.pct_change.toFixed(1) + '%';
    
    // Set badge class
    elements.pDirectionBadge.className = 'score-badge';
    if (data.direction === 'Rising') {
        elements.pDirectionBadge.classList.add('badge-critical');
        elements.pChangeVal.style.color = 'var(--danger-color)';
    } else if (data.direction === 'Falling') {
        elements.pDirectionBadge.classList.add('badge-excellent');
        elements.pChangeVal.style.color = 'var(--primary-color)';
    } else {
        elements.pDirectionBadge.classList.add('badge-warning');
        elements.pChangeVal.style.color = 'var(--accent-color)';
    }
    elements.pDirectionBadge.textContent = data.direction;
    elements.pSummaryText.textContent = data.summary;
    
    // Create Line Chart for past vs future
    drawPredictionChart(data.history, data.forecast, data.commodity);
    
    elements.predictionDisplaySection.classList.remove('hidden');
}

// Draw Line Chart with solid history and dotted forecast
function drawPredictionChart(history, forecast, commodity) {
    if (predictionChartInstance) {
        predictionChartInstance.destroy();
    }
    
    // Labels are dates
    const historyLabels = history.map(h => {
        const dateObj = new Date(h.date);
        return dateObj.toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
    });
    const forecastLabels = forecast.map(f => {
        const dateObj = new Date(f.date);
        return dateObj.toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
    });
    
    const labels = [...historyLabels, ...forecastLabels];
    
    // Set markup multiplier for graph to show Retail Trend
    const markupMult = (1 + state.retailMarkup / 100);
    
    // Data arrays
    // History line has points for history, null for forecast
    const historyData = history.map(h => h.price * markupMult / 100); // Converted per kg retail
    const paddedHistory = [...historyData, ...Array(forecast.length).fill(null)];
    
    // Forecast line starts at last historical point to connect the lines
    const forecastData = Array(history.length - 1).fill(null);
    forecastData.push(historyData[historyData.length - 1]); // Last historical point
    forecast.forEach(f => {
        forecastData.push(f.price * markupMult / 100); // Forecast prices per kg retail
    });
    
    const ctx = document.getElementById('predictionChart').getContext('2d');
    
    const primaryColor = getComputedStyle(document.body).getPropertyValue('--primary-color').trim() || '#10b981';
    const accentColor = getComputedStyle(document.body).getPropertyValue('--accent-color').trim() || '#ff9f1c';
    const textColor = getComputedStyle(document.body).getPropertyValue('--text-color').trim() || '#fff';
    const borderCard = getComputedStyle(document.body).getPropertyValue('--card-border').trim() || 'rgba(255,255,255,0.1)';
    
    predictionChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Historical Price (₹/kg)',
                    data: paddedHistory,
                    borderColor: primaryColor,
                    backgroundColor: 'transparent',
                    borderWidth: 3,
                    pointRadius: 4,
                    pointBackgroundColor: primaryColor,
                    spanGaps: false
                },
                {
                    label: '7-Day Forecast (₹/kg)',
                    data: forecastData,
                    borderColor: accentColor,
                    backgroundColor: 'transparent',
                    borderWidth: 3,
                    borderDash: [5, 5],
                    pointRadius: 4,
                    pointBackgroundColor: accentColor,
                    spanGaps: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: textColor, font: { family: 'Outfit', size: 12 } }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label.split(' ')[0]} Price: ₹${context.raw.toFixed(2)}/kg`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: borderCard },
                    ticks: { color: textColor }
                },
                y: {
                    grid: { color: borderCard },
                    ticks: { color: textColor, callback: value => '₹' + value }
                }
            }
        }
    });
}

// Add Item to cart logic
function addToCart(district, market, commodity, basePrice, isFruit) {
    const retailKg = (basePrice / 100) * (1 + state.retailMarkup / 100);
    
    // Check if duplicate item exists
    const cartIndex = state.cart.findIndex(c => 
        c.district === district && 
        c.market === market && 
        c.commodity === commodity
    );
    
    if (cartIndex !== -1) {
        state.cart[cartIndex].quantity += 1.0;
        state.cart[cartIndex].subtotal = state.cart[cartIndex].quantity * state.cart[cartIndex].pricePerKg;
    } else {
        const cartId = Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        state.cart.push({
            id: cartId,
            commodity: commodity,
            variety: "Local/Standard",
            grade: "FAQ",
            market: market,
            district: district,
            basePrice: basePrice,
            pricePerKg: retailKg,
            quantity: 1.0,
            subtotal: retailKg,
            isFruit: isFruit
        });
    }
    
    saveLocalStorage();
    updateKPIs();
    renderCart();
}

// Recalculate cart rates when slider moves
function recalculateCartPrices() {
    state.cart.forEach(item => {
        const retailKg = (item.basePrice / 100) * (1 + state.retailMarkup / 100);
        item.pricePerKg = retailKg;
        item.subtotal = item.quantity * retailKg;
    });
    saveLocalStorage();
    updateKPIs();
    renderCart();
}

// Adjust Item Quantity in Cart
function adjustQuantity(cartId, delta) {
    const itemIndex = state.cart.findIndex(c => c.id === cartId);
    if (itemIndex === -1) return;
    
    state.cart[itemIndex].quantity += delta;
    
    if (state.cart[itemIndex].quantity <= 0) {
        state.cart.splice(itemIndex, 1);
    } else {
        state.cart[itemIndex].subtotal = state.cart[itemIndex].quantity * state.cart[itemIndex].pricePerKg;
    }
    
    saveLocalStorage();
    updateKPIs();
    renderCart();
}

// Remove Item from Cart
function removeCartItem(cartId) {
    state.cart = state.cart.filter(c => c.id !== cartId);
    saveLocalStorage();
    updateKPIs();
    renderCart();
}

// Render Cart items list and mathematical summary totals
function renderCart() {
    const list = elements.cartItemsList;
    
    // Update navigation tab badge count
    const totalItems = state.cart.length;
    if (elements.cartBadgeCount) {
        if (totalItems > 0) {
            elements.cartBadgeCount.textContent = totalItems;
            elements.cartBadgeCount.classList.remove('hidden');
        } else {
            elements.cartBadgeCount.textContent = "0";
            elements.cartBadgeCount.classList.add('hidden');
        }
    }

    if (totalItems === 0) {
        list.innerHTML = `
            <div class="empty-cart-message">
                <i class="fa-solid fa-cart-shopping"></i>
                <p>Your shopping cart is currently empty.</p>
                <p class="subtitle">Go to the **Budget Assistant** or **Mandi Dashboard** to add fresh items!</p>
            </div>
        `;
        elements.checkoutCartBtn.disabled = true;
        elements.summaryTotalItems.textContent = "0";
        elements.summaryTotalWeight.textContent = "0.00 kg";
        elements.summaryWholesaleTotal.textContent = "₹0.00";
        elements.summaryMarkupPercent.textContent = state.retailMarkup + '%';
        elements.summaryMarkupAmount.textContent = "₹0.00";
        elements.summaryRetailTotal.textContent = "₹0.00";
        elements.cartBudgetAlert.classList.add('hidden');
        return;
    }
    
    // Populate items
    list.innerHTML = state.cart.map(item => {
        return `
            <div class="cart-item">
                <div class="cart-item-info">
                    <span class="cart-item-name">${item.commodity}</span>
                    <span class="cart-item-mandi"><i class="fa-solid fa-shop"></i> ${item.market}, ${item.district}</span>
                    <span class="cart-item-price">Rate: <span>₹${item.pricePerKg.toFixed(1)}/kg</span> (Wholesale: ₹${(item.basePrice/100).toFixed(1)}/kg)</span>
                </div>
                <div class="cart-item-actions">
                    <div class="quantity-controls">
                        <button class="qty-btn" onclick="adjustQuantity('${item.id}', -0.5)"><i class="fa-solid fa-minus"></i></button>
                        <span class="qty-val">${item.quantity.toFixed(1)} kg</span>
                        <button class="qty-btn" onclick="adjustQuantity('${item.id}', 0.5)"><i class="fa-solid fa-plus"></i></button>
                    </div>
                    <span class="cart-item-total">₹${item.subtotal.toFixed(1)}</span>
                    <button class="remove-cart-btn" onclick="removeCartItem('${item.id}')" title="Remove item"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </div>
        `;
    }).join('');
    
    // Compute totals
    const totalWeight = state.cart.reduce((acc, c) => acc + c.quantity, 0);
    const retailTotal = state.cart.reduce((acc, c) => acc + c.subtotal, 0);
    const wholesaleTotal = state.cart.reduce((acc, c) => acc + (c.basePrice / 100 * c.quantity), 0);
    const markupAmt = retailTotal - wholesaleTotal;
    
    elements.summaryTotalItems.textContent = totalItems;
    elements.summaryTotalWeight.textContent = `${totalWeight.toFixed(2)} kg`;
    elements.summaryWholesaleTotal.textContent = `₹${wholesaleTotal.toFixed(2)}`;
    elements.summaryMarkupPercent.textContent = state.retailMarkup + '%';
    elements.summaryMarkupAmount.textContent = `₹${markupAmt.toFixed(2)}`;
    elements.summaryRetailTotal.textContent = `₹${retailTotal.toFixed(2)}`;
    
    // Budget warnings
    if (retailTotal > state.remainingBudget) {
        elements.cartBudgetAlert.classList.remove('hidden');
        elements.checkoutCartBtn.disabled = true;
    } else {
        elements.cartBudgetAlert.classList.add('hidden');
        elements.checkoutCartBtn.disabled = false;
    }
}

// Complete Cart purchase checkout
function checkoutCart() {
    if (state.cart.length === 0) return;
    
    const retailTotal = state.cart.reduce((acc, c) => acc + c.subtotal, 0);
    if (retailTotal > state.remainingBudget) {
        alert("Action Cancelled: Grand Total exceeds your remaining budget!");
        return;
    }
    
    // Save purchased commodities to trigger Chatbot guide
    state.purchasedIngredients = state.cart.map(c => c.commodity);
    
    // Update state variables
    state.remainingBudget -= retailTotal;
    state.tripsCount += 1;
    state.tripsHistory.push({
        date: new Date().toLocaleDateString('en-IN', {day: 'numeric', month: 'short'}),
        spent: parseFloat(retailTotal.toFixed(2))
    });
    
    // Clear cart
    state.cart = [];
    
    saveLocalStorage();
    updateKPIs();
    renderCart();
    
    // Alert user and open Cooking Guide automatically!
    alert("🎉 Shopping Trip Completed successfully! Remaining budget updated.");
    
    // Open Chatbot automatically with welcomed ingredients
    triggerChatbotAutoOpen();
}

// Automatically slide open chatbot after purchase checkout
function triggerChatbotAutoOpen() {
    elements.chatDrawer.classList.remove('hidden');
    elements.chatNotifBadge.classList.add('hidden'); // hide badge
    
    // Insert welcome greeting card
    const log = elements.chatHistoryLog;
    const ingreds = state.purchasedIngredients;
    
    // Clear loading if any
    removeTypingIndicator();
    
    // Auto-query the server to get recommendations based on checkout items
    const message = "Suggest recipes with my items";
    appendChatMessage(message, "user-msg");
    fetchChatbotReply(message);
}

// Fetch bot reply from POST /api/chat
async function fetchChatbotReply(userText) {
    appendTypingIndicator();
    
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                message: userText,
                ingredients: state.purchasedIngredients
            })
        });
        const data = await response.json();
        
        removeTypingIndicator();
        if (data && data.reply) {
            appendChatMessage(data.reply, "bot-msg");
        } else {
            appendChatMessage("Sorry, I had trouble planning recipes. Let's try again!", "bot-msg");
        }
    } catch (e) {
        console.error("Chat error", e);
        removeTypingIndicator();
        appendChatMessage("My kitchen is currently disconnected. Please make sure the backend is active!", "bot-msg");
    }
}

// Chat UI message helpers
function appendChatMessage(markdownText, msgType) {
    const log = elements.chatHistoryLog;
    const msgCard = document.createElement('div');
    msgCard.className = `chat-message ${msgType}`;
    
    // Simple markdown to HTML formatter (bold and lists)
    let htmlText = markdownText
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/^### (.*$)/gim, '<h4 style="margin: 8px 0; color: var(--primary-color)">$1</h4>')
        .replace(/^\s*\-\s*(.*$)/gim, '<li style="margin-left: 12px; font-size:12.5px;">$1</li>')
        .replace(/\n/g, '<br>');
        
    msgCard.innerHTML = `
        <div class="msg-bubble">${htmlText}</div>
        <span class="msg-time">${new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute:'2-digit'})}</span>
    `;
    log.appendChild(msgCard);
    log.scrollTop = log.scrollHeight;
}

function appendTypingIndicator() {
    const log = elements.chatHistoryLog;
    const indicator = document.createElement('div');
    indicator.className = 'chat-message bot-msg typing-indicator-card';
    indicator.id = 'typing-indicator';
    indicator.innerHTML = `
        <div class="msg-bubble" style="display:flex; gap: 4px; padding: 10px 14px;">
            <span class="dot" style="width:6px; height:6px; border-radius:50%; background:var(--text-muted); animation: bounce 1.4s infinite"></span>
            <span class="dot" style="width:6px; height:6px; border-radius:50%; background:var(--text-muted); animation: bounce 1.4s infinite 0.2s"></span>
            <span class="dot" style="width:6px; height:6px; border-radius:50%; background:var(--text-muted); animation: bounce 1.4s infinite 0.4s"></span>
        </div>
    `;
    log.appendChild(indicator);
    log.scrollTop = log.scrollHeight;
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typing-indicator');
    if (indicator) indicator.remove();
}

// KPI Dashboard State Calculations
function updateKPIs() {
    // 1. Remaining Budget updates
    elements.remainingBudget.textContent = state.remainingBudget.toFixed(2);
    
    // 2. Trips count
    elements.tripsCount.textContent = state.tripsCount;
    
    // 3. Progress bar width
    const pct = Math.max(0, Math.min(100, (state.remainingBudget / state.totalBudget) * 100));
    elements.budgetProgressBar.style.width = `${pct}%`;
    
    // Adjust progress bar gradient color dynamically
    if (pct > 50) {
        elements.budgetProgressBar.style.background = 'linear-gradient(90deg, var(--primary-color), var(--secondary-color))';
        elements.remainingBudget.style.color = 'var(--text-color)';
    } else if (pct > 20) {
        elements.budgetProgressBar.style.background = 'linear-gradient(90deg, #fbbf24, #f59e0b)';
        elements.remainingBudget.style.color = 'var(--accent-color)';
    } else {
        elements.budgetProgressBar.style.background = 'linear-gradient(90deg, #ef4444, #dc2626)';
        elements.remainingBudget.style.color = 'var(--danger-color)';
    }
    
    // 4. Budget Spending Score (High or Low)
    let score = "Excellent";
    let scoreClass = "badge-excellent";
    let descText = "Healthy budget ratio";
    let iconClass = "fa-solid fa-gauge-high";
    
    if (state.totalBudget <= 0) {
        score = "N/A";
    } else {
        const spentPct = ((state.totalBudget - state.remainingBudget) / state.totalBudget) * 100;
        if (spentPct > 80) {
            score = "Critical";
            scoreClass = "badge-critical";
            descText = "High spending / Low funds";
            iconClass = "fa-solid fa-circle-radiation";
        } else if (spentPct > 50) {
            score = "Warning";
            scoreClass = "badge-warning";
            descText = "Moderate spending risk";
            iconClass = "fa-solid fa-triangle-exclamation";
        } else if (spentPct > 20) {
            score = "Good";
            scoreClass = "badge-good";
            descText = "Balanced expenditure";
            iconClass = "fa-solid fa-gauge";
        }
    }
    
    elements.spendingScore.textContent = score;
    elements.spendingScore.className = `score-badge ${scoreClass}`;
    elements.spendingScoreDesc.textContent = descText;
    elements.scoreIconContainer.innerHTML = `<i class="${iconClass}"></i>`;
    
    // Render dynamic savings recommendations in Tab 4 based on scores
    updateSmartSavingsRecommendations();
}

// Compute dynamic smart savings tips using Mandi averages
function updateSmartSavingsRecommendations() {
    const list = elements.smartSavingsTips;
    if (state.mandiData.length === 0) {
        list.innerHTML = `
            <div class="suggestion-item">
                <i class="fa-solid fa-circle-notch fa-spin"></i>
                <p>Loading and analyzing market rates...</p>
            </div>
        `;
        return;
    }
    
    const tips = [];
    
    // Tip 1: Find the cheapest district for vegetables in general (Lowest average Tomato/Potato/Onion price)
    const districtSums = {};
    const districtCounts = {};
    
    state.mandiData.forEach(r => {
        if (!districtSums[r.district]) {
            districtSums[r.district] = 0;
            districtCounts[r.district] = 0;
        }
        districtSums[r.district] += r.modal_price / 100;
        districtCounts[r.district]++;
    });
    
    let cheapestDistrict = "";
    let minAvg = Infinity;
    Object.keys(districtSums).forEach(d => {
        const avg = districtSums[d] / districtCounts[d];
        if (avg < minAvg) {
            minAvg = avg;
            cheapestDistrict = d;
        }
    });
    
    if (cheapestDistrict) {
        tips.push({
            icon: 'fa-solid fa-store',
            text: `💡 **Lowest Mandi Averages:** **${cheapestDistrict}** has the lowest overall grocery rates today (retail average around **₹${(minAvg * 1.35).toFixed(1)}/kg**). Consider buying staples from there.`,
            saving: true
        });
    }
    
    // Tip 2: Find the cheapest tomato/potato rates dynamically
    const tomatoes = state.mandiData.filter(r => r.commodity.toLowerCase().includes("tomato"));
    if (tomatoes.length > 0) {
        tomatoes.sort((a, b) => a.modal_price - b.modal_price);
        const cheapestT = tomatoes[0];
        const retailT = (cheapestT.modal_price / 100) * (1 + state.retailMarkup/100);
        tips.push({
            icon: 'fa-solid fa-tags',
            text: `🍅 **Tomato Alert:** The cheapest fresh Tomatoes are available at **${cheapestT.market}** in **${cheapestT.district}** for only **₹${retailT.toFixed(1)}/kg** retail.`,
            saving: true
        });
    }
    
    // Tip 3: Apple substitution recommendation
    const apples = state.mandiData.filter(r => r.commodity.toLowerCase().includes("apple"));
    const bananas = state.mandiData.filter(r => r.commodity.toLowerCase().includes("banana"));
    
    if (apples.length > 0 && bananas.length > 0) {
        apples.sort((a, b) => b.modal_price - a.modal_price); // expensive first
        bananas.sort((a, b) => a.modal_price - b.modal_price); // cheapest first
        
        const retailApple = (apples[0].modal_price / 100) * (1 + state.retailMarkup/100);
        const retailBanana = (bananas[0].modal_price / 100) * (1 + state.retailMarkup/100);
        const diff = retailApple - retailBanana;
        
        tips.push({
            icon: 'fa-solid fa-circle-info',
            text: `🍌 **Substitute Tip:** Apples are selling at a peak retail rate of **₹${retailApple.toFixed(0)}/kg** in **${apples[0].district}**. You can substitute with ripe bananas in **${bananas[0].district}** for **₹${retailBanana.toFixed(0)}/kg** to save a massive **₹${diff.toFixed(0)}/kg**!`,
            saving: false
        });
    }
    
    // Render tips
    list.innerHTML = tips.map(tip => {
        return `
            <div class="suggestion-item ${tip.saving ? 'saving-tip' : ''}">
                <i class="${tip.icon}"></i>
                <p>${tip.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</p>
            </div>
        `;
    }).join('');
}

// Tab Switching Routing & Redraw of Analytics Charts
function switchTab(tabId) {
    state.currentTab = tabId;
    
    elements.tabButtons.forEach(btn => {
        if (btn.dataset.tab === tabId) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    elements.tabPanels.forEach(panel => {
        if (panel.id === tabId) {
            panel.classList.add('active');
        } else {
            panel.classList.remove('active');
        }
    });
    
    // If expense tab is selected, redraw the analytics graphs
    if (tabId === 'tab-tracker') {
        setTimeout(drawAnalyticsCharts, 50);
    }
}

// Draw the 3 expense tracker charts using Chart.js
function drawAnalyticsCharts() {
    const textColor = getComputedStyle(document.body).getPropertyValue('--text-color').trim() || '#fff';
    const borderCard = getComputedStyle(document.body).getPropertyValue('--card-border').trim() || 'rgba(255,255,255,0.1)';
    const primaryColor = getComputedStyle(document.body).getPropertyValue('--primary-color').trim() || '#10b981';
    const accentColor = getComputedStyle(document.body).getPropertyValue('--accent-color').trim() || '#ff9f1c';
    
    // 1. BUDGET UTILIZATION DOUGHNUT CHART
    if (budgetUtilChartInstance) budgetUtilChartInstance.destroy();
    
    const spent = state.totalBudget - state.remainingBudget;
    const ctx1 = document.getElementById('budgetUtilChart').getContext('2d');
    budgetUtilChartInstance = new Chart(ctx1, {
        type: 'doughnut',
        data: {
            labels: ['Spent Funds', 'Remaining Budget'],
            datasets: [{
                data: [spent, state.remainingBudget],
                backgroundColor: [accentColor, primaryColor],
                borderColor: borderCard,
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: textColor, font: { family: 'Outfit', size: 12 } }
                }
            }
        }
    });
    
    // 2. CATEGORY BREAKDOWN PIE CHART
    if (categoryChartInstance) categoryChartInstance.destroy();
    
    // Calculate spent totals on fruits vs vegetables in history
    let fruitSpent = 0;
    let vegSpent = 0;
    
    // If cart is empty and history is empty, populate fake baseline metrics
    if (state.tripsHistory.length === 0 && state.cart.length === 0) {
        fruitSpent = 400;
        vegSpent = 600;
    } else {
        // Evaluate from cart contents or just split 45-55
        fruitSpent = state.cart.filter(c => c.isFruit).reduce((acc, c) => acc + c.subtotal, 0);
        vegSpent = state.cart.filter(c => !c.isFruit).reduce((acc, c) => acc + c.subtotal, 0);
        
        // Add historical trip aggregates
        const histTotal = state.tripsHistory.reduce((acc, t) => acc + t.spent, 0);
        fruitSpent += histTotal * 0.4;
        vegSpent += histTotal * 0.6;
    }
    
    const ctx2 = document.getElementById('categoryChart').getContext('2d');
    categoryChartInstance = new Chart(ctx2, {
        type: 'pie',
        data: {
            labels: ['Fruits (40%)', 'Vegetables (60%)'],
            datasets: [{
                data: [fruitSpent, vegSpent],
                backgroundColor: ['#38bdf8', '#4ade80'],
                borderColor: borderCard,
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: textColor, font: { family: 'Outfit', size: 12 } }
                }
            }
        }
    });
    
    // 3. TRIP HISTORY LINE CHART
    if (tripHistoryChartInstance) tripHistoryChartInstance.destroy();
    
    // Setup history labels and data
    let historyLabels = ['Start'];
    let historyData = [0];
    
    if (state.tripsHistory.length > 0) {
        historyLabels = state.tripsHistory.map((t, idx) => `Trip ${idx + 1}\n(${t.date})`);
        historyData = state.tripsHistory.map(t => t.spent);
    } else {
        // Pre-populate mock learning values for graph representation
        historyLabels = ['Week 1', 'Week 2', 'Week 3'];
        historyData = [450, 720, 510];
    }
    
    const ctx3 = document.getElementById('tripHistoryChart').getContext('2d');
    tripHistoryChartInstance = new Chart(ctx3, {
        type: 'line',
        data: {
            labels: historyLabels,
            datasets: [{
                label: 'Trip Total Cost (₹)',
                data: historyData,
                borderColor: '#60a5fa',
                backgroundColor: 'rgba(96, 165, 250, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.3,
                pointRadius: 5,
                pointBackgroundColor: '#60a5fa'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: textColor, font: { family: 'Outfit', size: 12 } }
                }
            },
            scales: {
                x: {
                    grid: { color: borderCard },
                    ticks: { color: textColor }
                },
                y: {
                    grid: { color: borderCard },
                    ticks: { color: textColor, callback: value => '₹' + value }
                }
            }
        }
    });
}

// Light / Dark Theme setup
function initTheme() {
    const savedTheme = localStorage.getItem('agrobudget_theme');
    if (savedTheme) {
        state.theme = savedTheme;
        document.body.className = savedTheme;
    } else {
        document.body.className = 'dark-theme';
    }
    
    updateThemeIcon();
}

function updateThemeIcon() {
    const icon = elements.themeToggle.querySelector('i');
    if (document.body.classList.contains('light-theme')) {
        icon.className = 'fa-solid fa-sun';
    } else {
        icon.className = 'fa-solid fa-moon';
    }
}

function toggleTheme() {
    if (document.body.classList.contains('dark-theme')) {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        state.theme = 'light-theme';
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        state.theme = 'dark-theme';
    }
    localStorage.setItem('agrobudget_theme', state.theme);
    updateThemeIcon();
    
    // Redraw charts to update text color styling
    if (state.currentTab === 'tab-tracker') {
        drawAnalyticsCharts();
    }
    // Update prediction chart text color if open
    const isPredictionOpen = !elements.predictionDisplaySection.classList.contains('hidden');
    if (isPredictionOpen && predictionChartInstance) {
        const activeDistrict = elements.predictDistrict.value;
        const activeCommodity = elements.predictCommodity.value;
        runPricePrediction(); // Refetch predict and redraw
    }
}

// Event Listeners registration
function initEventListeners() {
    // Theme Toggle
    elements.themeToggle.addEventListener('click', toggleTheme);
    
    // Markup slider
    elements.markupSlider.addEventListener('input', () => {
        state.retailMarkup = parseInt(elements.markupSlider.value);
        elements.markupVal.textContent = state.retailMarkup + '%';
        recalculateCartPrices();
        renderDashboard();
        
        // Recalculate Budget Assistant if results are open
        if (!elements.basketResultSection.classList.contains('hidden')) {
            generateValueBasket();
        }
    });
    
    // Budget Editor input
    elements.budgetInput.addEventListener('change', () => {
        const val = parseFloat(elements.budgetInput.value);
        if (isNaN(val) || val <= 0) {
            elements.budgetInput.value = state.totalBudget;
            return;
        }
        
        // Math shift
        const diff = val - state.totalBudget;
        state.totalBudget = val;
        state.remainingBudget += diff;
        
        saveLocalStorage();
        updateKPIs();
        renderCart();
    });
    
    // Tab Button triggers
    elements.tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            switchTab(btn.dataset.tab);
        });
    });
    
    // Tab 1 Allocator Button
    elements.generateBasketBtn.addEventListener('click', generateValueBasket);
    elements.addBasketToCartBtn.addEventListener('click', addBasketToCart);
    
    // Tab 2 Cascades
    elements.finderDistrict.addEventListener('change', () => {
        updateFinderMarkets();
        runSinglePriceCheck();
    });
    elements.finderMarket.addEventListener('change', () => {
        updateFinderCommodities();
        runSinglePriceCheck();
    });
    elements.finderCommodity.addEventListener('change', runSinglePriceCheck);
    elements.receiptAddCartBtn.addEventListener('click', addToCartFromReceipt);
    
    // ML Predictor Cascade
    elements.predictDistrict.addEventListener('change', updatePredictorCommodities);
    elements.runPredictionBtn.addEventListener('click', runPricePrediction);
    
    // Rates Search
    elements.dashboardSearch.addEventListener('input', renderDashboard);
    elements.dashboardFilterDistrict.addEventListener('change', renderDashboard);
    
    // Cart Checkout
    elements.checkoutCartBtn.addEventListener('click', checkoutCart);
    
    // Chatbot Overlay Toggles
    elements.chatLauncher.addEventListener('click', () => {
        elements.chatDrawer.classList.toggle('hidden');
        elements.chatNotifBadge.classList.add('hidden'); // Clear notifications
    });
    
    elements.chatClose.addEventListener('click', () => {
        elements.chatDrawer.classList.add('hidden');
    });
    
    // Chat Sending
    elements.chatSendBtn.addEventListener('click', handleChatUserSend);
    elements.chatInputText.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleChatUserSend();
        }
    });
    
    // Quick Chat Action chips
    const chips = elements.quickActionChips.querySelectorAll('.chip');
    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            const query = chip.dataset.query;
            appendChatMessage(query, "user-msg");
            fetchChatbotReply(query);
        });
    });
}

// Handlers
function handleChatUserSend() {
    const text = elements.chatInputText.value.trim();
    if (!text) return;
    
    elements.chatInputText.value = '';
    
    appendChatMessage(text, "user-msg");
    fetchChatbotReply(text);
}
