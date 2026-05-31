import requests

api_key = "579b464db66ec23bdd000001612f21d486104f0a50bb90c4457df5a5"

url = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"

params = {
    "api-key": api_key,
    "format": "json",
    "limit": 50,
    "filters[state]": "Keralam"
}

headers = {
    "User-Agent": "Mozilla/5.0"
}

response = requests.get(url, params=params, headers=headers)

print("Status Code:", response.status_code)
print(response.text)