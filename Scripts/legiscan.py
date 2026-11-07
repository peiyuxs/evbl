import requests
import os
from dotenv import load_dotenv
load_dotenv()

APIKEY = os.getenv("LEGISCAN_KEY")

def legiscanGetSearch(state: str, query: str, year=None, page=None):
    params = {
        "key": APIKEY,
        "op": "getSearch",
        "state": state,
        "query": query,
    }
    if year is not None:
        params["year"] = year
    if page is not None:
        params["page"] = page

    response = requests.get("https://api.legiscan.com/", params=params)
    result = response.json()
    if result["status"] != "OK":
        return result

    relevant_properties = {
        "title",
        "relevance",
        "bill_number",
        "bill_id",
        "text_url",
        "last_action_date",
    }
    search_results = result["searchresult"]
    if isinstance(search_results, dict):
        entries = [entry for key, entry in search_results.items() if key != "summary"]
    else:
        entries = search_results

    return [
        {key: entry[key] for key in relevant_properties if key in entry}
        for entry in entries
        if isinstance(entry, dict)
    ]
    


def main():
    nj_ev_bills = legiscanGetSearch("NJ", "Electric Vehicle Battery")
    for bill in nj_ev_bills:
        print(bill['title'])

if __name__ == "__main__":
    main()
