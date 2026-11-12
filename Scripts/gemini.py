import base64
from google import genai
from dotenv import load_dotenv
load_dotenv()
import os

# Initialize the client (automatically picks up GEMINI_API_KEY from environment)
client = genai.Client(api_key=os.getenv("GEMINI_KEY"))
model = "gemini-flash-latest"

def _prompt(use_case: str) -> str:
    return (
        f"Please summarize the follow document specifically for this use case: {use_case}."
        "Focus on extracting key points, revelant policies, regulations, and timelines."
        "Structure the response with clear sections."
    )

def summary_b64(mime: str, enc_content: str, use_case: str):
    content = base64.b64decode(enc_content)
    return client.models.generate_content(
        model=model,
        contents=[content, _prompt(use_case)],
        config={
            "mime_type": mime,
            "generation_config": {"response_mime_type": "text/plain"}
        }
    )


def summary_raw(mime: str, content: str, use_case: str):
    return client.models.generate_content(
        model=model,
        contents=[content, _prompt(use_case)],
        config={
            "mime_type": mime,
            "generation_config": {"response_mime_type": "text/plain"}
        }
    )