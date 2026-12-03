from pymongo import MongoClient

db = None

def ConnectMongo(uri):
    global db
    try:
        db = MongoClient(uri)
        return db
    except Exception as e:
        print(f"Error connection to {uri}:\n{e}")
        return None

def GetDB(database):
    if db == None:
        raise Exception("No db connection :c")
    else:
        return db[database]