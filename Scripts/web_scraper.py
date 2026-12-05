import requests
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from urllib.parse import urljoin, urlsplit
from datetime import datetime, timezone
from google import genai
from google.genai import types, errors
from pathlib import Path
import json
import pymupdf
import re
import os
import time
import sys
import sqlite3
from queue import Queue
from threading import Thread, Event
load_dotenv()

GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_GROUP_SIZE = 10
GEMINI_REQUEST_DELAY = 65
GEMINI_MAX_GROUP_CHARS = 40000
REVIEW_CACHE = Path(__file__).resolve().parent / "review_cache.json"
REVIEW_PROMPT = """
You are a policy reviewer for the Electric Vehicle
Battery Lifecycle Policy Index (EVBL).

Determine whether the provided municipal policy
is relevant to any of the following:

- Electric vehicle batteries
- Electric vehicle battery manufacturing
- Battery recycling
- Battery disposal
- Battery reuse and repurposing
- Battery transportation and storage
- Battery end-of-life management
- Zoning and permits for EV battery facilities
- Safety regulations applicable to EV batteries

General EV charging, parking, and vehicle
regulations are not relevant unless they directly
relate to the EV battery lifecycle.

Return a JSON array containing exactly one review
for every policy provided.

Each review must contain:
- policy_id: the exact unique identifier provided
- decision: relevant, irrelevant, or uncertain
- reason: a short explanation of your decision

Evaluate each policy independently.
Do not skip any policies.
Do not modify the policy identifiers.
Do not return the original policy text.
"""
def load_review_cache():
    if REVIEW_CACHE.exists():
        with REVIEW_CACHE.open("r", encoding="utf-8") as file:
            return json.load(file)
    return {}

def save_review_cache(cache):
    temp_file = REVIEW_CACHE.with_suffix(".tmp")

    with temp_file.open("w", encoding="utf-8") as file:
        json.dump(
            cache,
            file,
            indent=2,
            ensure_ascii=False
        )

    temp_file.replace(REVIEW_CACHE)

class ReviewPaused(RuntimeError):
    pass


last_gemini_request_time = None


def review_policies(policies, limit=10, *, review_cache=None,
                    on_reviewed=None, allow_new_reviews=True):
    global last_gemini_request_time

    if review_cache is None:
        review_cache = load_review_cache()
    reused_policies = []
    reused = 0 

    for policy in policies:

        source_key = policy["source_key"]

        if (
            source_key in review_cache
            and policy.get("ai_review") is None
            and policy.get("review_status") == "pending"
        ):
            review = review_cache[source_key]

            policy["ai_review"] = review

            if review["decision"] == "relevant":
                policy["review_status"] = "approved"
            else:
                policy["review_status"] = "pending"

            reused += 1
            reused_policies.append(policy)

    if reused_policies and on_reviewed is not None:
        on_reviewed(reused_policies)

    print(f"Previously reviewed policies reused: {reused}")
    if not allow_new_reviews:
        return policies
    pending_policies = []

    for policy in policies:

        if policy.get("review_status") != "pending":
            continue

        if policy.get("ai_review") is not None:
            continue

        review_data = {
            "policy_id" : policy["source_key"],
            "title": policy["title"],
            "description": policy["description"],
            "identifiers": policy["identifiers"]
        }

        if len(json.dumps([review_data])) > GEMINI_MAX_GROUP_CHARS:
            print(f"Policy too large: {policy['title']}")
            continue

        pending_policies.append(review_data)

        if limit is not None and len(pending_policies) >= limit:
            break

    if not pending_policies:
        print("No new policies to review.")
        return policies

    client = genai.Client(api_key=os.environ["GENAI_API_KEY"])

    print(f"Policies awaiting AI review: {len(pending_policies)}")

    groups = []
    group = []

    for policy in pending_policies:
        proposed_group = group + [policy]

        if group and (
            len(proposed_group) > GEMINI_GROUP_SIZE
            or len(json.dumps(proposed_group)) > GEMINI_MAX_GROUP_CHARS
        ):
            groups.append(group)
            group = []

        group.append(policy)

    if group:
        groups.append(group)

    policy_map = {
        policy["source_key"]: policy
        for policy in policies
    }

    response_schema = {
        "type": "array",
        "items": {
            "type": "object",
            "properties": {
                "policy_id": {
                    "type": "string"
                },
                "decision": {
                    "type": "string",
                    "enum": [
                        "relevant",
                        "irrelevant",
                        "uncertain"
                    ]
                },
                "reason": {
                    "type": "string"
                }
            },
            "required": [
                "policy_id",
                "decision",
                "reason"
            ]
        }
    }

    for index, group in enumerate(groups):

        # Respect the delay across ALL calls, including different batches.
        if last_gemini_request_time is not None:
            remaining = GEMINI_REQUEST_DELAY - (
                time.monotonic() - last_gemini_request_time
            )
            if remaining > 0:
                print(f"Waiting {remaining:.1f}s before next Gemini request...")
                time.sleep(remaining)

        print(f"\n Reviewing group {index + 1}/{len(groups)} ({len(group)} policies)")

        try:

            response = client.models.generate_content(
                model = GEMINI_MODEL,
                contents = json.dumps(group, ensure_ascii=False),
                config = types.GenerateContentConfig(
                    system_instruction = REVIEW_PROMPT,
                    response_mime_type = "application/json",
                    response_json_schema = response_schema,
                    temperature = 0
                )
            )

            reviews = json.loads(response.text)

        except errors.APIError as error:
            raise ReviewPaused(f"Gemini API error: {error}") from error
        except (ValueError, TypeError) as error:
            raise ReviewPaused(f"Invalid Gemini response: {error}") from error
        finally:
            last_gemini_request_time = time.monotonic()

        expected_ids = {
            policy["policy_id"]
            for policy in group
        }

        if not isinstance(reviews, list):
            raise ReviewPaused("Expected a list of reviews.")

        if not all(
            isinstance(review, dict)
            and isinstance(review.get("policy_id"), str)
            and review.get("decision") in (
                "relevant", "irrelevant", "uncertain"
            )
            and isinstance(review.get("reason"), str)
            for review in reviews
        ):
            raise ReviewPaused("Invalid review structure")

        returned_ids = [
            review["policy_id"]
            for review in reviews
        ]

        if (
            set(returned_ids) != expected_ids
            or len(returned_ids) != len(expected_ids)
        ):
            raise ReviewPaused("Missing, duplicate, or unexpected policy IDs")

        for review in reviews:

            policy_id = review["policy_id"]
            policy = policy_map[policy_id]

            if policy["review_status"] != "pending":
                continue

            decision = review["decision"]
            reason = review["reason"]

            policy["ai_review"] = {
                "decision": decision,
                "reason": reason,
            }

            review_cache[policy_id] = policy["ai_review"]

            if decision == "relevant":
                policy["review_status"] = "approved"

            else:
                policy["review_status"] = "pending"

            print(f"\nTitle: {policy['title']}")
            print(f"Decision: {decision}")
            print(f"Reason: {reason}")
            print(f"Review status: {policy['review_status']}")

        reviewed_group = [policy_map[review["policy_id"]] for review in reviews]
        if on_reviewed is not None:
            on_reviewed(reviewed_group)
        else:
            save_review_cache(review_cache)
        print(f"Total cached reviews: {len(review_cache)}")

    return policies
    


# rate limit for requests so i dont get banned again :(((
REQUEST_DELAY = 3
last_request_time = 0
def paced_request(url, **kwargs):
    global last_request_time

    elapsed = time.monotonic() - last_request_time

    if last_request_time != 0 and elapsed < REQUEST_DELAY:
        time.sleep(REQUEST_DELAY - elapsed)

    response = requests.get(url, **kwargs)

    last_request_time = time.monotonic()

    return response

EV_KEYWORDS = [
    '"electric vehicle battery"',
    '"lithium ion"',
    '"battery recycling"',
    '"battery manufacturing"',
]

# Web Scaping eCode360 Library

# Get dictionary of ( Municipal Name : URL ) for a given state
def get_municipals(state):
    municipal_links = {}

    headers = {
        "User-Agent": "EVBL-Index-Research/1.0 (academic research)",
        "Accept": "text/html,application/xhtml+xml"
    }

    with requests.Session() as session:
        session.headers.update(headers)

        response = session.get(
            "https://www.icccodesolutions.org/source-library/",
            params={"state": state},
            timeout=20
        )

        response.raise_for_status()
        if response.status_code != 200:
            raise Exception(f"Request failed in \"get_municipals\". Status code: {response.status_code}")

        soup = BeautifulSoup(response.content, "html.parser")

        for link in soup.find_all("a", class_="codeLink"):
            name = link.get_text(strip=True)
            url = link.get("href")

            container = next(
                (
                    parent for parent in link.parents
                    if parent.name in ("div", "li")
                    and parent.find("div", class_="codeCounty")
                    and len(parent.find_all("a", class_="codeLink")) == 1
                ),
                None
            )

            county_tag = (
                container.find("div", class_="codeCounty")
                if container else None
            )

            county = (
                county_tag.get_text(" ", strip=True)
                if county_tag else None
            )

            municipal_links[name] = {
                "url": url,
                "county": county
            }

        return municipal_links, state

# get laws of each municipal in a given state
def search_laws(municipality_link, keyword, municipal, state, county):

    url = municipality_link.rstrip("/") + "/search"

    params = {
        "query": keyword,
        "scope": "all",
        "sortOrder": "relevance",
    }

    response = paced_request(
        url, 
        params=params, 
        timeout=20)
    
    response.raise_for_status()
    if response.status_code != 200:
        raise Exception(f"Request failed in \"search_laws\". Status code: {response.status_code}")

    soup = BeautifulSoup(response.text, "html.parser")

    results = soup.find_all("section", class_="resultPaper")

    laws = []
    for result in results:
       
       link_tag = result.find("a", class_="titleLink", href=True)

       if not link_tag:
            continue

       title_tag = result.find("h2")
       snippet_tag = result.find("div", class_="resultSnippetLine")
       breadcrumbs = result.find_all(class_="resultParent")

       breadcrumb_text = " ".join(
           breadcrumb.get_text(" ", strip=True)
           for breadcrumb in breadcrumbs
       ).lower()

       if "definition" in breadcrumb_text:
           continue

       title = title_tag.get_text(" ", strip=True) if title_tag else ""
       summary = snippet_tag.get_text(" ", strip=True) if snippet_tag else ""

       full_url = urljoin(response.url, link_tag["href"])
       parsed = urlsplit(full_url)

       result_text = result.get_text(" ", strip=True)

       match = re.search(
            r"§\s*([A-Za-z0-9]+(?:[:.\-][A-Za-z0-9]+)*)",
            result_text
        )
       section_number = match.group(1) if match else None 


       law = {
           "section_number": section_number,
           "title": title,
           "summary": summary,
           "source_url": full_url,
           "document_type": "pdf" if parsed.path.lower().endswith(".pdf") else "html",
           "municipal": municipal,
           "state": state,
           "county": county
       }

       laws.append(law)

    return laws

# checks the document type of a url, looks for pdf or html 
def check_doc_type(url):

    response = paced_request(url, timeout=20)

    response.raise_for_status()
    if response.status_code != 200:
        raise Exception(f"Request failed in \"check_doc_type\". Status code: {response.status_code}")

    content_type = response.headers.get("Content-Type", "").lower()

    if "application/pdf" in content_type:
        return "pdf", response
    elif "text/html" in content_type:
        return "html", response
    else:
        return "unknown", response
    
# extracts title, ordinance history, and text from html website
def extract_html(response, law):

    soup = BeautifulSoup(response.text, "html.parser")

    for tag in soup(["script", "style", "nav", "footer"]):
        tag.decompose()

    page_text = soup.get_text(" ", strip=True)

    if not law.get("section_number"):
        raise ValueError("HTML law missing section number.")
    target_number = law["section_number"].replace("§", "").strip()

    if target_number not in page_text:
        raise ValueError(
            f"Section {target_number} is missing from downloaded HTML"
        )

    pattern = re.compile(
        r"§\s*(?P<number>\d[A-Za-z0-9:.-]*)\s+"
        r"(?P<title>[^§\[\]]{1,180}?\.)",
        re.IGNORECASE
    )

    matches = list(pattern.finditer(page_text))

    for i, match in enumerate(matches):

        if match.group("number") != target_number:
            continue

        if i + 1 >= len(matches):
            continue

        end = matches[i + 1].start()

        section_text = page_text[match.end():end].strip()

        history_match = re.search(
            r"\[(?P<history>[^\]]*"
            r"(?:Adopted|Added|Amended)[^\]]*)\]",
            section_text,
            re.IGNORECASE
        )

        if history_match is None:
            continue

        history = history_match.group("history").strip()

        adoption_match = re.search(
            r"\bAdopted\s+(\d{1,2}-\d{1,2}-\d{4})\b",
            history,
            re.IGNORECASE
        )

        enacted_date = (
            adoption_match.group(1)
            if adoption_match else None
        )

        full_text = section_text[history_match.end():].strip()

        if not full_text:
            return None

        dates = re.findall(
            r"\b\d{1,2}-\d{1,2}-\d{4}\b",
            history
        )

        ordinances = re.findall(
            r"\b(?:Ord\.?|Ordinance)\s*"
            r"(?:No\.?\s*)?([A-Za-z0-9-]+)",
            history,
            re.IGNORECASE
        )

        return {
            **law,
            "title": match.group("title").strip(),
            "section_number": target_number,
            "source_url": law["source_url"],
            "full_text": full_text,
            "legislative_history": history,
            "enacted_date": enacted_date,
            "ordinances": list(dict.fromkeys(ordinances))
        }

    raise ValueError(
        f"Could not find full section '{target_number}'"
    )

#extracts title, ordinance, and text from pdf
def extract_pdf(response, law):

    with pymupdf.open(
        stream=response.content,
        filetype="pdf"
    ) as pdf:

        if len(pdf) == 0:
            raise ValueError("PDF contains no pages.")

        first_page_text = pdf[0].get_text("text", sort=True)

        pages = []

        for page in pdf:
            lines = page.get_text("text", sort=True).splitlines()
            clean_lines = []

            for line in lines:

                if re.fullmatch(r"#\d{6,}", line.strip()):
                    continue

                line = " ".join(line.split())
                clean_lines.append(line)

            page_text = "\n".join(clean_lines)

            page_text = re.sub(r"\n{3,}", "\n\n", page_text)

            pages.append(page_text.strip())

        full_text = "\n\n".join(pages)

    if not full_text:
        raise ValueError("PDF contains no extractable text.")

    ordinance_match = re.search(
        r"\bORDINANCE\s+NO\.?\s*"
        r"([A-Za-z0-9]+(?:[-/][A-Za-z0-9]+)*)",
        first_page_text,
        re.IGNORECASE
    )

    ordinance_label = (
        " ".join(ordinance_match.group(0).split())
        if ordinance_match else None
    )

    title = law.get("title", "")

    if ordinance_match:

        remaining = first_page_text[ordinance_match.end():]

        title_match = re.search(
            r"^\s*(.*?)\s*"
            r"(?=\bWHEREAS\b"
            r"|\bNOW,?\s+THEREFORE\b"
            r"|\bBE\s+IT\s+ORDAINED\b"
            r"|\bSection\s+1\b)",
            remaining,
            re.IGNORECASE | re.DOTALL
        )

        if title_match:
            title = " ".join(title_match.group(1).split())

    body_match = re.search(
        r"^[ \t]*(?:WHEREAS\b|NOW,?\s+THEREFORE\b|BE IT ORDAINED\b|Section\s+1\b)",
        full_text,
        re.IGNORECASE | re.MULTILINE
    )

    if body_match:
        full_text = full_text[body_match.start():].strip()

    date_pattern = (
        r"(?:January|February|March|April|May|June|"
        r"July|August|September|October|November|December)"
        r"\s+\d{1,2},?\s+\d{4}"
        r"|\d{1,2}[-/]\d{1,2}[-/]\d{4}"
    )

    adopted_match = re.search(
        r"\bAdopted\s*:\s*(" + date_pattern + r")",
        full_text,
        re.IGNORECASE
    )

    adopted_date = (
        adopted_match.group(1)
        if adopted_match else None
    )

    return {
        **law,
        "title": title,
        "section_number": None,
        "official_num": ordinance_label,
        "ordinances": [ordinance_label] if ordinance_label else [],
        "enacted_date": adopted_date,
        "full_text": full_text,
    }

# date formatting to fit as mongodb date objects
def format_date(date_string):

    if not date_string:
        return None

    if isinstance(date_string, datetime):
        return date_string

    formats = [
        "%B %d, %Y",  # September 3, 2026
        "%B %d %Y",
        "%m-%d-%Y",   # 9-3-2026
        "%m/%d/%Y"    # 9/3/2026
    ]

    for fmt in formats:
        try:
            return datetime.strptime(
                date_string,
                fmt
            ).replace(tzinfo=timezone.utc)

        except ValueError:
            continue

    raise ValueError(f"Unknown date format: {date_string}")

#formats data into mongodb format
def format_law(law):

    if law["document_type"] == "html":
        doc_type = "regulation"
    else:
        doc_type = "ordinance"

    ordinances = law.get("ordinances", [])

    official_num = ordinances[0] if ordinances else ""

    regulation_num = law.get("section_number") or ""

    enacted_date = format_date(law.get("enacted_date"))

    status = "enacted" if enacted_date is not None else "unknown"

    policy = {
        "doc_type": doc_type,
        "title": law.get("title", ""),
        "description": law.get("full_text", ""),
        "status": status,
        "effective_date": None,
        "enacted_date": enacted_date,
        "review_status": "pending",

        "jurisdiction": {
            "level": "municipality",
            "state": law.get("state", ""),
            "county": law.get("county", ""),
            "municipality": law.get("municipal", "")
        },

        "identifiers": {
            "official_num": official_num,
            "bill_num": "",
            "regulation_num": regulation_num
        },

        "source": {
            "source_name": "eCode360",
            "source_type": "web-scraping",
            "source_url": law.get("source_url", "")
        }
    }

    return policy

#sends information straight to EVBL database
def send_to_EVBL(policies):
    evbl_url = os.getenv("EVBL_URL")

    if not evbl_url:
        raise ValueError("EVBL_URL environment variable is not set.")

    endpoint = f"{evbl_url.rstrip('/')}/policies"
    headers = {"Content-Type": "application/json"}
    responses = []

    def serialize_date(val):
        if isinstance(val, datetime):
            return val.isoformat()
        raise TypeError(f"can not serialize {type(val)}")

    for policy in policies:
        print(f"Sending policy: {policy['title']} to EVBL API at {endpoint}")

        if not policy.get("source_key"):
            raise ValueError(
            f"Missing source_key for policy: {policy['title']}"
            )

        response = requests.post(
            endpoint, 
            data=json.dumps(policy, default=serialize_date), 
            headers=headers,
            timeout=30
        )

        if not response.ok:
            raise Exception( f"API ERROR {response.status_code}: {response.text}")

        # A successful POST need not return a JSON response.
        try:
            result = response.json() if response.content else None
        except ValueError:
            result = response.text
        responses.append(result)

    return responses

# makes a unique id to differentiate between extracted laws
def make_source_key(municipality_url, law):

    municipality_id = urlsplit(
        municipality_url
    ).path.strip("/").split("/")[-1]

    if law["document_type"] == "html":

        section = law.get("section_number")

        if not section:
            raise ValueError("HTML law missing section number.")

        section = section.replace("§", "").strip().lower()

        return f"ecode360:{municipality_id}:section:{section}"

    elif law["document_type"] == "pdf":

        pdf_filename = urlsplit(
            law["source_url"]
        ).path.rsplit("/", 1)[-1].lower()

        return f"ecode360:{municipality_id}:pdf:{pdf_filename}"

    raise ValueError("Unsupported document type.")

def import_policies(
        state,
        start=0,
        batch_size=20,
        dry_run=True,
        municipalities=None,
        checkpoint=None,
        on_policy=None

):
    keywords = EV_KEYWORDS

    if municipalities is None:
        # 1. get municipality names, links, and counties
        municipalities, state = get_municipals(state)

    batch = list(municipalities.items())[start:start + batch_size]
    
    failed = 0
    policies = []
    processed = set()

    # 2. loop thrugh each municipality
    for municipal, info in batch:

        municipal_url = info["url"]
        county = info.get("county") or ""

        if not municipal_url:
            continue
        print(f"\nSearching {municipal}, {county}")

        # search every keyword
        for keyword in keywords:
            search_key = json.dumps([municipal, municipal_url, keyword])
            if checkpoint is not None and checkpoint.search_done(search_key):
                print(f"Skipping completed search: {municipal} / {keyword}")
                continue
            search_failed = False

            try:
                laws = search_laws(municipal_url, keyword, municipal, state, county)

            except requests.RequestException as error:
                print(f"Search failed: {error}")
                failed += 1
                stop_if_blocked(error)
                continue

            print(f"Keyword {keyword}: {len(laws)} results")

            # 4. process each result from search
            for law in laws:

                try:
                    source_key = make_source_key(municipal_url, law)

                    if source_key in processed or (
                        checkpoint is not None and checkpoint.has_policy(source_key)
                    ):
                        continue

                    # 5. identify document as hrml or pdf (or unknown)
                    doc_type, response = check_doc_type(law["source_url"])

                    if doc_type == "html":
                        extracted = extract_html(response, law)
                    elif doc_type == "pdf":
                        extracted = extract_pdf(response, law)
                    else:
                        print("Unsupported doc type")
                        continue

                    if extracted is None:
                        continue
                    if not extracted.get("full_text", "").strip():
                        continue

                    # 7. format our extraction
                    
                    policy = format_law(extracted)
                    policy["source_key"] = source_key
                    if checkpoint is not None:
                        # Commit BEFORE handing this record to the reviewer.
                        checkpoint.add_policy(policy)
                        if on_policy is not None:
                            on_policy(source_key)
                    policies.append(policy)
                    processed.add(source_key)

                    print("Prepared:", policy["title"])

                except (
                    ValueError,
                    KeyError,
                    requests.RequestException,
                    pymupdf.FileDataError
                ) as error:
                    failed += 1
                    search_failed = True
                    print("Extraction failed:", error)
                    stop_if_blocked(error)

                # paced_request() already enforces the HTTP delay.
            if checkpoint is not None and not search_failed:
                checkpoint.complete_search(search_key)
    print("\nPolicies prepared:", len(policies))
    print("Failed extractions:", failed)

    # The pipeline owns reviews and uploads when a checkpoint is supplied.
    if checkpoint is not None:
        return policies

    # 9a. preview (before upserting)
    if dry_run:
        for policy in policies:
            print(
                "[Preview]",
                policy["source_key"],
                policy["title"]
            )
        print("Dry run: no policies sent.")
        
        return policies

    # 9b. send to EVBL
    if policies:

        results = send_to_EVBL(policies)
        print(f"Successfully sent {len(results)} policies.")
    else:
        print("No policies to send.")
    return policies    

# ---------------------------------------------------------------------------
# Persistent scraper/reviewer pipeline
# ---------------------------------------------------------------------------


def stop_if_blocked(error):
    """Do not keep hitting a provider after a rate limit or eCode denial."""
    response = getattr(error, "response", None)
    if response is None:
        return
    hostname = urlsplit(response.url or "").hostname or ""
    if response.status_code == 429 or (
        response.status_code == 403 and
        (hostname == "ecode360.com" or hostname.endswith(".ecode360.com"))
    ):
        raise RuntimeError(
            f"Scraping stopped after HTTP {response.status_code}: {response.url}. "
            "Saved policies are safe. Resume when access is permitted."
        ) from error


def policy_json(policy):
    def serialize(value):
        if isinstance(value, datetime):
            return value.isoformat()
        raise TypeError(f"Cannot serialize {type(value)}")
    return json.dumps(policy, default=serialize, ensure_ascii=False)


class Checkpoint:
    """One SQLite connection per thread; all writes are committed immediately."""

    def __init__(self, path):
        self.db = sqlite3.connect(path, timeout=30)
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA synchronous=FULL")
        with self.db:
            self.db.execute("""
                CREATE TABLE IF NOT EXISTS policies (
                    source_key TEXT PRIMARY KEY,
                    payload TEXT NOT NULL,
                    imported INTEGER NOT NULL DEFAULT 0
                )
            """)
            self.db.execute("""
                CREATE TABLE IF NOT EXISTS completed_searches (
                    search_key TEXT PRIMARY KEY
                )
            """)

    def has_policy(self, key):
        return self.db.execute(
            "SELECT 1 FROM policies WHERE source_key = ?", (key,)
        ).fetchone() is not None

    def add_policy(self, policy):
        with self.db:
            self.db.execute(
                "INSERT OR IGNORE INTO policies (source_key, payload) VALUES (?, ?)",
                (policy["source_key"], policy_json(policy))
            )

    def search_done(self, key):
        return self.db.execute(
            "SELECT 1 FROM completed_searches WHERE search_key = ?", (key,)
        ).fetchone() is not None

    def complete_search(self, key):
        with self.db:
            self.db.execute(
                "INSERT OR IGNORE INTO completed_searches VALUES (?)", (key,)
            )

    def outstanding_keys(self):
        return [row[0] for row in self.db.execute(
            "SELECT source_key FROM policies WHERE imported = 0 ORDER BY rowid"
        )]

    def get_outstanding(self, keys):
        policies = []
        for key in keys:
            row = self.db.execute(
                "SELECT payload FROM policies WHERE source_key = ? AND imported = 0",
                (key,)
            ).fetchone()
            if row is not None:
                policies.append(json.loads(row[0]))
        return policies

    def save_reviews(self, policies):
        # Save the ENTIRE reviewed group before attempting the first POST.
        with self.db:
            self.db.executemany(
                "UPDATE policies SET payload = ? WHERE source_key = ?",
                [(policy_json(p), p["source_key"]) for p in policies]
            )

    def mark_imported(self, key):
        with self.db:
            self.db.execute(
                "UPDATE policies SET imported = 1 WHERE source_key = ?", (key,)
            )

    def summary(self):
        total, imported = self.db.execute(
            "SELECT COUNT(*), COALESCE(SUM(imported), 0) FROM policies"
        ).fetchone()
        outstanding = self.get_outstanding(self.outstanding_keys())
        awaiting_review = sum(p.get("ai_review") is None for p in outstanding)
        completed = self.db.execute(
            "SELECT COUNT(*) FROM completed_searches"
        ).fetchone()[0]
        return total, imported, awaiting_review, len(outstanding) - awaiting_review, completed

    def close(self):
        self.db.close()


def review_worker(path, jobs, stop_event):
    """A single Gemini/EVBL worker; never holds the scraper's DB connection."""
    checkpoint = Checkpoint(path)
    try:
        # Legacy decisions are reusable. New decisions are stored in SQLite.
        try:
            review_cache = load_review_cache()
        except (OSError, ValueError) as error:
            print(f"Could not read legacy review cache: {error}")
            review_cache = {}

        if not isinstance(review_cache, dict):
            review_cache = {}

        # Ignore malformed legacy entries rather than breaking the whole run.
        review_cache = {
            key: value for key, value in review_cache.items()
            if isinstance(value, dict)
            and value.get("decision") in ("relevant", "irrelevant", "uncertain")
            and isinstance(value.get("reason"), str)
        }
        gemini_paused = False

        def persist_and_send(policies):
            reviewed = [p for p in policies if p.get("ai_review") is not None]
            if not reviewed:
                return
            checkpoint.save_reviews(reviewed)
            for policy in reviewed:
                if stop_event.is_set():
                    break
                try:
                    # Preserve original behavior: import ALL reviewed policies,
                    # not just approved ones. The review_status stays intact.
                    send_to_EVBL([policy])
                    checkpoint.mark_imported(policy["source_key"])
                    print(f"[IMPORTED] {policy['source_key']}")
                except Exception as error:
                    print(f"[IMPORT FAILED; SAVED FOR RETRY] {policy['source_key']}: {error}")

        while True:
            keys = jobs.get()
            if keys is None or stop_event.is_set():
                break
            try:
                policies = checkpoint.get_outstanding(keys)
                # Previously reviewed, but not yet uploaded: no Gemini needed.
                persist_and_send(policies)
                unreviewed = [p for p in policies if p.get("ai_review") is None]
                if not unreviewed or stop_event.is_set():
                    continue
                try:
                    review_policies(
                        unreviewed, limit=None,
                        review_cache=review_cache,
                        on_reviewed=persist_and_send,
                        allow_new_reviews=not gemini_paused
                    )
                except Exception as error:
                    # Avoid repeatedly hitting a failed Gemini service or quota.
                    gemini_paused = True
                    print(f"[GEMINI PAUSED] {error}")
                    print("Scraping continues. Unreviewed policies are saved for restart.")
            except Exception as error:
                print(f"[WORKER ERROR; CHECKPOINT RETAINED] {error}")
    finally:
        checkpoint.close()


def main():
    if len(sys.argv) > 1:
        state = sys.argv[1].strip().upper()
    else:
        state = input("Enter state (NJ/CA): ").strip().upper()

    if state not in ("NJ", "CA"):
        print("Invalid state. Please enter NJ or CA.")
        return 1

    if not os.getenv("EVBL_URL") or not os.getenv("GENAI_API_KEY"):
        print("Set EVBL_URL and GENAI_API_KEY in your .env before running.")
        return 1

    path = Path(__file__).resolve().parent / f"scrape_checkpoint_{state}.sqlite3"
    checkpoint = Checkpoint(path)
    jobs = Queue()
    stop_event = Event()
    worker = Thread(target=review_worker, args=(path, jobs, stop_event),
                    name="gemini-reviewer")
    worker.start()
    pending_keys = []
    exit_code = 0

    def flush():
        if pending_keys:
            jobs.put(pending_keys.copy())
            pending_keys.clear()

    def enqueue(key):
        pending_keys.append(key)
        if len(pending_keys) >= GEMINI_GROUP_SIZE:
            flush()

    try:
        old_keys = checkpoint.outstanding_keys()
        print(f"Checkpoint: {path}")
        print(f"Recovering {len(old_keys)} previously saved policies.")
        for key in old_keys:
            enqueue(key)
        flush()

        # Optional recovery-only mode: no municipal HTTP requests.
        if "--retry-only" not in sys.argv[2:]:
            municipalities, _ = get_municipals(state)
            total = len(municipalities)
            batch_size = 20
            print(f"Found {total} municipalities in {state}")
            for start in range(0, total, batch_size):
                end = min(start + batch_size, total)
                print(f"\nProcessing municipalities {start + 1} to {end}")
                import_policies(
                    state=state, start=start, batch_size=batch_size,
                    dry_run=True, municipalities=municipalities,
                    checkpoint=checkpoint, on_policy=enqueue
                )
                # Send a partial group too; don't wait for the next 20 towns.
                flush()
            print("\nMunicipality scraping finished.")
    except KeyboardInterrupt:
        print("\nInterrupted. Saved work can be resumed.")
        stop_event.set()
        exit_code = 130
    except Exception as error:
        print(f"\nScraping stopped: {error}")
        print("The reviewer will finish queued work; saved searches can be resumed.")
        exit_code = 1
    finally:
        flush()
        jobs.put(None)
        print("\nFinishing reviewer/import queue (Ctrl+C to stop after current work)...")
        try:
            worker.join()
        except KeyboardInterrupt:
            stop_event.set()
            exit_code = 130
            # Do not wait through every queued batch after cancellation.
            while worker.is_alive():
                time.sleep(0.2)
        total, imported, awaiting_review, awaiting_import, searches = checkpoint.summary()
        checkpoint.close()
        print("\nCheckpoint totals:")
        print(f"Policies saved: {total}")
        print(f"Imported: {imported}")
        print(f"Awaiting Gemini: {awaiting_review}")
        print(f"Reviewed but awaiting import: {awaiting_import}")
        print(f"Completed keyword searches: {searches}")
        if (awaiting_review or awaiting_import) and exit_code == 0:
            exit_code = 1
        print(f"Resume by running: python {Path(__file__).name} {state}")
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
