from google import genai

# Initialize the client (automatically picks up GEMINI_API_KEY from environment)
client = genai.Client()

# Generate content using a Gemini model
response = client.models.generate_content(
    model="gemini-2.5-flash",
    contents="Explain how black holes work in one short paragraph.",
)

print(response.text)