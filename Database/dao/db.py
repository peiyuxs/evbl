from pymongo import MongoClient

db = None

def ConnectMongo(uri):
    try:
        return MongoClient(uri)
    except Exception as e:
        print(f"Error connection to {uri}:\n{e}")
        return None

def GetDB(database):
    if db == None:
        raise Exception("No db connection :c")
    else:
        return db[database]