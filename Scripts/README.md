# Legiscan
## Instructions

1. Setup and activate a virtual environment
2. From the repository root, install dependencies with `pip install -r Scripts/requirements.txt`
3. Setup a .env with these variables:
    - LEGISCAN_KEY
        - Your key to access the Legiscan API
4. Run the script
    - The script takes two paramaters
        1. State Code (NJ, CA, WA, etc)
        2. Query (Electric Vehicle Batteries, Battery Recycling, etc)
    - Example:
        - python3 legiscan.py NJ Electric Vehicle Batteries


At this very moment the only capability is to return the base64 and doc type

## TODO:
1. Hook into Gemini script
2. Function to format returned values into something we can store on the database
3. Double check the models to ensure collected data conforms
    - Possibly use Gemini to populate fields we can't find results for? 