#!/bin/sh
# Removes the files that "Install Understory Helper" added. Nothing else is touched.
rm -f "$HOME/Library/Application Support/Mozilla/NativeMessagingHosts/understory.json"
rm -f "$HOME/Library/Application Support/Mozilla/NativeMessagingHosts/understory_discord.json"
rm -f "$HOME/Library/Application Support/Understory/helper"
rm -f "$HOME/Library/Application Support/Understory/helper.js"
rm -f "$HOME/Library/Application Support/Understory/discord"
rmdir "$HOME/Library/Application Support/Understory" 2>/dev/null
echo "The Understory helper is removed. You can close this window."
