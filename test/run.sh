#!/bin/bash
# usage: test/run.sh page.html  -> prints the #results block
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
D="C:/Users/chloe/AppData/Local/Temp/rzprof_$$"
timeout 90 "$CH" --headless=old --disable-gpu --no-first-run --allow-file-access-from-files --user-data-dir="$D" --virtual-time-budget=20000 --dump-dom "file:///C:/Users/chloe/revizen/$1" > /tmp/out_$$.html 2>/tmp/err_$$.txt
sed -n '/<pre id="results">/,/<\/pre>/p' /tmp/out_$$.html | sed 's/&gt;/>/g;s/&quot;/"/g;s/&amp;/\&/g'
echo "--- size: $(wc -c < /tmp/out_$$.html)"; head -c 600 /tmp/err_$$.txt
