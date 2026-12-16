# AI Chart Scanner

Upload a chart screenshot → an AI model identifies the pattern / strategy (SMC, ICT, liquidity sweep, delta, triangles, head & shoulders, flags, wedges, double/triple tops & bottoms, Wyckoff, supply & demand, order blocks, FVG, Elliott, harmonics, break & retest, ORB, Supertrend, MA cross, VWAP, RSI divergence, Bollinger mean reversion … 39 in total) and returns **Entry, Stop loss, TP1–TP4**, risk:reward, reasoning, key levels and risks.

Valid setups are saved to a **Signal board**, grouped by **strategy**, filterable by **timeframe (1m, 5m, 15m, 30m, 1h, 4h)** and **market (Forex, Metals, Indices, Crypto, Synthetics)**, with status tracking from entry → TP1…TP4 / SL.

* **API keys never reach the browser.** They live on the server only. Users just use the app.
* **Zero dependencies.** Only Node.js 18+ is needed. No `npm install`.
* Works in Chrome, Firefox, Safari, on phone, tablet and desktop. UI in 6 languages; the AI can answer in 20 languages.

---

## 1. Run it on your own Ubuntu / Linux machine (no server needed)

```bash
sudo apt update && sudo apt install -y nodejs      # need Node 18 or newer: check with  node -v
unzip chart-scanner.zip && cd chart-scanner
./start.sh
```

Open **http://localhost:3000** in Chrome.

In **VS Code**: `File → Open Folder…` → the `chart-scanner` folder → open the terminal (Ctrl+`) → `./start.sh`.

**First-time admin setup**
1. Look at the terminal: it prints a one-time **setup code**.
2. In the app go to **Profile → Admin**, enter the code and choose an admin password.
3. Paste your API keys, check the model list, click **Save settings**, press **Test** on each model.

To use it from your phone while it runs on your PC (same Wi-Fi): `HOST=0.0.0.0 ./start.sh`, then open `http://<your-pc-ip>:3000` on the phone.
It only runs while that terminal is open. For always-on, see section 2.

## 2. Host it on a server so it stays alive 24/7

Any small Ubuntu VPS works (1 vCPU / 1 GB RAM is plenty).

```bash
# on the server
sudo apt update && sudo apt install -y nodejs unzip
unzip chart-scanner.zip && cd chart-scanner
cp .env.example .env && nano .env          # set HOST=0.0.0.0 (or keep 127.0.0.1 behind nginx), see below
sudo ./install-service.sh                  # installs + starts a systemd service (auto-start on boot, auto-restart)
journalctl -u chart-scanner | grep "setup code"    # get your one-time admin setup code
```

Then open `http://<server-ip>:3000` → Profile → Admin → create password → add keys.

Useful commands: `sudo systemctl status|restart|stop chart-scanner`, `journalctl -u chart-scanner -f`.

**Recommended: HTTPS with a domain** (required if you want users to be able to "copy" reliably and keep logins secure):

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
# .env:  HOST=127.0.0.1  TRUST_PROXY=1  COOKIE_SECURE=1
sudo nano /etc/nginx/sites-available/scanner
```
```
server {
  server_name scanner.example.com;
  client_max_body_size 15m;
  location / { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host;
               proxy_set_header X-Forwarded-For $remote_addr; proxy_set_header X-Forwarded-Proto $scheme; }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/scanner /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d scanner.example.com
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```
(Alternative without nginx: a Cloudflare Tunnel pointing at `localhost:3000`.)

Other always-on options: `pm2` (`npm i -g pm2 && pm2 start server.js --name scanner && pm2 save && pm2 startup`) or Docker. The systemd script is the simplest.

## 3. AI models: free and paid tiers, automatic fallback

In **Admin → AI model chain** you keep an ordered list. Each entry = provider + model name + tier (free/paid).

* **Free users** → only `free` entries, tried top to bottom.
* **PRO users** (those who enter a `paid` access code) → `paid` entries first, then `free` as backup.
* If a model errors, times out or is retired, the **next one is tried automatically**.

Supported providers: **Google Gemini (AI Studio)**, **OpenRouter**, **Claude (Anthropic)**, **OpenAI / ChatGPT** (and anything OpenAI-compatible via the base URL). The model must accept **image input**.

Model names change often. The defaults shipped are starting points (Gemini `gemini-flash-latest`, OpenRouter `google/gemma-4-31b-it:free` and `qwen/qwen3.8-27b:free`, Claude `claude-sonnet-5-5`, OpenAI `gpt-4o`). Use the **Test** button, and edit names in Admin whenever one stops working. Free models are rate-limited and less accurate at reading charts; paid models are noticeably better.

Get keys: aistudio.google.com (Gemini, has a free tier) · openrouter.ai/keys · console.anthropic.com · platform.openai.com.

## 4. Access codes & future subscriptions

Payments are **not** included yet. The hooks are ready:
* Admin → **Access & limits** → turn on *Require an access code*, then create codes (`free` or `paid`). Give a code to a customer; they enter it in **Profile → Unlock**.
* When you add a payment tool later (Stripe, Paystack, Lemon Squeezy…), it only needs to create/revoke a `paid` code.
* **Scans per hour per visitor** limits cost abuse.

## 5. Giving the system to someone else (without your keys)

Zip the folder **excluding** `data/` (your keys, admin password and signals live there) and `.env`:

```bash
cd .. && zip -r scanner-for-client.zip chart-scanner -x 'chart-scanner/data/*' 'chart-scanner/.env'
```
They run it, get their own setup code, create their own admin password and add their own keys. (`data/.gitkeep` is included so the folder exists.)

## 6. Notes on strategies & signals

* "Bearish wedge" = **rising wedge**, "bullish wedge" = **falling wedge** (listed that way). "Synthetic triangle" is treated as **symmetrical triangle**.
* *Delta / order flow* only works if the screenshot shows footprint / delta / volume-profile data.
* **Signal status is updated manually** (Open, TP1–TP4, SL, Cancel) by the person who scanned it, or by you as admin. The app has no live price feed. Auto-tracking is the natural next upgrade (add a price API and a background checker).
* The server **sanity-checks** every plan (SL on the correct side, TPs in order). Plans that fail are shown with a warning and are **not** saved as signals.
* To add a strategy: add a line in `strategies.js` (pick an icon id from `ICONS` in `public/app.js`).
* To add a UI language: copy the `es` block in `public/i18n.js`. Missing words fall back to English. The AI's analysis already works in any language selected.

## 7. Security & data

* Keys: `data/config.json` (permissions 600) or environment variables. Never returned by the API (the admin page only shows the last 4 characters).
* Admin password: scrypt-hashed. Login is rate-limited. Sessions are signed HttpOnly cookies.
* Uploaded screenshots are sent to the AI provider and **not stored** on your server.
* **Back up** the `data/` folder (signals, config, password). Restore by copying it back.
* Keep Node updated and the server firewalled. Use HTTPS in production.

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `node: command not found` | `sudo apt install -y nodejs` (Node 18+) |
| "Scanner not set up" | Admin → add at least one key and a model with a matching provider |
| "All AI models failed" | Admin → **Test** each model; names may have changed; check key credit / free limits |
| Can't reach from phone | `HOST=0.0.0.0`, open the port in the firewall (`sudo ufw allow 3000`) |
| Forgot admin password | Stop the app, delete `data/admin.json`, start it again (new setup code is printed) |
| Port already used | set `PORT=3001` in `.env` |

## Disclaimer
AI can misread charts and price levels. Output is for education, not financial advice. Always verify levels on your own chart, use a stop loss, risk only what you can afford to lose, and test on demo first.
