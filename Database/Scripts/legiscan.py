from urllib import response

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
    Data Returned:
    [
        {
            "title"
            "relevance"
            "bill_number"
            "bill_id"
            "text_url"
            "last_action_date"
        }
    ]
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
    Returns Listed Document Info From BillID
    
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

    if (result["status"] == "OK"):
        return result["bill"]
    return None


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
    ev_bills = legiscanGetSearch(state, query)
    if isinstance(ev_bills, dict):
        return ev_bills

    for bill in ev_bills:
        bill_details = legiscanGetBill(bill["bill_id"])
        if "texts" not in bill_details:
            return bill_details
        bill.update(bill_details)

    for bill in ev_bills:
        for bill_text in bill["texts"]:
            document = legiscanGetDoc(bill_text["doc_id"])
            if "b64_text" not in document:
                return document
            bill_text["doc"] = document

    return ev_bills

def conformLegiscanDocsToPolicyFormat(legiscan_docs, state=None):
    """
    Converts the Legiscan document format to the Policy format used in the database.
    Includes the first text result and its mime type in each policy.
    """
    policies = []
    for doc in legiscan_docs:
        bill_state = doc.get("state") or state or ""
        bill_number = str(doc.get("bill_number") or "")
        policy_title = str(doc.get("title") or "")
        description = str(doc.get("description") or "")

        normalized_title = " ".join(policy_title.split()).rstrip(".!?").casefold()
        normalized_description = " ".join(description.split()).rstrip(".!?").casefold()
        if bill_number and normalized_title and normalized_title == normalized_description:
            state_names = {"CA": "California", "NJ": "New Jersey"}
            bill_prefix = bill_number.upper()
            if bill_prefix.startswith(("AB", "A")):
                bill_type = "Assembly Bill"
            elif bill_prefix.startswith(("SB", "S")):
                bill_type = "Senate Bill"
            else:
                bill_type = "Bill"
            policy_title = " ".join(
                part for part in [state_names.get(bill_state.upper(), bill_state), bill_type, bill_number]
                if part
            )

        first_text = None
        first_mime = ""
        if "texts" in doc and doc["texts"]:
            for text_entry in doc["texts"]:
                if "doc" in text_entry and text_entry["doc"] is not None:
                    first_text = text_entry["doc"].get("b64_text")
                    first_mime = text_entry["doc"].get("mime", "")
                    break

        policy = {
            "doc_type": "bill",
            "title": policy_title,
            "description": description,
            "status": str(doc.get("status") or ""),
            "last_action_date": str(doc.get("last_action_date") or ""),
            "effective_date": str(doc.get("effective_date") or ""),
            "enacted_date": str(doc.get("enacted_date") or ""),
            "jurisdiction": {
                "level": "state",
                "state": bill_state,
                "county": "",
                "municipality": ""
            },
            "identifiers": {
                "official_num": bill_number,
                "bill_num": bill_number,
                "regulation_num": ""
            },
            "source": {
                "source_name": "LegiScan",
                "source_type": "API",
                "source_url": doc.get("url") or ""
            },
            "data": {
                "text": first_text,
                "mime": first_mime,
            },
        }
        policies.append(policy)
    return policies


def sendPoliciesToEVBL(policies):
    """
    Sends the policies to the EVBL API.
    """
    evbl_url = os.getenv("EVBL_URL")
    if not evbl_url:
        raise ValueError("EVBL_URL environment variable is not set.")

    endpoint = f"{evbl_url}/policies"
    headers = {"Content-Type": "application/json"}
    responses = []
    for policy in policies:
        print(f"Sending policy: {policy['title']} to EVBL API at {endpoint}")
        response = requests.post(endpoint, json=policy, headers=headers)
        responses.append(response)
        if response.status_code != 200:
            raise Exception(f"Failed to send policies to EVBL. Status code: {response.status_code}, Response: {response.text}")

    return [response.json() for response in responses]


def QueryAndSendPoliciesToEVBL(state, query):
    """
    Queries LegiScan for policies based on the state and query, conforms them to the policy format,
    and sends them to the EVBL API.
    """
    docs = docsFromQuery(state, query)
    if isinstance(docs, dict) and docs.get("status") != "OK":
        raise Exception(f"Error querying LegiScan: {docs}")

    policies = conformLegiscanDocsToPolicyFormat(docs, state=state)
    return sendPoliciesToEVBL(policies)


def main():
    if (len(sys.argv) < 3):
        return "Please provide a state code and your query"
    query = ""
    for component in sys.argv[2:]: query += component + " "
    print(f"Searching for policies in {sys.argv[1]} with query: {query.strip()}")
    responses = QueryAndSendPoliciesToEVBL(sys.argv[1], query.strip())
    return responses


if __name__ == "__main__":
    print(main())
