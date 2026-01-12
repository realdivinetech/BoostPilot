import asyncio
import subprocess
import os
import sys
import logging
from pathlib import Path
from telegram import Bot, Update
from telegram.ext import ApplicationBuilder, CommandHandler, ContextTypes
from dotenv import dotenv_values
from fastapi import FastAPI, Request
from app_config import BOT_TOKEN, ADMIN_IDS, BOOST_BOT_PORT
import uvicorn
import httpx

# -----------------------------
# FASTAPI APP
# -----------------------------
api = FastAPI()
logger = logging.getLogger("Launcher")

# Shared HTTP client for high-concurrency forwarding
http_client = httpx.AsyncClient()

@api.get("/")
def home():
    return {"status": "launcher_running"}

@api.post("/webhook")
async def general_webhook(request: Request):
    """
    General webhook endpoint that can route updates.
    If no specific routing is provided, it can default to BOOST or return 404.
    """
    return await forward_to_boost(request)

@api.post("/webhook/BOOST")
async def forward_to_boost(request: Request):
    """
    Forwards Telegram updates to the BoostPilot bot FastAPI.
    Handles high concurrency using a shared AsyncClient.
    """
    try:
        data = await request.json()
        # Forward to the BoostPilot subprocess FastAPI using the port from app_config
        target_url = f"http://127.0.0.1:{BOOST_BOT_PORT}/webhook"
        resp = await http_client.post(target_url, json=data)
        
        if resp.status_code != 200:
            logger.error(f"Failed to forward update to BoostPilot at {target_url}: {resp.status_code} - {resp.text}")
            return {"status": "error", "message": f"Forwarding failed with status {resp.status_code}"}
            
        return {"status": "forwarded", "boost_status": resp.json()}
    except Exception as e:
        logger.error(f"Error forwarding to BoostPilot at http://127.0.0.1:{BOOST_BOT_PORT}/webhook: {e}")
        return {"status": "error", "message": str(e)}

# -----------------------------
# TELEGRAM LAUNCHER BOT
# -----------------------------
# Use variables imported from config
LAUNCHER_BOT_TOKEN = BOT_TOKEN or ""
notify_bot = Bot(token=LAUNCHER_BOT_TOKEN)

# Detect base directory for relative bot paths
BASE_DIR = Path(__file__).resolve().parent

BOTS = [
    {"name": "DIT", "path": "/home/container/bots/dit"},
    {"name": "PUSH", "path": "/home/container/bots/push"},
    {"name": "TEST", "path": "/home/container/bots/test"},
    {"name": "ALPHA", "path": "/home/container/bots/alpha"},
    {"name": "NEW", "path": "/home/container/bots/new"},
    # Fallback to current directory for BOOST if the hardcoded path doesn't exist
    {"name": "BOOST", "path": "/home/container/bots/boost" if os.path.exists("/home/container/bots/boost") else str(BASE_DIR)},
]

RUNNING = {}
LOG_TASKS = {}

async def notify_admin(message: str):
    for admin_id in ADMIN_IDS:
        try:
            await notify_bot.send_message(chat_id=admin_id, text=message)
        except Exception as e:
            print(f"[Launcher] Failed to notify admin {admin_id}: {e}")

def find_bot(name: str):
    target = name.strip().lower()
    for b in BOTS:
        if b["name"].lower() == target:
            return b
    return None

async def stream_logs(name: str, process: asyncio.subprocess.Process):
    try:
        if not process.stdout:
            return
        while True:
            line = await process.stdout.readline()
            if not line:
                break
            text = line.decode(errors="ignore").rstrip()
            print(f"[{name}] {text}")
    except Exception:
        return

async def start_named_bot(name: str):
    if name in RUNNING and RUNNING[name] and RUNNING[name].returncode is None:
        return f"⚠️ {name} is already running."

    info = find_bot(name)
    if not info:
        return f"❌ Bot '{name}' not found."

    folder = Path(info["path"])
    main_file = folder / "main.py"
    env_file = folder / ".env"

    if not main_file.exists():
        await notify_admin(f"❌ Bot {info['name']} main.py not found.")
        return f"❌ main.py not found at {main_file}"

    bot_env = {}
    if env_file.exists():
        bot_env.update(dotenv_values(env_file))

    env = os.environ.copy()
    env.pop("LAUNCHER_BOT_TOKEN", None)

    if "BOT_TOKEN" not in bot_env:
        env.pop("BOT_TOKEN", None)
    if "ADMIN_IDS" not in bot_env:
        env.pop("ADMIN_IDS", None)

    env.update(bot_env)

    # Ensure BOOST bot runs on the correct port if it's the BOOST bot
    if name == "BOOST":
        env["PORT"] = str(BOOST_BOT_PORT)

    bot_token = env.get("BOT_TOKEN")
    if not bot_token:
        await notify_admin(f"❌ Bot {info['name']} missing BOT_TOKEN in its .env.")
        return f"❌ {info['name']} missing BOT_TOKEN in {env_file}"

    for running_name, proc in RUNNING.items():
        if not proc or proc.returncode is not None:
            continue
        running_info = find_bot(running_name)
        if not running_info:
            continue
        running_env_file = Path(running_info["path"]) / ".env"
        try:
            running_env = dotenv_values(running_env_file)
        except Exception:
            running_env = {}
        if running_env.get("BOT_TOKEN") == bot_token:
            return f"⚠️ Bot {info['name']} token in use by {running_name}. Not starting."

    try:
        proc = await asyncio.create_subprocess_exec(
            sys.executable, str(main_file),
            cwd=str(folder),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT
        )
        RUNNING[info["name"]] = proc

        if LOG_TASKS.get(info["name"]):
            try:
                LOG_TASKS[info["name"]].cancel()
            except Exception:
                pass

        LOG_TASKS[info["name"]] = asyncio.create_task(stream_logs(info["name"], proc))
        await notify_admin(f"✅ Bot {info['name']} started.")
        return f"✅ Started {info['name']}."
    except Exception as e:
        await notify_admin(f"❌ Failed to start {info['name']}: {e}")
        return f"❌ Failed to start {info['name']}: {e}"

async def stop_named_bot(name: str):
    proc = RUNNING.get(name)
    if not proc or proc.returncode is not None:
        return f"⚠️ {name} is not running."

    try:
        proc.terminate()
    except Exception:
        try:
            proc.kill()
        except Exception:
            pass

    try:
        await proc.wait()
    except Exception:
        pass

    t = LOG_TASKS.get(name)
    if t:
        try:
            t.cancel()
        except Exception:
            pass

    await notify_admin(f"🛑 Bot {name} stopped.")
    return f"🛑 Stopped {name}."

async def restart_named_bot(name: str):
    stop_msg = await stop_named_bot(name)
    start_msg = await start_named_bot(name)
    return f"{stop_msg}\n{start_msg}"

def is_admin_user(user_id: int) -> bool:
    return user_id in ADMIN_IDS

async def cmd_startbot(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    if not user or not is_admin_user(user.id):
        if update.message:
            await update.message.reply_text("❌ Admin only.")
        return
    if not context.args:
        if update.message:
            await update.message.reply_text("Usage: /startbot <name>")
        return
    name = context.args[0].upper()
    msg = await start_named_bot(name)
    if update.message:
        await update.message.reply_text(msg)

async def cmd_stopbot(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    if not user or not is_admin_user(user.id):
        if update.message:
            await update.message.reply_text("❌ Admin only.")
        return
    if not context.args:
        if update.message:
            await update.message.reply_text("Usage: /stopbot <name>")
        return
    name = context.args[0].upper()
    msg = await stop_named_bot(name)
    if update.message:
        await update.message.reply_text(msg)

async def cmd_restartbot(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    if not user or not is_admin_user(user.id):
        if update.message:
            await update.message.reply_text("❌ Admin only.")
        return
    if not context.args:
        if update.message:
            await update.message.reply_text("Usage: /restartbot <name>")
        return
    name = context.args[0].upper()
    msg = await restart_named_bot(name)
    if update.message:
        await update.message.reply_text(msg)

async def cmd_statusbot(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    if not user or not is_admin_user(user.id):
        if update.message:
            await update.message.reply_text("❌ Admin only.")
        return
    if context.args:
        name = context.args[0].upper()
        info = find_bot(name)
        if not info:
            if update.message:
                await update.message.reply_text(f"❌ Bot '{name}' not found.")
            return
        proc = RUNNING.get(info["name"])
        if proc and proc.returncode is None:
            if update.message:
                await update.message.reply_text(f"✅ {info['name']} running (pid {proc.pid}).")
            return
        if update.message:
            await update.message.reply_text(f"🛑 {info['name']} not running.")
        return

    lines = []
    for b in BOTS:
        proc = RUNNING.get(b["name"])
        if proc and proc.returncode is None:
            lines.append(f"{b['name']}: running (pid {proc.pid})")
        else:
            lines.append(f"{b['name']}: stopped")
    if update.message:
        await update.message.reply_text("\n".join(lines))

async def cmd_listbots(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    if not user or not is_admin_user(user.id):
        if update.message:
            await update.message.reply_text("❌ Admin only.")
        return
    names = ", ".join(b["name"] for b in BOTS)
    if update.message:
        await update.message.reply_text(f"Bots: {names}")

def build_launcher():
    app = (
        ApplicationBuilder()
        .token(LAUNCHER_BOT_TOKEN)
        .http_version("1.1")
        .connection_pool_size(128)
        .build()
    )
    app.add_handler(CommandHandler("startbot", cmd_startbot))
    app.add_handler(CommandHandler("stopbot", cmd_stopbot))
    app.add_handler(CommandHandler("restartbot", cmd_restartbot))
    app.add_handler(CommandHandler("statusbot", cmd_statusbot))
    app.add_handler(CommandHandler("listbots", cmd_listbots))
    return app

# -----------------------------
# MAIN PROCESS (FastAPI + Launcher Bot)
# -----------------------------
async def main():
    if not LAUNCHER_BOT_TOKEN:
        print("❌ LAUNCHER_BOT_TOKEN not set.")
        sys.exit(1)

    launcher = build_launcher()

    # Start FastAPI
    config = uvicorn.Config(api, host="0.0.0.0", port=24833)
    server = uvicorn.Server(config)

    # Run FastAPI + Telegram bot together
    asyncio.create_task(server.serve())
    await launcher.initialize()
    await launcher.start()
    if launcher.updater:
        await launcher.updater.start_polling()

    # Auto-start BOOST bot
    print("[Launcher] Auto-starting BOOST bot...")
    await start_named_bot("BOOST")

    try:
        await asyncio.Event().wait()
    finally:
        try:
            await http_client.aclose()
        except Exception:
            pass
        try:
            if launcher.updater:
                await launcher.updater.stop()
        except Exception:
            pass
        try:
            await launcher.stop()
        except Exception:
            pass
        try:
            await launcher.shutdown()
        except Exception:
            pass

if __name__ == "__main__":
    asyncio.run(main())
