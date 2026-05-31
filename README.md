# AgroBudget Kerala 🌿

**AgroBudget Kerala** is a premium, single-page web application designed to help youngsters plan their grocery budgets. The app fetches real-time agricultural mandi prices in Kerala from the official Agmarknet API (data.gov.in) and utilizes a local SQLite database to perform 7-day time-series price forecasts.

---

## 🎨 Application Architecture & Features

### 1. KPI Summary Dashboard
* **Total Budget Editor**: Click directly on the ₹2,000 budget figure to change it. Your remaining budget dynamically adjusts.
* **Remaining Budget Progress**: Translucent progress bar that transitions from **emerald green** to **warning amber** and **critical red** depending on your remaining funds.
* **Trip Logger**: Tracks how many grocery trips you have completed.
* **Spending Score Tracker**: Dynamically grades your spending pattern (Excellent, Good, Warning, or Critical).

### 2. Tab 1: Smart Budget Assistant (Location-Based Allocator)
* Select your location (e.g., Ernakulam) and target allocation budget (e.g., ₹500).
* Select a heuristic (Max Quantity, Balanced Mix, Staples Only, or Fruits Feast).
* The **cheapest-first optimization algorithm** queries prices in that district, sorts them, and allocates quantities of staples (Onion, Potato, Tomato) and produce to maximize the total quantity (weight) of food you can buy within your budget.
* Review the generated basket card grid and add the entire basket to your shopping cart with one click!

### 3. Tab 2: Mandi Finder & 🔮 Price Trend Predictor (ML Model)
* **Single-Price Finder**: Cascade dropdowns to select a District, specific Mandi (market), and Commodity to print an authentic retail checkout report.
* **Price Trend Predictor**: Select a District and Commodity and click "Predict Future Trend".
  * It fits a **Time-Series Ordinary Least Squares (OLS) Linear Regression + Weekly Seasonal Sine Wave** to predict daily prices for the next 7 days.
  * Renders a custom Chart.js Line Chart with a **solid emerald line** for historical prices and a **dashed orange line** for future forecast prices.
  * Generates an actionable recommendation (e.g., *"Prices are expected to rise by 4.2%. Stock up now!"*).
* **All Market Rates Grid**: A filterable and searchable catalog of all products.

### 4. Tab 3: Smart Shopping Cart
* Adjust quantities in 0.5 kg steps and see subtotals update instantly.
* Adjust the **Retail Markup Slider** (10% to 60%) in the header and watch the cart and dashboard recalculate final prices in real-time.
* Completing a purchase deducts the cost from the remaining budget, logs the trip, and **automatically launches the Chef Chatbot** with your purchased items loaded!

### 5. Tab 4: Expense Tracker & Analytics
* **Budget Doughnut Chart**: Visualizes spent vs. remaining funds.
* **Category Breakdown**: Pie chart illustrating spending ratios between Fruits and Vegetables.
* **Trips Timeline**: Line chart showing purchase cost trends across different shopping trips.
* **Smart Savings Tips**: Computes price anomalies (e.g., locating the cheapest market for Tomatoes in Kerala, or suggesting replacing expensive Apples with local Bananas to save the price difference).

### 6. Cooking Guide Chatbot ("Chef Guide Kerala")
* A floating overlay at the bottom-right of the viewport.
* Auto-triggers on checkouts to recommend Kerala recipes (Avial, Thoran, Pazham Pori, Sambar, etc.) using your purchased ingredients.
* Communicates with **Google Gemini (`gemini-2.5-flash`)** if a `GEMINI_API_KEY` is loaded in `.env`.
* Safely falls back to a **local rule-based chef parser** if offline or running without a key, ensuring 100% functionality.

---

## 🛠️ Technical Details & Math

### 1. SQLite Database Schema
The database `grocery_database.db` contains the `daily_prices` table:
```sql
CREATE TABLE daily_prices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    state TEXT,
    district TEXT,
    market TEXT,
    commodity TEXT,
    variety TEXT,
    grade TEXT,
    price_date TEXT, -- YYYY-MM-DD
    min_price REAL,
    max_price REAL,
    modal_price REAL
);
```
*Auto-Seeding*: On first startup, the database is pre-populated with **30 days of realistic daily historical prices** for 9 major commodities across all 14 districts of Kerala.

### 2. Time-Series Forecasting Heuristic (ML Model)
Given historical modal prices $y$ over time steps $x \in \{1, 2, \dots, N\}$:
$$	ext{Slope } m = rac{N \sum (x_i y_i) - \sum x_i \sum y_i}{N \sum x_i^2 - (\sum x_i)^2}$$
$$	ext{Intercept } c = ar{y} - mar{x}$$
To project step $k$ (for the next 7 days):
$$	ext{Predicted Price}(N+k) = m \cdot (N+k) + c + \sigma \cdot 0.5 \cdot \sin\left(rac{2 \pi (N+k)}{7}ight)$$
*where \sigma represents the historical standard deviation (cyclical amplitude).*

---

## 🚀 How to Run the Application

The application is built with a zero-dependency architecture. To start it, run the following command in the project directory:

```bash
python server.py
```

Open your browser and navigate to:
👉 **[http://localhost:8000](http://localhost:8000)**

---

## ⚙️ Configuration (.env)

Create a `.env` file in the root of the project to add your API keys:

```ini
AGMARKNET_API_KEY=your_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
```

*Note: A default fallback Agmarknet API key is pre-configured in the source, so the dashboard runs out of the box even without keys.*
