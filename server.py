#!/usr/bin/env python3
"""nexusvendas.com — servidor da loja + detecção real de pagamento Pix (Mercado Pago).

Serve o site estático E os endpoints de pagamento:
  POST /api/pix/create           -> cria cobrança Pix, devolve QR + copia e cola
  GET  /api/pix/status?txid=...  -> status atual (consulta o Mercado Pago se pendente)
  POST /webhook/mercadopago      -> o Mercado Pago avisa quando pagam (status approved)

Variáveis de ambiente:
  MP_ACCESS_TOKEN     (obrigatório p/ Pix real)  token da sua conta Mercado Pago
  MP_WEBHOOK_SECRET   (opcional, recomendado)    segredo p/ validar a assinatura do webhook
  PUBLIC_BASE_URL     (opcional)                 ex.: https://sualoja.com (p/ notification_url)
  HOST / PORT         (opcional)                 padrão 127.0.0.1:8000

Uso (desenvolvimento):
  MP_ACCESS_TOKEN=SEU_TOKEN python3 server.py
  # abra http://localhost:8000

Para o webhook funcionar de verdade, o servidor precisa estar acessível na
internet (domínio próprio ou túnel HTTPS, ex.: ngrok/cloudflare tunnel) e a
URL pública cadastrada no painel do Mercado Pago.
"""
import hashlib
import hmac
import json
import os
import threading
import urllib.error
import urllib.parse
import urllib.request
import unicodedata
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "server-data.json")
MP_TOKEN = os.environ.get("MP_ACCESS_TOKEN", "").strip()
MP_SECRET = os.environ.get("MP_WEBHOOK_SECRET", "").strip()
PUBLIC_BASE = os.environ.get("PUBLIC_BASE_URL", "").strip().rstrip("/")
HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))
MP_API = "https://api.mercadopago.com/v1/payments"
# Modo de teste local (sem conta no Mercado Pago): PIX_SIMULATE=1
SIMULATE = os.environ.get("PIX_SIMULATE", "").strip() == "1"
PIX_KEY = os.environ.get("PIX_KEY", "polinatadigital@gmail.com").strip()
PIX_NAME = os.environ.get("PIX_NAME", "POLINATA DIGITAL").strip()
PIX_CITY = os.environ.get("PIX_CITY", "SAO PAULO").strip()

_lock = threading.Lock()
_db = {"payments": {}}
if os.path.exists(DB_PATH):
    try:
        with open(DB_PATH, encoding="utf-8") as f:
            _db = json.load(f)
    except Exception:
        _db = {"payments": {}}


def save_db():
    tmp = DB_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(_db, f, ensure_ascii=False, indent=2)
    os.replace(tmp, DB_PATH)


def _pix_field(fid, value):
    return f"{fid}{len(value):02d}{value}"


def _pix_norm(s, maxlen):
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode()
    s = "".join(c for c in s.upper() if c.isalnum() or c == " ")
    return " ".join(s.split())[:maxlen]


def _pix_crc16(text):
    crc = 0xFFFF
    for ch in text:
        crc ^= ord(ch) << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) if (crc & 0x8000) else (crc << 1)
            crc &= 0xFFFF
    return f"{crc:04X}"


def pix_payload(amount, txid):
    """BR Code (copia e cola) da chave configurada — usado no modo simulação."""
    merchant = _pix_field("00", "br.gov.bcb.pix") + _pix_field("01", PIX_KEY[:77])
    ref = "".join(c for c in str(txid) if c.isalnum())[:24] or "BFTESTE"
    p = _pix_field("00", "01") + _pix_field("26", merchant) + _pix_field("52", "0000") + _pix_field("53", "986")
    if amount and amount > 0:
        p += _pix_field("54", f"{float(amount):.2f}")
    p += _pix_field("58", "BR") + _pix_field("59", _pix_norm(PIX_NAME, 25) or "NEXUS STORE")
    p += _pix_field("60", _pix_norm(PIX_CITY, 15) or "SAO PAULO") + _pix_field("62", _pix_field("05", ref)) + "6304"
    return p + _pix_crc16(p)


def mp_request(method, url, body=None, extra_headers=None):
    headers = {"Authorization": f"Bearer {MP_TOKEN}", "Content-Type": "application/json"}
    if extra_headers:
        headers.update(extra_headers)
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def refresh_from_mp(payment_id, txid):
    """Busca o status atual da cobrança no Mercado Pago e atualiza o banco local."""
    try:
        data = mp_request("GET", f"{MP_API}/{payment_id}")
    except Exception as e:
        print(f"[poll] erro ao consultar pagamento {payment_id}: {e}")
        return None
    status = data.get("status", "pending")
    with _lock:
        rec = _db["payments"].get(txid)
        if rec:
            rec["status"] = status
            save_db()
    print(f"[pix] {txid} -> {status}")
    return status


class Handler(BaseHTTPRequestHandler):
    server_version = "NexusStore/1.0"

    def log_message(self, fmt, *args):
        print("[http] " + (fmt % args))

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._json(204, {})

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        if path == "/api/health":
            return self._json(200, {"ok": True, "pixConfigured": bool(MP_TOKEN), "simulate": SIMULATE})
        if path == "/api/pix/status":
            txid = (urllib.parse.parse_qs(parsed.query).get("txid") or [""])[0]
            with _lock:
                rec = dict(_db["payments"].get(txid, {}))
            if not rec:
                return self._json(404, {"error": "not_found"})
            if rec.get("status") == "pending" and MP_TOKEN and rec.get("paymentId"):
                refresh_from_mp(rec["paymentId"], txid)
                with _lock:
                    rec = dict(_db["payments"].get(txid, {}))
            return self._json(200, {"txid": txid, "status": rec.get("status", "pending"), "amount": rec.get("amount")})
        return self._serve_static(path)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b""
        if path == "/api/pix/create":
            return self._pix_create(raw)
        if path == "/api/pix/simulate-approve":
            return self._pix_simulate_approve(raw)
        if path == "/webhook/mercadopago":
            return self._webhook(parsed, raw)
        return self._json(404, {"error": "not_found"})

    def _pix_create(self, raw):
        if not MP_TOKEN and not SIMULATE:
            return self._json(503, {"error": "pix_not_configured", "detail": "Defina MP_ACCESS_TOKEN no servidor."})
        try:
            body_in = json.loads((raw or b"{}").decode("utf-8"))
        except Exception:
            return self._json(400, {"error": "invalid_json"})
        txid = "".join(c for c in str(body_in.get("txid", "")) if c.isalnum())[:24] or ("BF" + uuid.uuid4().hex[:8].upper())
        try:
            amount = round(float(body_in.get("amount") or 0), 2)
        except Exception:
            return self._json(400, {"error": "invalid_amount"})
        if amount <= 0:
            return self._json(400, {"error": "invalid_amount"})
        if not MP_TOKEN and SIMULATE:
            # Modo teste local: gera o BR Code da chave configurada e marca pendente
            with _lock:
                _db["payments"][txid] = {"paymentId": "SIM-" + txid, "amount": amount, "status": "pending", "simulate": True, "createdAt": ""}
                save_db()
            print(f"[pix-simulate] criado {txid} R$ {amount}")
            return self._json(200, {"txid": txid, "paymentId": "SIM-" + txid, "status": "pending",
                                    "qrCode": pix_payload(amount, txid), "qrBase64": "", "simulate": True})
        payer_email = str(body_in.get("payerEmail") or "").strip()
        if "@" not in payer_email:
            payer_email = "comprador@email.com"
        payload = {
            "transaction_amount": amount,
            "description": f"Compra {txid} — nexusvendas.com",
            "payment_method_id": "pix",
            "payer": {"email": payer_email},
            "external_reference": txid,
        }
        if PUBLIC_BASE:
            payload["notification_url"] = PUBLIC_BASE + "/webhook/mercadopago"
        try:
            data = mp_request("POST", MP_API, payload, {"X-Idempotency-Key": txid})
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "ignore")[:300]
            print(f"[pix] erro MP create {txid}: {e.code} {detail}")
            return self._json(502, {"error": "mp_error", "detail": detail})
        except Exception as e:
            print(f"[pix] erro MP create {txid}: {e}")
            return self._json(502, {"error": "mp_unreachable"})
        td = (data.get("point_of_interaction", {}) or {}).get("transaction_data", {}) or {}
        with _lock:
            _db["payments"][txid] = {
                "paymentId": str(data.get("id", "")),
                "amount": amount,
                "status": data.get("status", "pending"),
                "createdAt": data.get("date_created", ""),
            }
            save_db()
        return self._json(200, {
            "txid": txid,
            "paymentId": str(data.get("id", "")),
            "status": data.get("status", "pending"),
            "qrCode": td.get("qr_code", ""),
            "qrBase64": td.get("qr_code_base64", ""),
        })

    def _pix_simulate_approve(self, raw):
        if not SIMULATE:
            return self._json(404, {"error": "not_found"})
        try:
            body_in = json.loads((raw or b"{}").decode("utf-8"))
        except Exception:
            return self._json(400, {"error": "invalid_json"})
        txid = str(body_in.get("txid") or "")
        with _lock:
            rec = _db["payments"].get(txid)
            if not rec:
                return self._json(404, {"error": "not_found"})
            rec["status"] = "approved"
            save_db()
        print(f"[pix-simulate] aprovado {txid}")
        return self._json(200, {"txid": txid, "status": "approved", "simulate": True})

    def _webhook(self, parsed, raw):
        qs = urllib.parse.parse_qs(parsed.query)
        data_id = (qs.get("data.id") or [""])[0]
        wtype = (qs.get("type") or qs.get("action") or [""])[0]
        # Validação de assinatura (x-signature) quando o segredo está configurado
        if MP_SECRET:
            sig = self.headers.get("x-signature", "")
            req_id = self.headers.get("x-request-id", "")
            parts = dict(p.split("=", 1) for p in sig.split(",") if "=" in p)
            ts, v1 = parts.get("ts", ""), parts.get("v1", "")
            manifest = f"id:{data_id};request-id:{req_id};ts:{ts};"
            calc = hmac.new(MP_SECRET.encode(), manifest.encode(), hashlib.sha256).hexdigest()
            if not (ts and v1 and hmac.compare_digest(calc, v1)):
                print("[webhook] assinatura inválida — ignorando")
                return self._json(401, {"error": "invalid_signature"})
        if data_id and ("payment" in str(wtype) or not wtype):
            try:
                data = mp_request("GET", f"{MP_API}/{data_id}") if MP_TOKEN else None
            except Exception as e:
                print(f"[webhook] erro ao buscar pagamento {data_id}: {e}")
                data = None
            if data:
                txid = str(data.get("external_reference") or "")
                status = data.get("status", "")
                if txid:
                    with _lock:
                        rec = _db["payments"].get(txid, {})
                        rec.update({"paymentId": str(data.get("id", data_id)), "status": status})
                        _db["payments"][txid] = rec
                        save_db()
                    print(f"[webhook] {txid} -> {status}")
        return self._json(200, {"ok": True})

    def _serve_static(self, path):
        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        full = os.path.normpath(os.path.join(BASE_DIR, rel))
        if not full.startswith(BASE_DIR) or not os.path.isfile(full):
            return self._json(404, {"error": "not_found"})
        types = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
                 ".js": "application/javascript; charset=utf-8", ".json": "application/json",
                 ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml"}
        ext = os.path.splitext(full)[1].lower()
        with open(full, "rb") as f:
            body = f.read()
        self.send_response(200)
        self.send_header("Content-Type", types.get(ext, "application/octet-stream"))
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    if not MP_TOKEN and SIMULATE:
        print("🧪 MODO SIMULAÇÃO (PIX_SIMULATE=1) — detecção testável localmente, sem Mercado Pago.")
    elif not MP_TOKEN:
        print("⚠️  MP_ACCESS_TOKEN não definido — /api/pix/* responderá pix_not_configured (modo manual).")
    else:
        print("✅ Mercado Pago configurado — detecção de Pix ativa.")
    print(f"🚀 nexusvendas.com em http://{HOST}:{PORT}  (webhook: {PUBLIC_BASE + '/webhook/mercadopago' if PUBLIC_BASE else 'defina PUBLIC_BASE_URL'})")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
