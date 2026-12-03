import base64
import sys
from google import genai
from dotenv import load_dotenv
import requests
load_dotenv()
import os

# Initialize the client (automatically picks up GEMINI_API_KEY from environment)
class ChatGPT:
    client = genai.Client(api_key=os.getenv("GEMINI_KEY"))
    model = "gemini-3.5-flash-lite"

def _prompt(use_case: str) -> str:
    return (
        f"Please summarize the follow document specifically for this use case: {use_case}."
        "Focus on extracting key points, revelant policies, regulations, and timelines."
        "Structure the response with clear sections. Shape as an HTML file."
    )

def summary_b64(content_b64: str, use_case: str):
    content = base64.b64decode(content_b64)
    return ChatGPT.client.models.generate_content(
        model=ChatGPT.model,
        contents=[content, _prompt(use_case)]
    )


def summary_raw(content: str, use_case: str):
    return ChatGPT.client.models.generate_content(
        model=ChatGPT.model,
        contents=[content, _prompt(use_case)]
    )

def convert_policy(policy_id: str, usecase: str) -> dict:
    evbl_url = os.getenv("EVBL_URL")
    policy_route = f"{evbl_url}/policies/{policy_id}"
    policy = requests.get(policy_route)
    if policy.status_code != 200:
        raise ValueError(f"Failed to retrieve policy {policy_id}")

    policy_data = policy.json().get("data")
    if policy_data is None or not policy_data.get("text"):
        raise ValueError(f"Policy {policy_id} has no text data")
       
    print("  Converting policy to summary...")
    response = summary_b64(policy_data["text"], usecase)
    summary_text = response.text

    if not summary_text or not summary_text.strip():
        raise ValueError(f"  Skipping policy {policy_id}: empty summary")

    summary = {
        "policy_id": policy_id,
        "summary": summary_text,
        "usecase": usecase,
        "approved": False,
    }

    return summary

def upload_summary(summary: dict):
    evbl_url = os.getenv("EVBL_URL")
    summary_upload_route = f"{evbl_url}/summaries"
    headers = {"Content-Type": "application/json"}
    upload_response = requests.post(summary_upload_route, json=summary, headers=headers)
    if upload_response.status_code != 200:
        raise Exception(f"  Failed to upload summary: {upload_response.status_code} - {upload_response.text}")

    print(f"  Uploaded successfully.")
    return upload_response

def generate_summaries(usecase: str):
    evbl_url = os.getenv("EVBL_URL")
    policy_id_route = f"{evbl_url}/policies/policy_ids"
    policy_route = f"{evbl_url}/policies/"

    print("Collecting policy ids...")
    policy_ids = requests.get(policy_id_route)
    if policy_ids.status_code != 200:
        return policy_ids.json()

    policy_ids = policy_ids.json()
    if not policy_ids:
        print("No policy IDs found.")
        return "No policies to process."

    uploaded = 0
    skipped = 0
    errors = 0

    for policy_id in policy_ids:
        print(f"Getting policy {policy_id}...")
        policy = requests.get(policy_route + str(policy_id))
        if policy.status_code != 200:
            print(f"  Failed to get policy {policy_id}: {policy.status_code}")
            errors += 1
            continue

        summaries_by_case_and_pid_route = f"{evbl_url}/summaries/usecase/{usecase}/policy_id/{policy_id}"
        summary_exists = requests.get(summaries_by_case_and_pid_route)
        if summary_exists.json():
            print(f"  Summary has already been generated.")
            skipped += 1
            continue

        try:
            summary = convert_policy(policy_id, usecase)

            print("  Uploading summary...")
            upload_response = upload_summary(summary)
            uploaded += 1

        except Exception as e:
            print(f"  Error processing policy {policy_id}: {e}")
            errors += 1
            continue

    print(f"\nDone: {uploaded} uploaded, {skipped} skipped, {errors} errors.")
    return {"uploaded": uploaded, "skipped": skipped, "errors": errors}

if __name__=="__main__":
    print(generate_summaries(sys.argv[1]))