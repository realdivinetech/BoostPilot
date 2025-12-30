import logging
from telegram.ext import (
    ApplicationBuilder,
    CommandHandler,
    ContextTypes,
    CallbackQueryHandler,
    MessageHandler,
    filters,
)
from config import TELEGRAM_TOKEN
from handlers.onboarding import start_command
from handlers.general import profile_command, help_command, menu_callback_handler
from handlers.wallet import balance_command, add_funds_prompt, create_payment_link, wallet_conv_handler
from handlers.orders import services_list, show_services_in_category, order_conv_handler, my_orders_command
from handlers.tickets import get_ticket_handler
from handlers.promo import promo_command, referral_command, promo_conv_handler

logging.basicConfig(
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    level=logging.INFO
)

async def error_handler(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    logging.error(msg="Exception while handling an update:", exc_info=context.error)

def main():
    if not TELEGRAM_TOKEN:
        print("Error: TELEGRAM_TOKEN is not set in .env")
        return

    application = ApplicationBuilder().token(TELEGRAM_TOKEN).build()

    # Commands
    application.add_handler(CommandHandler("start", start_command))
    application.add_handler(CommandHandler("profile", profile_command))
    application.add_handler(CommandHandler("help", help_command))
    application.add_handler(CommandHandler("balance", balance_command))
    application.add_handler(CommandHandler("addfunds", add_funds_prompt))
    application.add_handler(CommandHandler("services", services_list))
    application.add_handler(CommandHandler("orders", my_orders_command))
    application.add_handler(CommandHandler("promo", promo_command))
    application.add_handler(CommandHandler("referral", referral_command))

    # Conversation Handlers
    application.add_handler(wallet_conv_handler)
    application.add_handler(order_conv_handler)
    application.add_handler(promo_conv_handler)
    application.add_handler(get_ticket_handler())

    # Search services conversation
    from handlers.orders import search_prompt, search_input, SEARCH_QUERY
    from telegram.ext import ConversationHandler
    search_conv_handler = ConversationHandler(
        entry_points=[CallbackQueryHandler(search_prompt, pattern="^svc_search$")],
        states={SEARCH_QUERY: [MessageHandler(filters.TEXT & ~filters.COMMAND, search_input)]},
        fallbacks=[CallbackQueryHandler(menu_callback_handler, pattern="^menu_services$")],
        per_message=True
    )
    application.add_handler(search_conv_handler)

    # Callback Queries
    application.add_handler(CallbackQueryHandler(menu_callback_handler, pattern="^menu_"))
    application.add_handler(CallbackQueryHandler(add_funds_prompt, pattern="^wallet_add_funds$"))
    application.add_handler(CallbackQueryHandler(create_payment_link, pattern="^pay_"))
    from handlers.orders import show_subcategories, toggle_favorite
    application.add_handler(CallbackQueryHandler(show_subcategories, pattern="^plat_"))
    application.add_handler(CallbackQueryHandler(show_services_in_category, pattern="^cat_|^sub_"))
    application.add_handler(CallbackQueryHandler(toggle_favorite, pattern="^fav_"))

    application.add_error_handler(error_handler)
    print("Bot is running...")
    application.run_polling(drop_pending_updates=True)

if __name__ == '__main__':
    main()
