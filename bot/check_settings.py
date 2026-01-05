from database import supabase
import json

def check_settings():
    res = supabase.table("settings").select("*").eq("key", "gateways").execute()
    print(json.dumps(res.data))

if __name__ == "__main__":
    check_settings()
