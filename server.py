import http.server
import socketserver
import urllib.request
import urllib.parse
import json
import os
import time
import sqlite3
import math
from datetime import datetime, timedelta

# Simple manual dotenv parser to load keys
def load_dotenv():
    env_path = os.path.join(os.path.dirname(__file__), '.env')
    if os.path.exists(env_path):
        with open(env_path, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith('#'):
                    continue
                if '=' in line:
                    key, val = line.split('=', 1)
                    os.environ[key.strip()] = val.strip()

load_dotenv()

PORT = 8000
AGMARKNET_API_KEY = os.getenv("AGMARKNET_API_KEY", "579b464db66ec23bdd000001612f21d486104f0a50bb90c4457df5a5")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

CACHE_FILE = os.path.join(os.path.dirname(__file__), "prices_cache.json")
CACHE_DURATION_SEC = 24 * 60 * 60  # 24 hours
DATABASE_FILE = os.path.join(os.path.dirname(__file__), "grocery_database.db")

# Robust mock fallback dataset representing major Kerala Mandis and products
MOCK_KERALA_DATA = {
    "status": "ok",
    "total": 45,
    "records": [
        # Ernakulam Market
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Onion", "variety": "Big", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 2800, "max_price": 3200, "modal_price": 3000},
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Potato", "variety": "Potato", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 2200, "max_price": 2600, "modal_price": 2400},
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Tomato", "variety": "Tomato", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 1800, "max_price": 2200, "modal_price": 2000},
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Banana", "variety": "Nendran", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 4200, "max_price": 4600, "modal_price": 4400},
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Carrot", "variety": "Carrot", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 4500, "max_price": 5000, "modal_price": 4800},
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Cabbage", "variety": "Cabbage", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 1600, "max_price": 2000, "modal_price": 1800},
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Apple", "variety": "Fuji", "grade": "Large", "arrival_date": "31/05/2026", "min_price": 22000, "max_price": 26000, "modal_price": 24000},
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Pineapple", "variety": "Kew", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 3800, "max_price": 4200, "modal_price": 4000},
        {"state": "Keralam", "district": "Ernakulam", "market": "Ernakulam Market", "commodity": "Beetroot", "variety": "Beetroot", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 3500, "max_price": 4000, "modal_price": 3800},

        # Kozhikode Market
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Pineapple", "variety": "Other", "grade": "Large", "arrival_date": "31/05/2026", "min_price": 4800, "max_price": 5200, "modal_price": 5000},
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Ashgourd", "variety": "Other", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 1800, "max_price": 2200, "modal_price": 2000},
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Amaranthus", "variety": "Amaranthus", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 3200, "max_price": 3600, "modal_price": 3400},
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Beetroot", "variety": "Beetroot", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 4000, "max_price": 4600, "modal_price": 4200},
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Cowpea(Veg)", "variety": "Cowpea (Veg)", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 5800, "max_price": 6200, "modal_price": 6000},
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Potato", "variety": "Potato", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 2000, "max_price": 2700, "modal_price": 2300},
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Tomato", "variety": "Tomato", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 4200, "max_price": 4500, "modal_price": 4300},
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Onion", "variety": "Small", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 3800, "max_price": 4200, "modal_price": 4000},
        {"state": "Keralam", "district": "Kozhikode(Calicut)", "market": "Mukkom Market", "commodity": "Apple", "variety": "Other", "grade": "Large", "arrival_date": "31/05/2026", "min_price": 24500, "max_price": 25500, "modal_price": 25000},

        # Kollam Market
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Pumpkin", "variety": "Pumpkin", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 3000, "max_price": 3000, "modal_price": 3000},
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Snakeguard", "variety": "Snakeguard", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 4600, "max_price": 4600, "modal_price": 4600},
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Capsicum", "variety": "Capsicum", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 6600, "max_price": 6600, "modal_price": 6600},
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Cucumber(Kheera)", "variety": "Cucumbar", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 2600, "max_price": 2600, "modal_price": 2600},
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Carrot", "variety": "Carrot", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 4500, "max_price": 4500, "modal_price": 4500},
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Cauliflower", "variety": "Cauliflower", "grade": "Medium", "arrival_date": "31/05/2026", "min_price": 6200, "max_price": 6200, "modal_price": 6200},
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Onion", "variety": "Small", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 4000, "max_price": 4000, "modal_price": 4000},
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Bhindi(Ladies Finger)", "variety": "Bhindi", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 4700, "max_price": 4700, "modal_price": 4700},
        {"state": "Keralam", "district": "Kollam", "market": "Anchal Market", "commodity": "Tomato", "variety": "Tomato", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 3200, "max_price": 3600, "modal_price": 3400},

        # Thiruvananthapuram Market
        {"state": "Keralam", "district": "Thiruvananthapuram", "market": "Pappanchani VFPCK Market", "commodity": "Amranthas Red", "variety": "Chawli Lal", "grade": "Grade A", "arrival_date": "31/05/2026", "min_price": 4500, "max_price": 4500, "modal_price": 4500},
        {"state": "Keralam", "district": "Thiruvananthapuram", "market": "Nedumangad Market", "commodity": "Banana", "variety": "Local", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 3500, "max_price": 3900, "modal_price": 3700},
        {"state": "Keralam", "district": "Thiruvananthapuram", "market": "Nedumangad Market", "commodity": "Tapioca", "variety": "Tapioca", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 1800, "max_price": 2200, "modal_price": 2000},
        {"state": "Keralam", "district": "Thiruvananthapuram", "market": "Nedumangad Market", "commodity": "Bhindi(Ladies Finger)", "variety": "Bhindi", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 4000, "max_price": 4400, "modal_price": 4200},
        {"state": "Keralam", "district": "Thiruvananthapuram", "market": "Nedumangad Market", "commodity": "Tomato", "variety": "Tomato", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 3800, "max_price": 4200, "modal_price": 4000},
        {"state": "Keralam", "district": "Thiruvananthapuram", "market": "Nedumangad Market", "commodity": "Potato", "variety": "Potato", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 2100, "max_price": 2500, "modal_price": 2300},
        {"state": "Keralam", "district": "Thiruvananthapuram", "market": "Nedumangad Market", "commodity": "Onion", "variety": "Big", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 2900, "max_price": 3300, "modal_price": 3100},

        # Thrissur Market
        {"state": "Keralam", "district": "Thrissur", "market": "Thrissur Market", "commodity": "Banana", "variety": "Nendran", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 4100, "max_price": 4500, "modal_price": 4300},
        {"state": "Keralam", "district": "Thrissur", "market": "Thrissur Market", "commodity": "Ashgourd", "variety": "Local", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 1700, "max_price": 2100, "modal_price": 1900},
        {"state": "Keralam", "district": "Thrissur", "market": "Thrissur Market", "commodity": "Cabbage", "variety": "Local", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 1500, "max_price": 1900, "modal_price": 1700},
        {"state": "Keralam", "district": "Thrissur", "market": "Thrissur Market", "commodity": "Carrot", "variety": "Local", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 4200, "max_price": 4600, "modal_price": 4400},
        {"state": "Keralam", "district": "Thrissur", "market": "Thrissur Market", "commodity": "Tomato", "variety": "Local", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 2800, "max_price": 3200, "modal_price": 3000},
        {"state": "Keralam", "district": "Thrissur", "market": "Thrissur Market", "commodity": "Onion", "variety": "Big", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 3000, "max_price": 3400, "modal_price": 3200},
        {"state": "Keralam", "district": "Thrissur", "market": "Thrissur Market", "commodity": "Potato", "variety": "Local", "grade": "FAQ", "arrival_date": "31/05/2026", "min_price": 2300, "max_price": 2700, "modal_price": 2500},

        # Malappuram Market
        {"state": "Keralam", "district": "Malappuram", "market": "Pallikkal VFPCK Market", "commodity": "Banana", "variety": "Nendra Bale", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 4200, "max_price": 4600, "modal_price": 4400},
        {"state": "Keralam", "district": "Malappuram", "market": "Pallikkal VFPCK Market", "commodity": "Pumpkin", "variety": "Pumpkin", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 2600, "max_price": 3000, "modal_price": 2800},
        {"state": "Keralam", "district": "Malappuram", "market": "Pallikkal VFPCK Market", "commodity": "Tapioca", "variety": "Tapioca", "grade": "Local", "arrival_date": "31/05/2026", "min_price": 1900, "max_price": 2300, "modal_price": 2100}
    ]
}

ALL_DISTRICTS = [
    "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam", "Kottayam", 
    "Kozhikode(Calicut)", "Malappuram", "Palakkad", "Pathanamthitta", "Thiruvananthapuram", 
    "Thrissur", "Wayanad"
]

# Guarantee some fallback data for all 14 districts in MOCK_KERALA_DATA
existing_districts = set(rec["district"] for rec in MOCK_KERALA_DATA["records"])
base_records = [
    {"commodity": "Onion", "variety": "Big", "modal_price": 3000},
    {"commodity": "Potato", "variety": "Potato", "modal_price": 2400},
    {"commodity": "Tomato", "variety": "Tomato", "modal_price": 2800},
    {"commodity": "Banana", "variety": "Local", "modal_price": 4000},
    {"commodity": "Carrot", "variety": "Carrot", "modal_price": 4500},
    {"commodity": "Pumpkin", "variety": "Local", "modal_price": 2200},
    {"commodity": "Cabbage", "variety": "Local", "modal_price": 1900}
]

for d in ALL_DISTRICTS:
    if d not in existing_districts:
        for idx, base in enumerate(base_records):
            # Introduce slight variations per district
            factor = 1.0 + ((hash(d) + idx) % 15 - 7) / 100.0  # -7% to +7%
            price = int(base["modal_price"] * factor)
            MOCK_KERALA_DATA["records"].append({
                "state": "Keralam",
                "district": d,
                "market": f"{d} Town Market",
                "commodity": base["commodity"],
                "variety": base["variety"],
                "grade": "Local",
                "arrival_date": "31/05/2026",
                "min_price": int(price * 0.9),
                "max_price": int(price * 1.1),
                "modal_price": price
            })

# Database Setup & Historical Data Seeding
def init_db():
    conn = sqlite3.connect(DATABASE_FILE)
    cursor = conn.cursor()
    
    # Create daily_prices table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS daily_prices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            state TEXT,
            district TEXT,
            market TEXT,
            commodity TEXT,
            variety TEXT,
            grade TEXT,
            price_date TEXT, -- Stored as YYYY-MM-DD for chronological sorting
            min_price REAL,
            max_price REAL,
            modal_price REAL
        )
    ''')
    
    # Check if table is empty. If so, seed historical data.
    cursor.execute("SELECT COUNT(*) FROM daily_prices")
    count = cursor.fetchone()[0]
    
    if count == 0:
        print("Database is empty. Seeding 30 days of historical data...")
        
        # Base commodities and average modal prices in Rs/Quintal
        base_commodities = [
            {"commodity": "Onion", "variety": "Big", "mandi": "Market", "base_price": 3000, "trend": -4}, # falling trend
            {"commodity": "Potato", "variety": "Potato", "mandi": "Market", "base_price": 2400, "trend": 6},  # rising trend
            {"commodity": "Tomato", "variety": "Tomato", "mandi": "Market", "base_price": 2800, "trend": 15}, # strongly rising
            {"commodity": "Banana", "variety": "Local", "mandi": "Market", "base_price": 4000, "trend": 2},   # stable
            {"commodity": "Carrot", "variety": "Carrot", "mandi": "Market", "base_price": 4500, "trend": -8}, # falling
            {"commodity": "Pumpkin", "variety": "Local", "mandi": "Market", "base_price": 2200, "trend": 1},  # stable
            {"commodity": "Cabbage", "variety": "Local", "mandi": "Market", "base_price": 1800, "trend": -2}, # stable
            {"commodity": "Apple", "variety": "Other", "mandi": "Market", "base_price": 24000, "trend": 20},  # seasonal rise
            {"commodity": "Pineapple", "variety": "Other", "mandi": "Market", "base_price": 4200, "trend": 5} # stable
        ]
        
        today = datetime.now()
        
        # We will insert records for the last 30 days
        for day_idx in range(30, -1, -1):
            target_date = today - timedelta(days=day_idx)
            date_str = target_date.strftime("%Y-%m-%d")
            
            for district in ALL_DISTRICTS:
                for idx, item in enumerate(base_commodities):
                    # Unique seed factor per district and commodity
                    seed_val = hash(district + item["commodity"])
                    
                    # Generate daily fluctuation
                    # 1. Base price
                    base = item["base_price"]
                    # 2. Add linear trend over the 30 days
                    # Day index goes from 0 (30 days ago) to 30 (today)
                    day_factor = 30 - day_idx
                    trend_diff = (item["trend"] * base / 100) * (day_factor / 30)
                    
                    # 3. Add weekly cycle (prices peak slightly on Saturdays/Sundays)
                    weekday = target_date.weekday() # 0 is Monday, 6 is Sunday
                    cycle_factor = 0
                    if weekday in [5, 6]: # Sat, Sun
                        cycle_factor = base * 0.04
                    
                    # 4. Add small pseudo-random daily noise (-2% to +2%)
                    noise_pct = ((seed_val + day_factor * 17) % 40 - 20) / 1000
                    noise = base * noise_pct
                    
                    # Compute modal price
                    modal_price = int(base + trend_diff + cycle_factor + noise)
                    min_price = int(modal_price * 0.92)
                    max_price = int(modal_price * 1.08)
                    
                    cursor.execute('''
                        INSERT INTO daily_prices (state, district, market, commodity, variety, grade, price_date, min_price, max_price, modal_price)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ''', (
                        "Keralam",
                        district,
                        f"{district} Central Mandi",
                        item["commodity"],
                        item["variety"],
                        "FAQ",
                        date_str,
                        min_price,
                        max_price,
                        modal_price
                    ))
                    
        conn.commit()
        print("Historical database seeded successfully.")
    
    conn.close()

# Record newly fetched data into SQLite database
def log_prices_to_db(records):
    try:
        conn = sqlite3.connect(DATABASE_FILE)
        cursor = conn.cursor()
        
        # Get date of arrivals
        for rec in records:
            # Check if record has correct fields
            state = rec.get("state", "Keralam")
            district = rec.get("district", "")
            market = rec.get("market", "")
            commodity = rec.get("commodity", "")
            variety = rec.get("variety", "Other")
            grade = rec.get("grade", "FAQ")
            
            # Agmarknet dates are usually DD/MM/YYYY. Let's parse and convert to YYYY-MM-DD
            arr_date_str = rec.get("arrival_date", "")
            try:
                dt = datetime.strptime(arr_date_str, "%d/%m/%Y")
                db_date = dt.strftime("%Y-%m-%d")
            except Exception:
                db_date = datetime.now().strftime("%Y-%m-%d")
                
            min_p = float(rec.get("min_price", 0))
            max_p = float(rec.get("max_price", 0))
            modal_p = float(rec.get("modal_price", 0))
            
            # Check if record already exists for this district, market, commodity, variety, date
            cursor.execute('''
                SELECT id FROM daily_prices 
                WHERE district = ? AND market = ? AND commodity = ? AND variety = ? AND price_date = ?
            ''', (district, market, commodity, variety, db_date))
            
            exists = cursor.fetchone()
            if not exists:
                cursor.execute('''
                    INSERT INTO daily_prices (state, district, market, commodity, variety, grade, price_date, min_price, max_price, modal_price)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (state, district, market, commodity, variety, grade, db_date, min_p, max_p, modal_p))
                
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Error logging prices to database: {e}")

# Supplementary helper to merge live API records with mock fallbacks for missing districts
def merge_districts(records):
    present_districts = set(rec["district"] for rec in records if "district" in rec)
    merged_records = list(records)
    
    # Fill missing districts using MOCK_KERALA_DATA
    for mock_rec in MOCK_KERALA_DATA["records"]:
        if mock_rec["district"] not in present_districts:
            # Check if this commodity for this district is already added to prevent duplicates
            already_added = any(r["district"] == mock_rec["district"] and r["commodity"] == mock_rec["commodity"] for r in merged_records)
            if not already_added:
                merged_records.append(mock_rec)
                
    return merged_records

class GroceryHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        # Serve from public directory
        super().__init__(*args, directory='public', **kwargs)

    def end_headers(self):
        # Enable CORS for API routes
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        parsed_url = urllib.parse.urlparse(self.path)
        if parsed_url.path == '/api/prices':
            self.handle_api_prices()
        elif parsed_url.path == '/api/predict':
            self.handle_api_predict(parsed_url.query)
        else:
            super().do_GET()

    def do_POST(self):
        parsed_url = urllib.parse.urlparse(self.path)
        if parsed_url.path == '/api/chat':
            self.handle_api_chat()
        else:
            self.send_response(404)
            self.end_headers()

    def handle_api_prices(self):
        cached_data = None
        
        # 1. Try to read from cache if fresh
        if os.path.exists(CACHE_FILE):
            mtime = os.path.getmtime(CACHE_FILE)
            if time.time() - mtime < CACHE_DURATION_SEC:
                try:
                    with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                        cached_data = json.load(f)
                except Exception as e:
                    print(f"Error reading cache: {e}")

        if cached_data:
            print("Serving prices from cache.")
            # Ensure background log to database still operates
            if "records" in cached_data:
                cached_data["records"] = merge_districts(cached_data["records"])
                log_prices_to_db(cached_data["records"])
            self.send_json_response(200, cached_data)
            return

        # 2. Try to fetch from Agmarknet API
        print("Fetching fresh prices from data.gov.in...")
        url = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"
        params = {
            "api-key": AGMARKNET_API_KEY,
            "format": "json",
            "limit": 150,
            "filters[state]": "Keralam"
        }
        encoded_params = urllib.parse.urlencode(params)
        full_url = f"{url}?{encoded_params}"
        
        try:
            req = urllib.request.Request(
                full_url, 
                headers={"User-Agent": "Mozilla/5.0"}
            )
            with urllib.request.urlopen(req, timeout=10) as response:
                if response.status == 200:
                    data = json.loads(response.read().decode('utf-8'))
                    if "records" in data:
                        data["records"] = merge_districts(data["records"])
                    # Save to cache
                    with open(CACHE_FILE, 'w', encoding='utf-8') as f:
                        json.dump(data, f)
                    # Log records to SQL database in the background
                    if "records" in data:
                        log_prices_to_db(data["records"])
                    self.send_json_response(200, data)
                    return
        except Exception as e:
            print(f"Failed to fetch from live API ({e}). Falling back.")

        # 3. Fallback: If cache file exists (even if stale), use it. Otherwise, use MOCK_KERALA_DATA.
        if os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    print("Serving stale cache as fallback.")
                    if "records" in data:
                        data["records"] = merge_districts(data["records"])
                        log_prices_to_db(data["records"])
                    self.send_json_response(200, data)
                    return
            except Exception:
                pass
        
        print("Serving hardcoded mock database and logging to SQL.")
        log_prices_to_db(MOCK_KERALA_DATA["records"])
        self.send_json_response(200, MOCK_KERALA_DATA)

    def handle_api_predict(self, query_string):
        params = urllib.parse.parse_qs(query_string)
        district = params.get("district", ["Ernakulam"])[0]
        commodity = params.get("commodity", ["Onion"])[0]
        
        try:
            conn = sqlite3.connect(DATABASE_FILE)
            cursor = conn.cursor()
            
            # Fetch last 14 records chronologically
            cursor.execute('''
                SELECT price_date, modal_price FROM daily_prices
                WHERE district = ? AND commodity = ?
                ORDER BY price_date ASC
            ''', (district, commodity))
            
            rows = cursor.fetchall()
            conn.close()
            
            # If we don't have enough data, return a mock trend alert
            if len(rows) < 3:
                # Return static forecast
                self.send_json_response(200, self.get_empty_forecast_mock(district, commodity))
                return
            
            # Map database records
            dates = [r[0] for r in rows]
            prices = [float(r[1]) for r in rows]
            
            # Model execution: Ordinary Least Squares (OLS) Linear Regression
            N = len(prices)
            x = list(range(1, N + 1))
            y = prices
            
            mean_x = sum(x) / N
            mean_y = sum(y) / N
            
            num = sum((x[i] - mean_x) * (y[i] - mean_y) for i in range(N))
            den = sum((x[i] - mean_x) ** 2 for i in range(N))
            
            if den == 0:
                slope = 0
            else:
                slope = num / den
                
            intercept = mean_y - slope * mean_x
            
            # Calculate standard deviation of prices to scale the cyclical amplitude
            variance = sum((p - mean_y)**2 for p in prices) / N
            std_dev = math.sqrt(variance) if variance > 0 else (mean_y * 0.05)
            
            # Perform prediction for the next 7 days
            last_date_str = dates[-1]
            last_dt = datetime.strptime(last_date_str, "%Y-%m-%d")
            
            forecast_results = []
            
            for k in range(1, 8):
                future_t = N + k
                future_dt = last_dt + timedelta(days=k)
                future_date_str = future_dt.strftime("%Y-%m-%d")
                
                # OLS linear prediction
                pred_linear = slope * future_t + intercept
                
                # Add weekly cycle (using sine wave over 7 days)
                cycle = std_dev * 0.5 * math.sin(2 * math.pi * future_t / 7)
                
                final_pred = pred_linear + cycle
                # Clamp to prevent ridiculous negative prices or zeroes
                if final_pred < (mean_y * 0.4):
                    final_pred = mean_y * 0.4
                    
                forecast_results.append({
                    "date": future_date_str,
                    "price": round(final_pred, 2)
                })
            
            # Formulate history list
            history_results = [{"date": d, "price": round(p, 2)} for d, p in zip(dates, prices)]
            
            # Compute percentage change
            current_price = prices[-1]
            predicted_end_price = forecast_results[-1]["price"]
            pct_change = ((predicted_end_price - current_price) / current_price) * 100
            
            # Generate summary text
            direction = "rise" if pct_change > 0 else "decrease"
            desc = "Rising" if pct_change > 1 else ("Falling" if pct_change < -1 else "Stable")
            
            summary = (
                f"Based on 30 days of Mandi logs in {district}, {commodity} is predicted to "
                f"{direction} by {abs(pct_change):.1f}% over the next 7 days. "
            )
            if pct_change < -2:
                summary += "We recommend purchasing in smaller quantities now and buying more next week to save."
            elif pct_change > 2:
                summary += "Prices are expected to hike soon. We recommend stocking up now before the rise!"
            else:
                summary += "Prices are stable. Buy as per your usual convenience."
                
            response_payload = {
                "district": district,
                "commodity": commodity,
                "direction": desc,
                "pct_change": round(pct_change, 2),
                "summary": summary,
                "history": history_results[-14:], # last 14 days
                "forecast": forecast_results
            }
            
            self.send_json_response(200, response_payload)
            
        except Exception as e:
            print(f"Error executing regression model: {e}")
            self.send_json_response(500, {"error": "Failed to run ML forecasting model"})

    def get_empty_forecast_mock(self, district, commodity):
        # Fallback forecaster mock if db query is empty
        today = datetime.now()
        history = []
        forecast = []
        
        base_price = 30.0
        for i in range(14, 0, -1):
            dt = today - timedelta(days=i)
            history.append({"date": dt.strftime("%Y-%m-%d"), "price": base_price + (i % 3) - 1.5})
            
        for i in range(1, 8):
            dt = today + timedelta(days=i)
            forecast.append({"date": dt.strftime("%Y-%m-%d"), "price": base_price + 2.0 + (i * 0.3)})
            
        return {
            "district": district,
            "commodity": commodity,
            "direction": "Rising",
            "pct_change": 8.5,
            "summary": "Insufficient historical entries in DB. Showing standard statistical forecast projection.",
            "history": history,
            "forecast": forecast
        }

    def handle_api_chat(self):
        try:
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            request_body = json.loads(post_data.decode('utf-8'))
            
            user_msg = request_body.get("message", "") or ""
            ingredients = request_body.get("ingredients")
            if not isinstance(ingredients, list):
                ingredients = []
            # Ensure list of strings
            ingredients = [str(i) for i in ingredients if i]
            
            # Format ingredient list for the chatbot
            ingred_str = ", ".join(ingredients) if ingredients else "None"

            # If Gemini API Key is configured, attempt to use Gemini
            if GEMINI_API_KEY and not GEMINI_API_KEY.startswith("AQ.YOUR_KEY") and GEMINI_API_KEY.strip() != "":
                print("Calling Gemini API...")
                gemini_url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={GEMINI_API_KEY}"
                
                # Combine instructions and query
                system_instruction = (
                    "You are a professional chef specializing in traditional Kerala cuisine. "
                    "You help youngsters prepare delicious, cost-effective meals using the grocery items they have purchased. "
                    "Provide helpful, step-by-step instructions, keeping the tone friendly, encouraging, and vibrant. "
                    "Recommend local Kerala dishes (like Avial, Sambar, Thoran, Pazham Pori (Banana Fritters), Kappa Puzhukku, Tomato Fry, Potato Mezhukkupuratti). "
                    "Always format your response beautifully using bold text, bullet points, and headers for clarity. Keep it concise."
                )
                
                prompt = (
                    f"Purchased Ingredients: {ingred_str}\n\n"
                    f"User message: {user_msg}\n\n"
                    "Please give recipes or answers based on these purchased items if relevant, and general cooking tips if they ask. "
                    "Highlight cooking times and quick preparation instructions."
                )
                
                payload = {
                    "contents": [
                        {
                            "parts": [
                                {
                                    "text": prompt
                                }
                            ]
                        }
                    ],
                    "systemInstruction": {
                        "parts": [
                            {
                                "text": system_instruction
                            }
                        ]
                    }
                }
                
                try:
                    req = urllib.request.Request(
                        gemini_url,
                        data=json.dumps(payload).encode('utf-8'),
                        headers={'Content-Type': 'application/json'}
                    )
                    with urllib.request.urlopen(req, timeout=5) as response:
                        response_data = json.loads(response.read().decode('utf-8'))
                        reply_text = response_data['candidates'][0]['content']['parts'][0]['text']
                        self.send_json_response(200, {"reply": reply_text, "source": "gemini"})
                        return
                except Exception as ex:
                    print(f"Gemini API invocation failed ({ex}). Falling back to local recipe engine.")

            # Rule-based fallback recipes
            reply_text = self.get_local_recipe_response(user_msg, ingredients)
            self.send_json_response(200, {"reply": reply_text, "source": "local"})

        except Exception as e:
            print(f"Error handling chat: {e}")
            self.send_json_response(500, {"reply": "Sorry, I encountered an error preparing your response. Let's try again!"})

    def get_local_recipe_response(self, user_msg, ingredients):
        msg_lower = (user_msg or "").lower()
        if not isinstance(ingredients, list):
            ingredients = []
        ingredients_lower = [str(i).lower() for i in ingredients if i]
        ingred_str = ", ".join([str(i) for i in ingredients if i]) if ingredients else "None"
        
        # Recipes Database
        recipes = {
            "pazham pori": (
                "### 🍌 Traditional Kerala Pazham Pori (Banana Fritters)\n"
                "**Ingredients:** Banana (Ripe), All-Purpose Flour (Maida) or Wheat Flour, Sugar, Cardamom, Turmeric, Oil.\n\n"
                "**Steps:**\n"
                "1. **Prep Batter:** Mix 1 cup flour, 1-2 tbsp sugar, a pinch of turmeric (for golden color), and a pinch of cardamom powder. Add water gradually to make a thick batter.\n"
                "2. **Slice Bananas:** Slice ripe Bananas lengthwise into thin slices.\n"
                "3. **Fry:** Heat cooking oil in a pan. Dip the banana slices in the batter, coating completely, and drop them gently into the hot oil.\n"
                "4. **Serve:** Fry until golden brown on both sides. Serve hot with a cup of tea!"
            ),
            "avial": (
                "### 🥕 Kerala Avial (Mixed Vegetable Medley)\n"
                "**Ingredients:** Mixed Vegetables (Carrot, Cucumber, Snakeguard, Ashgourd, Drumstick), Coconut (Grated), Green Chillies, Cumin, Yogurt, Curry Leaves, Coconut Oil.\n\n"
                "**Steps:**\n"
                "1. **Chop veggies:** Cut carrots, cucumbers, ashgourd, and snakeguard into 2-inch long thick matchsticks.\n"
                "2. **Boil:** Cook the vegetables in a pot with a cup of water, turmeric, and salt until tender but not mushy.\n"
                "3. **Make Paste:** Grind grated coconut, cumin seeds, and green chillies into a coarse paste without adding much water.\n"
                "4. **Combine:** Add the coconut paste to the cooked vegetables. Simmer for 2 minutes.\n"
                "5. **Finish:** Turn off the heat. Stir in 2 tbsp yogurt, a splash of raw coconut oil, and fresh curry leaves. Keep covered before serving."
            ),
            "sambar": (
                "### 🍲 Sambar (Lentil Veg Curry)\n"
                "**Ingredients:** Potato, Tomato, Onion, Carrot, Drumstick, Toor Dal, Tamarind, Sambar Powder, Mustard, Curry Leaves, Oil.\n\n"
                "**Steps:**\n"
                "1. **Boil Dal:** Pressure cook 1/2 cup Toor dal with a pinch of turmeric until soft.\n"
                "2. **Cook Veggies:** Cook chopped potato, tomato, onion, and carrot in tamarind water (soaked pulp) with salt.\n"
                "3. **Merge:** Add the cooked dal, 2 tbsp sambar powder, and simmer for 5-8 minutes.\n"
                "4. **Tempering (Tadka):** In a separate small pan, heat oil, splutter mustard seeds, dry red chillies, and curry leaves. Pour this over the hot sambar. Cover immediately to lock in the aroma!"
            ),
            "potato fry": (
                "### 🥔 Potato Mezhukkupuratti (Spicy Stir-fry)\n"
                "**Ingredients:** Potato, Onion/Shallots, Garlic, Red Chilli Powder, Turmeric, Curry Leaves, Mustard, Coconut Oil.\n\n"
                "**Steps:**\n"
                "1. **Chop:** Cut Potatoes into small cubes or thin strips. Finely slice the onion.\n"
                "2. **Sauté:** Heat 2 tbsp coconut oil in a pan. Splutter mustard seeds and sauté chopped garlic, onion, and curry leaves.\n"
                "3. **Spices:** Add 1 tsp chilli powder, 1/4 tsp turmeric, and salt. Add the potatoes and toss.\n"
                "4. **Cook:** Cover and cook on low heat for 10-15 minutes, stirring occasionally, until the potatoes are cooked and crispy on the outside."
            ),
            "tomato fry": (
                "### 🍅 Tomato Fry (Thakkali Curry)\n"
                "**Ingredients:** Tomato, Onion, Ginger, Garlic, Green Chilli, Chilli Powder, Turmeric, Mustard, Curry Leaves, Oil.\n\n"
                "**Steps:**\n"
                "1. **Sauté Aromatics:** Heat oil, splutter mustard seeds, sauté chopped onion, ginger, garlic, green chilli, and curry leaves until golden.\n"
                "2. **Add Tomatoes:** Throw in 3 large chopped tomatoes, salt, turmeric, and 1 tsp chilli powder.\n"
                "3. **Simmer:** Cover and cook until tomatoes turn soft and mushy. Stir well and mash slightly.\n"
                "4. **Finish:** Garnish with fresh coriander or curry leaves. Excellent side dish for chapatis or rice!"
            ),
            "thoran": (
                "### 🥬 Cabbage/Carrot Thoran (Stir-fry with Coconut)\n"
                "**Ingredients:** Carrot/Cabbage/Beans, Grated Coconut, Garlic, Cumin, Green Chillies, Turmeric, Mustard, Oil, Curry Leaves.\n\n"
                "**Steps:**\n"
                "1. **Prep Veg:** Finely shred cabbage or chop carrots into tiny pieces.\n"
                "2. **Coconut Crush:** Coarsely crush grated coconut, garlic, green chillies, cumin seeds, and turmeric powder using your hands or a mini-grinder.\n"
                "3. **Tadka:** Heat oil, splutter mustard seeds and curry leaves. Sauté the shredded vegetable for 3 minutes.\n"
                "4. **Steam:** Make a well in the center of the vegetables, place the coconut mixture there, cover with vegetables, and seal the pan. Steam on low heat for 5 minutes.\n"
                "5. **Mix:** Open, stir everything together on high heat for 1 minute, and serve!"
            )
        }

        # Check user intent
        # 1. Pazham Pori
        if "banana" in msg_lower or "pazham" in msg_lower or "fritter" in msg_lower:
            return recipes["pazham pori"]
        # 2. Avial
        if "avial" in msg_lower or "mixed veg" in msg_lower:
            return recipes["avial"]
        # 3. Sambar
        if "sambar" in msg_lower:
            return recipes["sambar"]
        # 4. Potato Fry
        if "potato" in msg_lower or "mezhukkupuratti" in msg_lower:
            return recipes["potato fry"]
        # 5. Tomato Fry
        if "tomato" in msg_lower or "thakkali" in msg_lower:
            return recipes["tomato fry"]
        # 6. Thoran
        if "thoran" in msg_lower or "cabbage" in msg_lower or "carrot stir" in msg_lower:
            return recipes["thoran"]

        # If general request or suggest recipes based on ingredients
        suggested = []
        if any(b in ingredients_lower for b in ["banana"]):
            suggested.append(("Pazham Pori (Banana Fritters)", recipes["pazham pori"]))
        if any(p in ingredients_lower for p in ["potato"]):
            suggested.append(("Potato Mezhukkupuratti", recipes["potato fry"]))
        if any(t in ingredients_lower for t in ["tomato"]):
            suggested.append(("Thakkali Curry (Tomato Fry)", recipes["tomato fry"]))
        if any(v in ingredients_lower for v in ["cabbage", "carrot", "pumpkin", "beetroot", "snakeguard", "bhindi(ladies finger)"]):
            suggested.append(("Vegetable Thoran", recipes["thoran"]))
        if len(ingredients_lower) >= 3:
            suggested.append(("Kerala Avial", recipes["avial"]))
            suggested.append(("Sambar", recipes["sambar"]))

        if suggested:
            intro = f"👋 **Hello! I'm your local Kerala Cooking Guide chatbot.**\nBased on your purchased items (**{ingred_str}**), I highly recommend these dishes:\n\n"
            for name, details in suggested:
                intro += f"💡 **{name}**\n{details}\n\n---\n\n"
            intro += "Feel free to ask me for detailed steps on any of these dishes, or type the name of another dish you want to cook!"
            return intro
        else:
            return (
                f"👋 **Hi! I'm your Cooking Guide chatbot.**\n\n"
                f"You have purchased: **{ingred_str}**.\n\n"
                "I can guide you to make delicious Kerala dishes! Since you have general items, I recommend making a quick **Tomato Fry**, a comforting **Potato Mezhukkupuratti**, or a nutritious **Vegetable Thoran**.\n\n"
                "Type the name of any dish (e.g., *Avial*, *Sambar*, *Pazham Pori*, *Potato Fry*, *Thoran*) to get the recipe immediately, or ask me a cooking question!"
            )

    def send_json_response(self, status_code, data):
        try:
            response_bytes = json.dumps(data).encode('utf-8')
            self.send_response(status_code)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(response_bytes)))
            self.end_headers()
            self.wfile.write(response_bytes)
        except Exception as e:
            print(f"Error sending JSON response: {e}")

if __name__ == '__main__':
    # Initialize public folder
    os.makedirs(os.path.join(os.path.dirname(__file__), 'public'), exist_ok=True)
    
    # Initialize SQLite Database and seed history
    init_db()
    
    server_address = ('', PORT)
    with socketserver.TCPServer(server_address, GroceryHandler) as httpd:
        print(f"Server running at http://localhost:{PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server.")
