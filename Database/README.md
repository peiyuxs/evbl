In order to launch the API server:
1. Setup a python venv
- assuming you have python installed to your system, run `python -m venv .venv` while in the Database folder
- activate the venv however you must on your system and run `pip3 install -r requirements.txt`
2. Set up environment variables
- Copy `.env_example` to `.env` in the `Database` folder.
- Set `LAW_URI` to the MongoDB connection URI for the `law` database.
- Set `CLERK_SECRET_KEY` to the Clerk Development secret key (`sk_test_...`) that matches the Frontend Development publishable key. This lets the API verify signed-in users who publish Updates. Never commit or share the secret key.
3. Run the app with uvicorn
- at this point you can just do `uv run fastapi dev server.py` from within Database and be ready to test

To run the API route tests, run `python -m pytest` from within the Database folder.
