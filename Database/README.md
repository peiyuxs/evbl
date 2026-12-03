In order to launch the API server:
1. Setup a python venv
- assuming you have python installed to your system, run `python -m venv .venv` while in the Database folder
- activate the venv however you must on your system and run `pip3 install -r requirements.txt`
2. Setup environment variables
- There is an example .env file that you will fill out with the mongodb connection URI and rename to just `.env`
3. Run the app with uvicorn
- at this point you can just do `uv run fastapi dev server.py` from within Database and be ready to test

To run the API route tests, run `python -m pytest` from within the Database folder.
