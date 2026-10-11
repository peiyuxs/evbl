from os import environ
from pathlib import Path
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv(".env")

db = None

def ConnectMongo():
    try:
        return MongoClient(environ.get("LAW_URI"))
    except Exception as e:
        print(f"Error connection to {environ.get("LAW_URI")}:\n{e}")
        return None

def GetDB():
    if db == None:
        raise Exception("No db connection :c")
    else:
        return db