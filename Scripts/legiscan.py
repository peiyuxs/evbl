import requests
import os
import sys
from dotenv import load_dotenv
load_dotenv()

APIKEY = os.getenv("LEGISCAN_KEY")
LEGI_URL = "https://api.legiscan.com/"

def legiscanGetSearch(state: str, query: str, year=None, page=None):
    """
    Returns various bill information from a simple search query
    Result includes BillID
    """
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

    response = requests.get(LEGI_URL, params=params)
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
    

def legiscanGetBill(bill_id: int):
    """
    Returns the DocID from a BillID
    """
    params = {
        "key": APIKEY,
        "op": "getBill",
        "id": str(bill_id)
    }
    response = requests.get(LEGI_URL, params=params)
    result = response.json()
    if result["status"] != "OK":
        return result

    fixed_texts = []
    texts = result["bill"]["texts"]
    for text in texts:
        fixed_text = {}
        for key, value in text.items():
            fixed_text[key] = value
        fixed_texts.append(fixed_text)

    return fixed_texts


def legiscanGetDoc(doc_id: int):
    """
    Returns the text of a document from a DocID
    """
    params = {
        "key": APIKEY,
        "op": "getBillText",
        "id": str(doc_id)
    }
    response = requests.get(LEGI_URL, params=params)
    result = response.json()
    if result["status"] != "OK":
        return result

    return { "mime": result["text"]["mime"], "b64_text": result["text"]["doc"] }


def docsFromQuery(state, query):
    nj_ev_bills = legiscanGetSearch(sys.argv[1], query)
    bill_texts_metadatas = []
    for bill in nj_ev_bills:
        bill_texts_metadatas.append(legiscanGetBill(bill['bill_id']))
    docs = []
    for bill_texts_metadata in bill_texts_metadatas:
        for bill_text_metadata in bill_texts_metadata:
            docs.append(legiscanGetDoc(bill_text_metadata['doc_id']))
    return docs


def main():
    if (len(sys.argv) < 3):
        return "Please provide a state code and your query"
    query = ""
    for component in sys.argv[2:]: query += component + " "
    return docsFromQuery(sys.argv[1], query)


if __name__ == "__main__":
    print(main())
