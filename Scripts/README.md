# Legiscan
## Instructions

1. Setup and activate a virtual environment
2. From the repository root, install dependencies with `pip install -r Scripts/requirements.txt`
3. Setup a .env with these variables:
    - LEGISCAN_KEY
        - Your key to access the Legiscan API
    - EVBL_URL
        - The URL to the EVBL Backend
4. Run the script
    - The script takes two paramaters
        1. State Code (NJ, CA, WA, etc)
        2. Query (Electric Vehicle Batteries, Battery Recycling, etc)
    - Example:
        - python3 legiscan.py NJ Electric Vehicle Batteries

# Gemini
## Instructions
1. Setup and activate a virtual environment
2. Install dependencies
3. Setup a .env with these variables:
    - GEMINI_KEY
        - Your API key for using Gemini
    - EVBL_URL
        - The URL to the EVBL Backend
4. Run the script
    - The script takes one parameter
        1. Use case (one word)
    - Example:
        - python3 gemini.py educators


## TODO:
