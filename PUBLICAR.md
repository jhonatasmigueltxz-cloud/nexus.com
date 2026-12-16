# Publicar o nexusvendas.com 🌐

Objetivo: **https://nexusvendas.com** no ar, com o `server.py` rodando 24h
(site + detecção real do Pix). O caminho recomendado é **VPS + Caddy**
(HTTPS automático). No final tem o atalho com túnel pra testar rápido.

---

## 1) Apontar o domínio pro servidor (DNS)

No painel onde você comprou o domínio `nexusvendas.com`, crie:

| Tipo | Nome | Valor |
|---|---|---|
| A | `@` | IP do seu servidor (VPS) |
| A | `www` | mesmo IP |

Aguarde propagar (alguns minutos a ~1h). Teste: `ping nexusvendas.com`.

## 2) Subir os arquivos pro servidor

No seu PC, envie a pasta da loja pro servidor:

```bash
scp -r loja-blox-fruits/* usuario@IP_DO_SERVIDOR:/tmp/loja/
```

No servidor (SSH):

```bash
sudo apt update && sudo apt install -y python3 curl
sudo useradd -m -s /bin/bash nexus
sudo mkdir -p /opt/nexusvendas
sudo cp -r /tmp/loja/* /opt/nexusvendas/
sudo chown -R nexus:nexus /opt/nexusvendas
```

## 3) Configurar as chaves (`.env`)

```bash
sudo nano /opt/nexusvendas/.env
```

Conteúdo:

```ini
MP_ACCESS_TOKEN=SEU_TOKEN_DO_MERCADO_PAGO
MP_WEBHOOK_SECRET=SEU_SEGREDO_DO_WEBHOOK
PUBLIC_BASE_URL=https://nexusvendas.com
HOST=127.0.0.1
PORT=8000
```

```bash
sudo chmod 600 /opt/nexusvendas/.env
```

> 🔑 O token vem do seu app em **Mercado Pago Developers → Credenciais**.
> **Nunca** cole o token em chat/código — ele fica só nesse `.env` do servidor.

## 4) Rodar a loja como serviço (liga sozinha e não cai)

```bash
sudo cp /opt/nexusvendas/deploy/nexusvendas.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now nexusvendas
sudo systemctl status nexusvendas        # tem que estar "active (running)"
curl http://127.0.0.1:8000/api/health    # {"pixConfigured": true, ...}
```

Logs quando der problema: `sudo journalctl -u nexusvendas -f`

## 5) HTTPS automático com Caddy

Instale o Caddy pelo método oficial (página de downloads do projeto) e
libere as portas:

```bash
sudo ufw allow 22 && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
sudo cp /opt/nexusvendas/deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Com o DNS apontado, o Caddy emite o certificado sozinho.
Teste: abra **https://nexusvendas.com** 🔒

## 6) Webhook no Mercado Pago

1. Painel do Mercado Pago Developers → seu aplicativo → **Webhooks**
2. URL: `https://nexusvendas.com/webhook/mercadopago` — evento **Pagamentos**
3. Copie o **segredo** que o painel mostra, coloque em `MP_WEBHOOK_SECRET` no `.env` e reinicie: `sudo systemctl restart nexusvendas`

## 7) Testar ponta a ponta

```bash
curl https://nexusvendas.com/api/health
# esperado: {"ok": true, "pixConfigured": true, "simulate": false}
```

Depois faça uma compra-teste real pequena pelo site e confirme:
`[webhook] BF-XXXXXX -> approved` no log (`journalctl`) e o nick/senha
liberados automaticamente na tela.

---

## Atalho pra testar rápido (sem VPS)

Seu PC com túnel HTTPS (grátis) — o Mercado Pago consegue chamar o webhook:

1. Rode a loja com token real: `MP_ACCESS_TOKEN=... python3 server.py` (porta 8000)
2. Abra um túnel pra `localhost:8000` (ex.: Cloudflare Tunnel ou ngrok) e pegue a URL pública (ex.: `https://abc.trycloudflare.com`)
3. Reinicie com `PUBLIC_BASE_URL=https://abc.trycloudflare.com` e cadastre `https://abc.trycloudflare.com/webhook/mercadopago` no Mercado Pago
4. Teste o pagamento. (URL de túnel muda a cada vez — bom só pra testar; pro endereço fixo `nexusvendas.com`, use o caminho da VPS acima ou um provedor com domínio próprio, ex.: Render/Railway com start command `python3 server.py`, `HOST=0.0.0.0` e o domínio ligado no painel do provedor.)

## Cuidados

- Firewall: só `22`, `80`, `443` abertos pro mundo. A porta `8000` fica só local (atrás do Caddy).
- Backup: a pasta `/opt/nexusvendas` inteira (principalmente `.env` e `server-data.json`).
- O servidor precisa ficar **online 24h**: se cair na hora do pagamento, o site detecta ao reabrir (polling + rechecagem em *Minhas Compras*), mas o webhook em tempo real depende dele estar de pé.

---

## Hospedar GRÁTIS 🆓

### Opção A — Seu PC + Cloudflare Tunnel (grátis, na hora)
Seu computador vira o servidor (precisa ficar ligado e com internet):

1. Deixe a loja rodando: `PIX_SIMULATE=1 python3 server.py` (teste) ou com `MP_ACCESS_TOKEN` (real)
2. Instale o `cloudflared` e abra um túnel rápido: `cloudflared tunnel --url http://localhost:8000` → ele dá uma URL pública `https://...trycloudflare.com` (muda a cada vez que abre)
3. Com essa URL: reinicie com `PUBLIC_BASE_URL=https://...trycloudflare.com` e cadastre `https://...trycloudflare.com/webhook/mercadopago` no Mercado Pago
4. **Endereço fixo `nexusvendas.com`** (sem mudar): conta grátis no Cloudflare → adiciona o domínio (troca os nameservers no registrador) → Zero Trust → Tunnels → cria o túnel e aponta `nexusvendas.com` → `http://localhost:8000`. O registro do domínio em si é pago (~US$ 10/ano no registrador); o túnel e o DNS do Cloudflare são grátis.

### Opção B — Render grátis (nuvem, sem deixar o PC ligado)
1. Suba esta pasta pra um repo no GitHub (já tem `render.yaml` + `requirements.txt` prontos)
2. No Render: **New → Web Service** → conecta o repo (ele lê o `render.yaml`) ou configura manual: runtime Python, build `python3 -m py_compile server.py`, start `python3 server.py`
3. Variáveis: `HOST=0.0.0.0`, `PUBLIC_BASE_URL=https://nexusvendas.com`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`
4. Domínio customizado no painel do Render (aponta o DNS do domínio pra lá)
5. Limitações do plano grátis: o serviço **dorme após ~15 min sem acesso** (a primeira visita/webhook acorda, com atraso de ~1 min) e o disco é temporário (`server-data.json` zera em redeploy — os pagamentos em si ficam registrados no Mercado Pago)

### Opção C — VPS grátis permanente (Oracle Cloud Always Free)
Tem tier gratuito com máquina ARM sempre ligada (cadastro com verificação; disponibilidade varia por região). Se conseguir, o passo a passo da VPS acima vale igual, sem custo.

> Hospedagem só de site estático (GitHub Pages, Netlify etc.) é grátis mas **não detecta Pix** — o servidor (`server.py`) precisa estar online em algum lugar pra webhook/polling funcionarem.
